import { afterEach, expect, it, vi } from 'vitest'
import { VisualAssets } from './visualAssets'

afterEach(() => {
  vi.useRealTimers()
})

function asset(type: string) {
  return { url: () => 'https://assets.example/' + type, resourceType: () => type }
}

it('waits for a late background, then a short quiet interval, ignoring unrelated streams', async () => {
  vi.useFakeTimers()
  const visual = new VisualAssets()
  const image = asset('image')
  const font = asset('font')
  visual.begin(asset('eventsource'))
  const done = vi.fn()
  const wait = visual.settle(new AbortController().signal).then(done)
  await vi.advanceTimersByTimeAsync(90)
  visual.begin(image)
  await vi.advanceTimersByTimeAsync(800)
  visual.end(image)
  await vi.advanceTimersByTimeAsync(150)
  visual.begin(font)
  await vi.advanceTimersByTimeAsync(900)
  expect(done).not.toHaveBeenCalled()
  visual.end(font)
  await vi.advanceTimersByTimeAsync(241)
  await wait
  expect(done).toHaveBeenCalledWith(undefined)
  expect(vi.getTimerCount()).toBe(0)
})

it('reports unfinished resources at six seconds, and cancellation clears the pending timer', async () => {
  vi.useFakeTimers()
  const visual = new VisualAssets()
  const controller = new AbortController()
  visual.begin(asset('stylesheet'))
  const wait = visual.settle(controller.signal)
  await vi.advanceTimersByTimeAsync(6000)
  expect(await wait).toBe('assetsPending')
  const interrupted = visual.settle(controller.signal)
  controller.abort()
  await expect(interrupted).rejects.toMatchObject({ name: 'AbortError' })
  await expect(visual.settle(controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(vi.getTimerCount()).toBe(0)
})

it('distinguishes excluded assets from actual errors without waiting for blocked requests', async () => {
  vi.useFakeTimers()
  const visual = new VisualAssets()
  const image = asset('image')
  visual.begin(image)
  visual.restrict(image)
  visual.end(image)
  const wait = visual.settle(new AbortController().signal)
  await vi.advanceTimersByTimeAsync(241)
  expect(await wait).toBe('assetsRestricted')
  expect(visual.excluded(image.url())).toBe(true)
  expect(visual.excluded('https://assets.example/real-404')).toBe(false)
})
