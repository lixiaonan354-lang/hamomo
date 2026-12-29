import { it, expect } from 'vitest'
import { getCitizens } from '@hamomo/shared'
import { modes, layout, nearest, progress } from './layout'
it('draws 10,000 bounded points in each mode and keeps dimmed citizens out of hit tests', () => {
  const crowd = getCitizens()
  for (const mode of modes) {
    const { points, buckets } = layout(crowd, mode, new Set([crowd[17]!.id]))
    expect(points.length).toBe(20000)
    expect(Math.min(...points)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...points)).toBeLessThanOrEqual(1)
    expect(buckets[6]).toHaveLength(9999)
    expect(nearest(points, 800, 400, points[34]! * 800, points[35]! * 400)).toBe(17)
    expect(nearest(points, 800, 400, points[34]! * 800, points[35]! * 400, 10, new Set())).toBe(-1)
  }
  expect(progress(0)).toBe(0)
  expect(progress(1100)).toBe(1)
})
