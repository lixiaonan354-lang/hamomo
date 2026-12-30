import { expect, it } from 'vitest'
import { PixelBudget } from './quality'

function windowOfFrames(budget: PixelBudget, slow: number, free = true, hz = 60) {
  for (let i = 0; i < 42; i++) budget.sample(i < slow ? 1 / 30 : 1 / hz, free)
  return budget.pixels
}
it('only drops on sustained pressure, never above or below the limits', () => {
  const budget = new PixelBudget(false, true, true)
  expect(windowOfFrames(budget, 6)).toBe(570000)
  expect(windowOfFrames(budget, 7)).toBe(432000)
  for (let i = 0; i < 30; i++) expect(windowOfFrames(budget, 42)).toBe(432000)
  for (let i = 0; i < 5; i++) expect(windowOfFrames(budget, 0)).toBe(432000)
  expect(windowOfFrames(budget, 0)).toBe(570000)
  for (let i = 0; i < 30; i++) expect(windowOfFrames(budget, 0)).toBe(570000)
})
it('restores one step at a time and waits for a gesture to finish', () => {
  const b = new PixelBudget(true, true, false)
  const first = windowOfFrames(b, 8)
  const second = windowOfFrames(b, 9)
  expect(second).toBeLessThan(first)
  for (let i = 0; i < 15; i++) expect(windowOfFrames(b, 0, false, 120)).toBe(second)
  expect(windowOfFrames(b, 0)).toBe(first)
  expect(windowOfFrames(b, 0)).toBe(first)
})
it('limits high-density embedded maps independently from full screen', () => {
  const b = new PixelBudget(false, false, false)
  expect(b.pixels).toBeLessThan(new PixelBudget(false, true, false).pixels)
  const reduced = windowOfFrames(b, 12)
  for (let i = 0; i < 5; i++) windowOfFrames(b, 0)
  expect(windowOfFrames(b, 7)).toBe(reduced)
  expect(windowOfFrames(b, 1)).toBe(reduced)
})

it('recovers despite occasional late frames, without bouncing at the boundary', () => {
  const b = new PixelBudget(false, true, true)
  const low = windowOfFrames(b, 17)
  for (let i = 0; i < 9; i++) expect(windowOfFrames(b, 6)).toBe(low)
  for (const missed of [3, 4, 2, 0, 5, 4]) expect(windowOfFrames(b, missed)).toBe(low)
  expect(windowOfFrames(b, 1)).toBe(570000)
})
