import { useEffect, useState } from 'react'

export const apiBase = import.meta.env.VITE_API_BASE ?? '/api'
let detection: Promise<boolean> | undefined
export function detectBackend(): Promise<boolean> {
  const requested =
    import.meta.env.MODE === 'development' ||
    Boolean(import.meta.env.VITE_API_BASE) ||
    Boolean(document.querySelector('meta[name="hamomo-api"]'))
  if (!requested) return Promise.resolve(false)
  return (detection ??= fetch(apiBase + '/health', { signal: AbortSignal.timeout(3000) })
    .then(async (res) => res.ok && (await res.json()).service === 'hamomo')
    .catch(() => false))
}
export function useBackend() {
  const [connected, set] = useState(false)
  useEffect(() => {
    let live = true
    void detectBackend().then((v) => {
      if (live) set(v)
    })
    return () => {
      live = false
    }
  }, [])
  return connected
}
