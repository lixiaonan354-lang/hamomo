// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useBackend } from './api'

function enableLive() {
  const meta = document.createElement('meta')
  meta.name = 'hamomo-api'
  document.head.append(meta)
}
const healthy = () => Response.json({ service: 'hamomo', status: 'ok', version: 1 })
const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  document.querySelector('meta[name="hamomo-api"]')?.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('never contacts a backend in a static build, including after network and focus events', async () => {
  const request = vi.fn()
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useBackend)
  act(() => {
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    result.current.retryConnection()
  })
  await advance(20000)
  expect(result.current.connection).toBe('showcase')
  expect(request).not.toHaveBeenCalled()
})

it('bounds health retries and only enables live tests after an explicit success', async () => {
  enableLive()
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response('<html>Sign in</html>'))
    .mockResolvedValueOnce(Response.json({ service: 'something else', status: 'ok' }))
    .mockResolvedValueOnce(healthy())
  vi.stubGlobal('fetch', request)
  const { result } = renderHook(useBackend)
  expect(result.current.connection).toBe('checking')
  await advance(0)
  expect(result.current.connection).toBe('offline')
  await advance(1499)
  expect(request).toHaveBeenCalledTimes(1)
  await advance(1)
  expect(request).toHaveBeenCalledTimes(2)
  await advance(30000)
  expect(request).toHaveBeenCalledTimes(3)
  expect(result.current.connection).toBe('offline')
  act(() => result.current.retryConnection())
  await advance(0)
  expect(result.current.connection).toBe('ready')
  expect(request).toHaveBeenCalledTimes(4)
  for (const [url, init] of request.mock.calls) {
    expect(url).toBe('/api/health')
    expect(init.method ?? 'GET').toBe('GET')
    expect(init.cache).toBe('no-store')
  }
})

it('ignores stale responses and coalesces phone resume, online and manual retries', async () => {
  enableLive()
  const pending: ((response: Response) => void)[] = []
  const request = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
    () => new Promise<Response>((resolve) => pending.push(resolve)),
  )
  vi.stubGlobal('fetch', request)
  const { result, unmount } = renderHook(useBackend)
  act(() => {
    window.dispatchEvent(new Event('offline'))
  })
  expect(request.mock.calls[0]?.[1].signal?.aborted).toBe(true)
  expect(result.current.connection).toBe('offline')
  act(() => {
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
    result.current.retryConnection()
  })
  expect(request).toHaveBeenCalledTimes(2)
  pending[1]!(healthy())
  await advance(0)
  expect(result.current.connection).toBe('ready')
  pending[0]!(new Response(null, { status: 500 }))
  await advance(10000)
  expect(result.current.connection).toBe('ready')
  unmount()
  window.dispatchEvent(new Event('online'))
  expect(request).toHaveBeenCalledTimes(2)
})

it('times out a stalled probe, cancels retries on unmount and never posts a mission', async () => {
  enableLive()
  const request = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener(
          'abort',
          () => reject(new DOMException('stopped', 'AbortError')),
          { once: true },
        )
      }),
  )
  vi.stubGlobal('fetch', request)
  const { result, unmount } = renderHook(useBackend)
  await advance(5000)
  expect(result.current.connection).toBe('offline')
  expect(request.mock.calls[0]?.[1].signal?.aborted).toBe(true)
  unmount()
  await advance(12000)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls[0]?.[0]).toBe('/api/health')
})
