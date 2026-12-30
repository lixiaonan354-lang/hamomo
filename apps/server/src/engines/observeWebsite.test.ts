import { it, expect, vi } from 'vitest'
import {
  advance,
  alignTest,
  makeReport,
  scenarioConfig,
  totalSeconds,
  type GrayTestConfig,
} from '@hamomo/shared'
import { observeWebsite } from './observeWebsite'
import { targetGuard, validateSubmission } from '../security/targetGuard'
import { Transport } from '../security/transport'
import type { Job } from '../orchestrator/service'

const address = 'https://campus.example/'
const resolver = async () => ['93.184.216.34']
function configFor(duration: 'rapid' | 'standard'): GrayTestConfig {
  return {
    ...scenarioConfig('campus', 7),
    target: address,
    scenario: undefined,
    authorized: true,
    observe: true,
    duration,
  }
}
async function fixture(config: GrayTestConfig) {
  const target = await targetGuard(address, true, resolver)
  const transport = new Transport({ target }, undefined, 3)
  const fetch = vi
    .spyOn(transport, 'fetch')
    .mockResolvedValue({ status: 200, ms: 21.4, headers: {}, body: Buffer.from('secret') })
  const abort = new AbortController()
  let report = makeReport(config, 'fake')
  const job: Job = {
    input: { config },
    validated: { target },
    alignment: alignTest(config),
    signal: abort.signal,
    report: () => report,
    artifact: () => undefined,
    emit: (event) => {
      report = advance(report, event)
    },
  }
  return { job, fetch, transport, abort }
}
it.each(['rapid', 'standard'] as const)(
  'observes three real time offsets without estimating load for %s',
  async (duration) => {
    const config = configFor(duration)
    const { job, fetch, transport } = await fixture(config)
    const half = totalSeconds(config) * 500
    fetch.mockRejectedValueOnce(new Error('connection'))
    vi.useFakeTimers()
    try {
      expect(transport.remaining).toBe(42)
      const run = observeWebsite(job, transport)
      await vi.advanceTimersByTimeAsync(half - 1)
      expect(fetch).toHaveBeenCalledTimes(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(fetch).toHaveBeenCalledTimes(2)
      await vi.advanceTimersByTimeAsync(half)
      await run
      expect(fetch).toHaveBeenCalledTimes(3)
      expect(job.report().observations?.map((s) => s.status)).toEqual([0, 200, 200])
      expect(job.report().observations?.[0]?.ms).toBeUndefined()
      expect(job.report().metrics).toEqual([])
      expect(job.report().peak.ticks).toBe(0)
      expect(JSON.stringify(job.report())).not.toContain('secret')
      for (const [url, options] of fetch.mock.calls) {
        expect(options.method).toBe('GET')
        expect(url.href).toBe(address)
      }
    } finally {
      vi.useRealTimers()
    }
  },
)
it('cancels between reads and rejects unsupported duration, authorization or mode', async () => {
  const config = configFor('rapid')
  const { job, fetch, transport, abort } = await fixture(config)
  const run = observeWebsite(job, transport)
  await Promise.resolve()
  abort.abort()
  await expect(run).rejects.toThrow()
  expect(fetch).toHaveBeenCalledTimes(1)
  for (const extra of [
    { authorized: false },
    { readOnly: false },
    { duration: 'demo' as const },
    { duration: 'soak' as const },
    { mode: 'api' as const },
    { target: 'http://127.0.0.1:8123' },
  ])
    await expect(validateSubmission({ config: { ...config, ...extra } }, resolver)).rejects.toThrow()
})
