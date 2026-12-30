import { serviceFetch } from './session'
import { useEffect, useRef, useState } from 'react'

export const apiBase = import.meta.env.VITE_API_BASE ?? '/api'
export type Connection = 'showcase' | 'checking' | 'ready' | 'offline'

// Only a static build can enter showcase mode. Losing access to a live server
// must never change the meaning of a launch or send another submission.
function initialConnection(): Connection {
  return import.meta.env.MODE === 'development' ||
    Boolean(import.meta.env.VITE_API_BASE) ||
    document.querySelector('meta[name="hamomo-api"]')
    ? 'checking'
    : 'showcase'
}

const delays = [1500, 4000]
function monitor(update: (state: Connection) => void) {
  let active: AbortController | undefined
  let timer: number | undefined
  let ready = false
  function cancel() {
    window.clearTimeout(timer)
    active?.abort()
    active = undefined
  }
  async function probe(attempt: number) {
    if (active) return
    const request = new AbortController()
    active = request
    timer = window.setTimeout(() => request.abort(), 5000)
    let healthy = false
    try {
      const res = await serviceFetch(apiBase + '/health', { cache: 'no-store', signal: request.signal })
      if (res.ok) {
        const body = await res.json()
        healthy = body?.service === 'hamomo' && body?.status === 'ok'
      }
    } catch {
      // A timeout, expired gateway session or a network change can be transient.
    }
    if (request !== active) return
    window.clearTimeout(timer)
    active = undefined
    ready = healthy && !request.signal.aborted
    update(ready ? 'ready' : 'offline')
    const delay = delays[attempt]
    if (!ready && delay !== undefined) timer = window.setTimeout(() => void probe(attempt + 1), delay)
  }
  function retry() {
    if (!ready) update('checking')
    if (active) return
    window.clearTimeout(timer)
    void probe(0)
  }
  function offline() {
    cancel()
    ready = false
    update('offline')
  }
  function resume() {
    if (document.visibilityState === 'visible') retry()
  }
  window.addEventListener('offline', offline)
  window.addEventListener('online', retry)
  document.addEventListener('visibilitychange', resume)
  void probe(0)
  return {
    retry,
    stop() {
      cancel()
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', resume)
    },
  }
}

export function useBackend() {
  const [connection, setConnection] = useState(initialConnection)
  const watcher = useRef<ReturnType<typeof monitor> | undefined>(undefined)
  const showcase = connection === 'showcase'
  useEffect(() => {
    if (showcase) return
    const current = monitor(setConnection)
    watcher.current = current
    return () => {
      current.stop()
      watcher.current = undefined
    }
  }, [showcase])
  return { connection, retryConnection: () => watcher.current?.retry() }
}
