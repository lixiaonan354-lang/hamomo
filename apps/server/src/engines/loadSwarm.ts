import { cleanUrl, pause, seeded, type LoadMetrics, type Endpoint } from '@hamomo/shared'
import type { Transport } from '../security/transport'
import type { Job } from '../orchestrator/service'
import { speed, ua } from './profiles'
import { recordFinding } from './evidence'

export function percentile(sorted: number[], p: number) {
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? 0
}
type Sample = { ms: number; modeled: number; bytes: number; failed: boolean }
export function summarize(samples: Sample[], seconds: number, cap: number) {
  const elapsed = Math.max(0.001, seconds)
  const sorted = samples.map((s) => s.ms).sort((a, b) => a - b)
  const shaped = samples.map((s) => s.modeled).sort((a, b) => a - b)
  const p95Ms = percentile(sorted, 0.95)
  const failed = samples.filter((s) => s.failed).length
  const errorRate = failed / Math.max(1, samples.length)
  const bytes = samples.reduce((sum, s) => sum + s.bytes, 0) / elapsed
  return {
    requests: samples.length,
    failed,
    qps: Math.round((samples.length * 10) / elapsed) / 10,
    p50Ms: percentile(sorted, 0.5),
    p95Ms,
    p99Ms: percentile(sorted, 0.99),
    modeledP95Ms: percentile(shaped, 0.95),
    errorRate,
    throughputKBps: Math.round(bytes / 102.4) / 10,
    bandwidthUtilizationPct: Math.min(100, Math.round((bytes * 100) / cap)),
    breaking: errorRate > 0.05 || p95Ms > 3000,
  }
}
export function ramp(t: number, config: Job['input']['config'], workers: number) {
  const phase: LoadMetrics['phase'] = t < 0.24 ? 'warmup' : t < 0.72 ? 'steady' : 'spike'
  const factor =
    phase === 'warmup' ? 0.15 + t : phase === 'steady' ? (config.mix === 'spike' ? 0.34 : 0.6) : 1
  const activeVUs = Math.max(1, Math.round(config.virtualUsers * factor))
  return {
    phase,
    workers: Math.min(activeVUs, Math.max(1, Math.round(factor * workers))),
    activeVUs,
  }
}

export async function loadSwarm(job: Job, client: Transport, seconds: number) {
  // Public authorization is for the read-only browser/API walkthrough only.
  // Keep even a single simulated load worker on a verified loopback target.
  if (job.validated.target && !job.validated.target.local) {
    job.emit({ type: 'notice', code: 'publicReadOnly' })
    return
  }
  const { config } = job.input
  const endpoints: Endpoint[] = job.validated.endpoints?.filter((item) => item.method !== 'POST') ?? [
    { method: 'GET', path: client.url.pathname + client.url.search },
  ]
  if (!job.validated.target || !endpoints.length) {
    job.emit({ type: 'notice', code: 'loadSkipped' })
    return
  }
  const cap = config.bandwidthMbps * 125000
  const random = seeded(5352)
  const cohort = job.alignment.societyCohort
  const finish = new AbortController()
  const signal = AbortSignal.any([job.signal, finish.signal])
  let samples: Sample[] = [],
    iteration = 0,
    nextDelivery = 0,
    failures = 0
  const start = performance.now()
  const duration = seconds * 1000
  let limit = ramp(0, config, client.workers)
  const worker = async (slot: number) => {
    while (!signal.aborted && client.remaining > 0 && performance.now() - start < duration) {
      if (slot >= limit.workers) {
        await pause(50, signal)
        continue
      }
      const i = iteration++
      const endpoint = endpoints[i % endpoints.length]!
      const url = new URL(endpoint.path, client.url)
      const person = cohort[Math.floor(random() * cohort.length)]!
      const link = speed[config.mix === 'weak' && i % 4 !== 0 ? 'subway' : person.networkTier]
      const requested = performance.now()
      let status = 0,
        bytes = 0,
        ms: number
      try {
        const result = await client.fetch(url, {
          signal,
          userAgent: ua(person.device),
          method: endpoint.method,
        })
        status = result.status
        bytes = result.body.length
        ms = result.ms
      } catch {
        if (signal.aborted) return
        ms = Math.round(performance.now() - requested)
      }
      const failed = status === 0 || status >= 400
      if (failed) {
        recordFinding(job, {
          kind: 'http',
          status,
          url: cleanUrl(url.href),
          detail: endpoint.method + ' ' + cleanUrl(url.href) + ' → ' + (status || 'ERR_CONNECTION'),
          citizenId: person.id,
          steps: [endpoint.method + ' ' + cleanUrl(url.href)],
        })
      }
      const now = performance.now()
      // Shape application delivery independently from the raw time-to-body measurement.
      nextDelivery = Math.max(now, nextDelivery) + (bytes * 1000) / cap
      const latency = link.latency * (0.8 + 0.4 * random())
      const delay = Math.max(nextDelivery - now, latency + bytes / (link.mbps * 125))
      samples.push({ ms, failed, bytes, modeled: Math.round(ms + delay) })
      await pause(delay, signal)
    }
  }
  const workers = Array.from({ length: client.workers }, (_, i) =>
    worker(i).catch((error) => {
      if (!signal.aborted) finish.abort(error)
    }),
  )
  let prior = start
  try {
    for (let tick = 1; tick <= seconds; tick++) {
      await pause(Math.max(0, start + tick * 1000 - performance.now()), signal)
      const now = performance.now()
      const metrics = { second: tick, ...limit, ...summarize(samples, (now - prior) / 1000, cap) }
      const count = samples.length
      samples = []
      prior = now
      job.emit({ type: 'load_tick', metrics })
      job.emit({ type: 'progress', value: Math.round(30 + (tick / seconds) * 51) })
      failures = count && metrics.errorRate >= 0.95 ? failures + 1 : 0
      if (failures >= 5) {
        job.emit({ type: 'notice', code: 'circuitOpen' })
        break
      }
      if (client.remaining <= 0 && client.busy === 0) {
        job.emit({ type: 'notice', code: 'requestLimit' })
        break
      }
      limit = ramp(tick / seconds, config, client.workers)
    }
  } finally {
    finish.abort()
    await Promise.allSettled(workers)
  }
}
