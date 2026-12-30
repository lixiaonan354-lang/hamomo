// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { makeReport, scenarioConfig } from '@hamomo/shared'
import { useMissions } from './useMissions'
const backend = vi.hoisted(() => ({ connected: true }))
vi.mock('../../api', () => ({
  apiBase: '/api',
  useBackend: () => ({
    connection: backend.connected ? 'ready' : 'showcase',
    retryConnection: vi.fn(),
  }),
}))
class Feed {
  static all: Feed[] = []
  onmessage: ((message: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  close = vi.fn()
  constructor(readonly url: string) {
    Feed.all.push(this)
  }
  send(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) })
  }
}
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  Feed.all = []
  localStorage.clear()
  backend.connected = true
})
const data = (id: string) => makeReport(scenarioConfig('campus'), id)
it('recovers from dropped streams without marking a live run failed or accepting stale events', async () => {
  const s = data('run-1')
  vi.stubGlobal('EventSource', Feed)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [s] }))
  const { result, unmount } = renderHook(useMissions)
  await waitFor(() => expect(Feed.all.length).toBe(1))
  const first = Feed.all[0]!
  act(() => first.send({ type: 'snapshot', snapshot: s }))
  act(() => first.onerror?.())
  expect(result.current.disconnected).toBe(s.id)
  expect(result.current.snapshot?.stage).toBe('queued')
  const queued = first.onmessage
  act(() => result.current.reconnect())
  expect(first.close).toHaveBeenCalled()
  const second = Feed.all[1]!
  act(() => second.send({ type: 'snapshot', snapshot: { ...s, stage: 'exploring_ui' } }))
  act(() => queued?.({ data: JSON.stringify({ type: 'snapshot', snapshot: s }) }))
  expect(result.current.snapshot?.stage).toBe('exploring_ui')
  expect(result.current.disconnected).toBeUndefined()
  act(() => second.onmessage?.({ data: '{bad json' }))
  expect(second.close).toHaveBeenCalled()
  expect(result.current.disconnected).toBe(s.id)
  act(() => result.current.reconnect())
  unmount()
  expect(Feed.all[2]!.close).toHaveBeenCalled()
})
it('aborts an older history fetch and ignores its eventual response', async () => {
  const responses = new Map<string, (arg: Response) => void>()
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url === '/api/missions'
        ? Promise.resolve(Response.json([]))
        : new Promise<Response>((resolve) => responses.set(url, resolve)),
    ),
  )
  const { result } = renderHook(useMissions)
  let one: Promise<boolean>, two: Promise<boolean>
  await act(async () => {
    one = result.current.open('one')
    two = result.current.open('two')
    responses.get('/api/missions/two')!(Response.json({ ...data('two'), stage: 'completed' }))
    expect(await two).toBe(true)
    responses.get('/api/missions/one')!(Response.json({ ...data('one'), stage: 'completed' }))
    expect(await one).toBe(false)
  })
  expect(result.current.snapshot?.id).toBe('two')
})
it('keeps valid history entries, cancels an offline run, and handles a storage quota error', async () => {
  backend.connected = false
  localStorage.setItem(
    'hamomo.history',
    JSON.stringify([null, { ...data('demo-old'), stage: 'completed' }]),
  )
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  const { result } = renderHook(useMissions)
  expect(result.current.history[0]?.id).toBe('demo-old')
  await act(async () => {
    await result.current.launch({ config: scenarioConfig('campus', 7) })
  })
  await act(async () => {
    await result.current.stop()
  })
  await waitFor(() => expect(result.current.snapshot?.stage).toBe('cancelled'))
  expect(result.current.memoryOnly).toBe(true)
  expect(result.current.history).toHaveLength(2)
})

it('does not cancel a demo when the initial health probe finishes', async () => {
  backend.connected = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json([])),
  )
  const { result, rerender } = renderHook(useMissions)
  await act(async () => {
    await result.current.launch({ config: scenarioConfig('campus', 5) })
  })
  backend.connected = true
  await act(async () => {
    rerender()
  })
  await waitFor(() => expect(result.current.snapshot?.progress).toBeGreaterThan(0))
  expect(result.current.active).toBe(true)
  await act(async () => {
    await result.current.stop()
  })
  await waitFor(() => expect(result.current.snapshot?.stage).toBe('cancelled'))
})
