import { expect, it } from 'vitest'
import { advance, align, makeReport, scenarioConfig, type Submission } from '@hamomo/shared'
import { clean, recordFinding, suppressCaptures } from './evidence'
import { validateSubmission } from '../security/targetGuard'
import type { Job } from '../orchestrator/service'
async function context(input: Submission) {
  let snapshot = makeReport({ ...input.config, target: 'http://localhost:3222/home' }, 'evidence')
  const job: Job = {
    input,
    validated: await validateSubmission(input),
    signal: new AbortController().signal,
    alignment: align(input.config.profile),
    report: () => snapshot,
    artifact: () => undefined,
    emit: (e) => {
      snapshot = advance(snapshot, e)
    },
  }
  return job
}
it('removes reflected request values from labels, URLs, selectors and findings before deduplication', async () => {
  const base = scenarioConfig('checkout')
  const config = {
    ...base,
    duration: 'rapid' as const,
    scenario: undefined,
    target: 'http://localhost:3222/home?q=omit-query',
  }
  const job = await context({
    config,
    headers: { Authorization: 'Bearer omit-header' },
    advisor: { provider: 'zero', key: 'omit-model' },
  })
  expect(suppressCaptures(job)).toBe(true)
  expect(suppressCaptures(await context({ config }))).toBe(true)
  expect(
    suppressCaptures(await context({ config: { ...config, target: 'http://localhost:3222/home' } })),
  ).toBe(false)
  expect(clean(job, 'value omit-query, omit-model, omit-header')).not.toContain('omit-')
  for (const query of ['omit-url', 'omit-other']) {
    recordFinding(job, {
      kind: 'console',
      url: 'http://localhost:3222/omit-header?key=' + query,
      selector: '#omit-query',
      detail: 'Load failed with omit-model',
      steps: ['CLICK omit-header', 'WAIT omit-query'],
      citizenId: 'HM-00001',
    })
  }
  expect(job.report().bugs).toHaveLength(1)
  expect(JSON.stringify(job.report().bugs)).not.toContain('omit-')
})
