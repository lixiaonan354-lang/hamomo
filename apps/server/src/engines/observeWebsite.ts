import { pause, totalSeconds } from '@hamomo/shared'
import type { Job } from '../orchestrator/service'
import { Rejected } from '../security/targetGuard'
import { ProxyFailure, type Transport } from '../security/transport'

// Reuse the browser's pinned transport, rate limiter and quota. Neither
// response bodies nor estimates of capacity enter the observation record.
export async function observeWebsite(job: Job, client: Transport) {
  const {
    signal,
    emit,
    input: { config },
  } = job
  if (
    client.local ||
    !config.observe ||
    config.mode !== 'url' ||
    !config.readOnly ||
    !config.authorized ||
    (config.duration !== 'rapid' && config.duration !== 'standard')
  )
    throw new Rejected('publicLimits')
  client.releaseObservationBudget()
  const span = totalSeconds(config) * 1000
  let start = performance.now()
  let progress = 30
  emit({ type: 'notice', code: 'publicReadOnly' })
  for (const fraction of [0, 0.5, 1]) {
    const due = start + span * fraction
    let left = due - performance.now()
    while (left > 0) {
      await pause(Math.min(left, 5000), signal)
      const now = performance.now()
      const value = Math.min(80, Math.floor(30 + (50 * (now - start)) / span))
      if (value > progress) {
        progress = value
        emit({ type: 'progress', value })
      }
      left = due - now
    }
    signal.throwIfAborted()
    const response = await client
      .fetch(client.url, { signal, method: 'GET' })
      .catch((error: unknown) => {
        if (error instanceof ProxyFailure || error instanceof Rejected) throw error
        return undefined
      })
    signal.throwIfAborted()
    if (fraction === 0) start = performance.now()
    emit({
      type: 'observation',
      sample: {
        at: Date.now(),
        status: response?.status ?? 0,
        ms: response ? Math.round(response.ms) : undefined,
      },
    })
  }
  emit({ type: 'progress', value: 81 })
}
