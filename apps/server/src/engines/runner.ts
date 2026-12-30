import { fixAdvisor } from './fixAdvisor'
import { cleanUrl, totalSeconds } from '@hamomo/shared'
import type { Job, Runner } from '../orchestrator/service'
import { Rejected } from '../security/targetGuard'
import { ProxyFailure, Transport } from '../security/transport'
import { playwrightExplorer } from './playwrightExplorer'
import { loadSwarm } from './loadSwarm'
import { observeWebsite } from './observeWebsite'
import { societySimulator } from './societySimulator'
import { clean, recordFinding } from './evidence'

async function checkEndpoints(job: Job, client: Transport) {
  const endpoints = job.validated.endpoints ?? []
  const squad = job.alignment.representativeSquad
  let n = 0
  for (const endpoint of endpoints) {
    job.signal.throwIfAborted()
    const p = squad[n++ % squad.length]!
    const destination = new URL(endpoint.path, client.url)
    const url = cleanUrl(destination.href)
    const detail = endpoint.method + ' ' + url
    if (endpoint.method === 'POST' && (!client.local || job.input.config.readOnly || !endpoint.sample))
      throw new Rejected('postOptIn')
    const response = await client
      .fetch(destination, {
        signal: job.signal,
        method: endpoint.method,
        body: endpoint.method === 'POST' ? endpoint.sample : undefined,
      })
      .catch((error: unknown) => {
        if (error instanceof ProxyFailure) throw error
        return undefined
      })
    job.signal.throwIfAborted()
    const status = response?.status ?? 0
    const ms = response?.ms ?? 0
    job.emit({
      type: 'explorer_step',
      step: {
        citizenId: p.id,
        action: 'api',
        status,
        at: Date.now() - job.report().createdAt,
        detail: clean(job, detail + ' → ' + (status || 'ERR_CONNECTION')),
        timing: { ttfb: ms, load: ms, dom: 0, lcp: 0, bytes: response?.body.length ?? 0 },
      },
    })
    if (!response || status >= 400)
      recordFinding(job, {
        kind: 'http',
        detail: clean(job, detail + ' → ' + (status || 'ERR_CONNECTION')),
        status,
        url,
        citizenId: p.id,
        steps: [detail],
      })
    job.emit({ type: 'progress', value: Math.round(5 + (25 * n) / endpoints.length) })
  }
}
export function realRunner(options: { loadSeconds?: number } = {}): Runner {
  return async (job) => {
    const {
      signal,
      emit,
      input: { config },
    } = job
    const client = new Transport(job.validated, job.input.headers, config.observe ? 3 : 0)
    emit({ type: 'progress', value: 5 })
    signal.throwIfAborted()
    emit({ type: 'stage_change', stage: 'exploring_ui' })
    if (config.mode === 'api') await checkEndpoints(job, client)
    else {
      const ready = await playwrightExplorer(job, client)
      if (!ready && config.mode === 'static') throw new Rejected('browserMissing')
    }
    signal.throwIfAborted()
    emit({ type: 'stage_change', stage: 'load_testing' })
    const elapsed = Math.ceil((Date.now() - job.report().createdAt) / 1000)
    const seconds = options.loadSeconds ?? Math.max(3, totalSeconds(config) - elapsed - 2)
    if (config.observe) await observeWebsite(job, client)
    else await loadSwarm(job, client, seconds)
    signal.throwIfAborted()
    emit({ type: 'stage_change', stage: 'simulating_society' })
    await societySimulator(job)
    signal.throwIfAborted()
    emit({ type: 'stage_change', stage: 'generating_fixes' })
    emit({ type: 'progress', value: 96 })
    await fixAdvisor(job)
    emit({ type: 'completed' })
  }
}
