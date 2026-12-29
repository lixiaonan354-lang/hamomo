import { expect, it, beforeAll } from 'vitest'
import { advance, makeReport, scenarioConfig } from '../missions/contracts'
import { runDemo } from '../missions/demo'
import { ReportSnapshotSchema, sensitivities, type BugFinding } from '../domain'
import { generatePlans, linkedQuotes } from './advisor'
import { simulate, coverage } from './readiness'
import { redact, cleanUrl } from '../privacy'
import { patchFor } from './patches'
import { ActionableFixPlanSchema } from './types'
let s = makeReport(scenarioConfig('campus'), 'demo')
beforeAll(async () => {
  await runDemo(s.config, (event) => (s = advance(s, event)), new AbortController().signal, 5)
})
it('maps stack frames and responsive selectors into patches with relevant references', () => {
  const plans = generatePlans(s)
  expect(ReportSnapshotSchema.parse(s).plans).toEqual(plans)
  expect(plans.filter((p) => p.bugId)).toHaveLength(s.bugs.length)
  for (const b of s.bugs) {
    const p = plans.find((plan) => plan.bugId === b.id)!
    expect(p.context).toContain(b.id)
    expect(linkedQuotes(s, p)[0]?.citizenId).toBe(b.citizenId)
  }
  expect(plans.find((p) => p.kind === 'guard')?.code).toContain('record?.title ?? fallback')
  expect(plans.find((p) => p.kind === 'guard')?.code).toContain('study.js:28')
  expect(plans.find((p) => p.kind === 'wrap')?.code).toContain('.lesson-grid')
  expect(plans.find((p) => p.kind === 'server')?.code).toContain('GET /api/lessons')
  expect(plans.find((p) => p.kind === 'delivery')?.code).toContain(String(s.peak.p95Ms))
  expect(plans.find((p) => p.kind === 'compress')?.code).toContain('Cache-Control')
  expect(plans.find((p) => p.kind === 'shed')?.code).toContain('limit_req_dry_run on')
})
it('uses required field names only and refuses to interpolate untrusted code', () => {
  const b: BugFinding = {
    ...s.bugs[1]!,
    detail: 'POST /api/lessons → 500',
    url: 'https://example.org/api/lessons?secret=hidden',
  }
  const snippet = patchFor('server', s, b, [
    {
      method: 'POST',
      path: '/api/lessons',
      sample: '{"private":"omit-me"}',
      required: ['title', 'clientSecret', 'bad();'],
    },
  ])
  expect(snippet.code).toContain('title: z.json()')
  expect(snippet.code).toContain('status: 400')
  expect(snippet.code).not.toMatch(/omit-me|clientSecret|bad\(\)|hidden/)
  expect(patchFor('wrap', s, { ...b, selector: 'body{}@import "bad"' }).code).not.toContain('bad')
  expect(patchFor('guard', s, { ...b, detail: "TypeError: reading 'a();'" }).code).not.toContain('a()')
})
it('retains a plan and an attributed projection when an issue falls outside the capped feed', () => {
  const bugs = Array.from({ length: 80 }, (_, i) => ({ ...s.bugs[0]!, id: 'QA-' + (i + 1) }))
  const report = { ...s, bugs }
  const plans = generatePlans(report)
  expect(plans.filter((p) => p.bugId)).toHaveLength(80)
  expect(ActionableFixPlanSchema.array().max(96).safeParse(plans).success).toBe(true)
  expect(
    linkedQuotes(
      report,
      plans.find((p) => p.bugId === 'QA-80')!,
    )[0]?.citizenId,
  ).toBe(bugs[79]?.citizenId)
  const result = simulate(report, plans, new Set(plans.map((p) => p.id)))
  expect(result.scores.aesthetics).toBeLessThanOrEqual(100)
  expect(result.retentionLift).toBeLessThanOrEqual(100 - s.experience!.overall.scores.retention)
})
it('computes a monotone 50/50 what-if projection without changing observation data', () => {
  const before = JSON.stringify(s)
  const plans = s.plans!
  for (const mode of sensitivities) {
    const applied = new Set<string>()
    let prev = simulate(s, plans, applied, mode)
    expect(prev.status).toBe('notReady')
    for (const p of plans) {
      applied.add(p.id)
      const next = simulate(s, plans, applied, mode)
      expect(next.readiness).toBe(Math.round((next.engineering + next.crowd) / 2))
      expect(next.readiness).toBeGreaterThanOrEqual(prev.readiness)
      expect(next.readiness).toBeLessThanOrEqual(100)
      expect(next.p95Ms).toBeLessThanOrEqual(prev.p95Ms)
      expect(next.retentionLift).toBeGreaterThanOrEqual(prev.retentionLift)
      prev = next
    }
    expect(prev.status).toBe(mode === 'strict' ? 'betaReady' : 'launchReady')
    expect(simulate(s, [...plans, ...plans], applied, mode)).toEqual(prev)
  }
  expect(JSON.stringify(s)).toBe(before)
})
it('does not mistake missing browser coverage for a clean launch or invent an HTTP pass rate', () => {
  const empty = makeReport(s.config, 'missing')
  expect(coverage(empty).passRate).toBeUndefined()
  expect(simulate(empty, [], new Set()).status).toBe('insufficient')
  expect(
    simulate({ ...s, notices: ['browserMissing'] }, s.plans!, new Set(s.plans!.map((p) => p.id)))
      .status,
  ).toBe('betaReady')
})
it('redacts headers, structured secrets, query strings, encoded path tokens and exact user keys', () => {
  const bad = [
    'Cookie: session=omit-one; sid=omit-two',
    'X-Test-Sample: omit-three',
    'Authorization: Bearer omit-four',
    '{"client_secret":"omit-five","apiKey":"omit-six"}',
    '/test?q=omit-seven',
    'https://example.org/%74oken/omit-eight?foo=omit-nine',
    'alice@example.org',
    'omit-ten',
    'x-api-key=omit-eleven',
  ]
  expect(redact(bad.join('\n'), ['omit-ten'])).not.toMatch(/omit|alice/)
  expect(cleanUrl('https://example.org/v1/lessons?p=1#hello')).toBe('https://example.org/v1/lessons')
})
