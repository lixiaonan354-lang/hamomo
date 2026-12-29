import { describe, expect, it } from 'vitest'
import { MAX_CITIZENS } from '@hamomo/shared'
import { atPosition, fineBounds, portion, scaleTicks } from './countScale'

const full = scaleTicks({ min: 1, max: MAX_CITIZENS })

describe('pointer scale for a 10,000-person cohort', () => {
  it('round-trips exact keyboard and typed counts, including neighbours of each tick', () => {
    const values = Array.from({ length: MAX_CITIZENS }, (_, i) => i + 1)
    expect(values.map((n) => atPosition(portion(n, full) * 283, 283, full))).toEqual(values)
    expect(full.map((t) => t.n)).toEqual([1, 10, 100, 1000, 5000, 10000])
    expect(atPosition(-14, 283, full)).toBe(1)
    expect(atPosition(310, 283, full)).toBe(MAX_CITIZENS)
  })
  it.each([200, 219, 226, 292, 331, 617])(
    'reaches every count with coarse and fine drags on a %ipx rail',
    (width) => {
      const positions = Array.from({ length: width + 1 }, (_, x) => x)
      const coarse = positions.map((x) => atPosition(x, width, full))
      expect(coarse).toEqual([...coarse].sort((a, b) => a - b))
      expect(coarse).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      const reachable = new Set<number>()
      for (const n of new Set(coarse)) {
        const ticks = scaleTicks(fineBounds(n, MAX_CITIZENS))
        for (const x of positions) reachable.add(atPosition(x, width, ticks))
      }
      expect(reachable.size).toBe(MAX_CITIZENS)
      expect(Math.min(...reachable)).toBe(1)
      expect(Math.max(...reachable)).toBe(MAX_CITIZENS)
    },
  )
  it('pins fine windows to real endpoints and leaves small squads linear', () => {
    expect(scaleTicks(fineBounds(1, 10000)).map((t) => t.n)).toEqual([1, 25, 50, 75, 100])
    expect(fineBounds(2357, 10000)).toEqual({ min: 2307, max: 2407 })
    expect(fineBounds(9999, 10000)).toEqual({ min: 9900, max: 10000 })
    expect(atPosition(70, 210, scaleTicks({ min: 1, max: 7 }))).toBe(3)
    const single = scaleTicks({ min: 1, max: 1 })
    expect(portion(1, single)).toBe(0.5)
    expect(atPosition(0, 0, single)).toBe(1)
  })
})
