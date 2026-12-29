import { it, expect } from 'vitest'
import { getCitizens } from '@hamomo/shared'
import { modes, layout, nearest, progress, selectionMask } from './layout'
it('draws 10,000 bounded points in each mode and keeps dimmed citizens out of hit tests', () => {
  const crowd = getCitizens()
  for (const mode of modes) {
    const { points } = layout(crowd, mode)
    const selected = selectionMask(crowd)
    selected.update([crowd[17]!])
    expect(points.length).toBe(20000)
    expect(Math.min(...points)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...points)).toBeLessThanOrEqual(1)
    expect(selected.active.filter((v) => v === 0)).toHaveLength(9999)
    expect(nearest(points, 800, 400, points[34]! * 800, points[35]! * 400)).toBe(17)
    expect(
      nearest(points, 800, 400, points[34]! * 800, points[35]! * 400, 10, new Uint8Array(crowd.length)),
    ).toBe(-1)
  }
  expect(progress(0)).toBe(0)
  expect(progress(1100)).toBe(1)
})

it('clears stale selections without replacing geometry or changing another canvas', () => {
  const pool = getCitizens()
  const view = layout(pool, 'aligned')
  const main = selectionMask(pool)
  const second = selectionMask(pool)
  const mask = main.active
  second.update(pool)
  for (const n of [10000, 7, 0, 2357, 1]) {
    main.update(pool.slice(0, n).reverse())
    expect(main.active).toBe(mask)
    expect(mask.reduce((sum, item) => sum + item, 0)).toBe(n)
    expect(layout(pool, 'aligned')).toBe(view)
    expect(second.active.every((v) => v === 1)).toBe(true)
  }
  const points = new Float32Array([0, 0, 1, 1])
  expect(nearest(points, 100, 100, 100, 100, 12, main.active)).toBe(-1)
  expect(nearest(points, 100, 100, 0, 0, 12, main.active)).toBe(0)
})
