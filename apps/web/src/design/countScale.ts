import { MAX_CITIZENS } from '@hamomo/shared'

export const thumbRadius = 14
export type Bounds = { min: number; max: number }
export type Tick = { n: number; at: number }

// Allocate half the rail to the first thousand. The first six or so screen
// pixels on a phone now represent one person instead of roughly two hundred.
const fullScale: readonly Tick[] = [
  { n: 1, at: 0 },
  { n: 10, at: 1 / 6 },
  { n: 100, at: 1 / 3 },
  { n: 1000, at: 1 / 2 },
  { n: 5000, at: 3 / 4 },
  { n: MAX_CITIZENS, at: 1 },
]
export function fineBounds(value: number, max: number): Bounds {
  if (value <= 51) return { min: 1, max: Math.min(100, max) }
  const span = Math.min(100, max - 1)
  const min = Math.min(max - span, Math.max(1, value - Math.floor(span / 2)))
  return { min, max: min + span }
}
export function scaleTicks({ min, max }: Bounds): readonly Tick[] {
  if (min === 1 && max === MAX_CITIZENS) return fullScale
  if (min === max) return [{ n: min, at: 0.5 }]
  const steps = max - min >= 50 ? 4 : 1
  return Array.from({ length: steps + 1 }, (_, i) => {
    const n =
      min === 1 && i > 0 ? Math.round((max * i) / steps) : Math.round(min + ((max - min) * i) / steps)
    return { n, at: (n - min) / (max - min) }
  })
}
export function portion(value: number, ticks: readonly Tick[]) {
  for (let i = 1; i < ticks.length; i++) {
    const a = ticks[i - 1]!,
      b = ticks[i]!
    if (value <= b.n) return a.at + ((value - a.n) / (b.n - a.n)) * (b.at - a.at)
  }
  return ticks[ticks.length - 1]!.at
}

// Interpolate on the same segments in both directions. Never quantize an
// exact input, a keyboard step or a value already under the pointer.
export function atPosition(x: number, width: number, ticks: readonly Tick[]) {
  const fraction = width > 0 ? Math.max(0, Math.min(1, x / width)) : 0
  for (let i = 1; i < ticks.length; i++) {
    const a = ticks[i - 1]!,
      b = ticks[i]!
    if (fraction <= b.at) {
      return Math.round(a.n + ((fraction - a.at) / (b.at - a.at)) * (b.n - a.n))
    }
  }
  return ticks[ticks.length - 1]!.n
}
