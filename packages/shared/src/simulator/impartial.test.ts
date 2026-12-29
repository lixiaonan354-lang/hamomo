import { expect, it } from 'vitest'
import { scenarioConfig, makeReport } from '../missions/contracts'
import { experience, signals, scorePerson } from '../society/scores'
import { getCitizens } from '../personas/generator'
import { coverage, simulate } from './readiness'
import { generatePlans } from './advisor'
import type { ReportSnapshot } from '../domain'

function observed(): ReportSnapshot {
  const config = scenarioConfig('campus')
  const s = makeReport(
    {
      ...config,
      scenario: undefined,
      duration: 'rapid',
      mode: 'local',
      target: 'http://localhost:3004',
      readOnly: false,
      profile: { ...config.profile, squadSize: 2 },
    },
    'qa',
  )
  s.stage = 'completed'
  s.peak = { ...s.peak, requests: 140, failed: 0, p95Ms: 210, ticks: 8, qps: 15 }
  for (const [i, p] of getCitizens().slice(0, 2).entries()) {
    s.explorers.push(
      { citizenId: p.id, action: 'navigate', at: 0 },
      { citizenId: p.id, action: 'click', at: 1000 },
      {
        citizenId: p.id,
        action: 'audit',
        at: 1500,
        status: 200,
        timing: { load: 860, lcp: 900, ttfb: 44, dom: 110, bytes: 1000 },
        ux: {
          density: 40,
          overflow: false,
          unlabelled: 0,
          contrast: 0,
          content: true,
          loaded: true,
          clicks: 1,
          changed: true,
          longestTaskMs: i ? 240 : 54,
          layoutShift: 0.02,
        },
      },
    )
  }
  s.experience = experience(s, getCitizens().slice(0, 20))
  return s
}
const baseline = (s: ReportSnapshot) => simulate(s, generatePlans(s), new Set())
it('does not reward submitter-controlled fields, brand, AI suggestions, style, or synthetic votes', () => {
  const a = observed(),
    b = observed()
  b.config.target = 'http://127.0.0.1:4001/perfect-app'
  b.config.authorized = true
  b.config.profile = {
    ...b.config.profile,
    cohortSize: 2,
    category: 'portfolio',
    aesthetic: 'vivid',
    roles: ['creator'],
  }
  b.suggestion = { planId: 'opt-hierarchy', code: 'Best app' }
  b.experience = experience(b, getCitizens().slice(0, 2))
  b.experience.overall.scores = {
    aesthetics: 100,
    convenience: 100,
    smoothness: 100,
    comfort: 100,
    retention: 100,
  }
  const p = getCitizens().find((person) => person.aestheticPreference === 'vivid')!
  expect(scorePerson(p, signals(b))).toEqual(scorePerson(p, signals(a)))
  const expected = { engineering: 100, crowd: 90, readiness: 95 }
  expect(baseline(a)).toMatchObject(expected)
  expect(baseline(b)).toMatchObject(expected)
  expect(simulate(b, generatePlans(b), new Set(), 'strict')).toMatchObject(expected)
})
it('declines a combined score on public read-only, failed, blank, legacy or partial checks', () => {
  const a = observed()
  a.config.readOnly = true
  expect(baseline(a).status).toBe('insufficient')
  a.config.readOnly = false
  a.explorers = a.explorers.filter((e) => e.action !== 'audit')
  expect(coverage(a)).toMatchObject({
    available: false,
    scorable: false,
    attempts: 2,
    completed: 0,
    passRate: 100,
    http: true,
  })
  expect(baseline(a).status).toBe('insufficient')
  for (const mutate of [
    'blank',
    'error',
    'partial',
    'unknown',
    'loads',
    'unchanged',
    'missingTask',
    'missingFailures',
    'timeout',
    'noPaint',
  ] as const) {
    const s = observed()
    if (mutate === 'loads') s.peak.requests = 0
    if (mutate === 'missingFailures') delete s.peak.failed
    if (mutate === 'partial') s.explorers.pop()
    for (const e of s.explorers.filter((e) => e.action === 'audit')) {
      if (mutate === 'timeout') e.ux!.loaded = false
      if (mutate === 'noPaint') e.timing!.lcp = 0
      if (mutate === 'error') e.status = 503
      if (mutate === 'blank') e.ux!.content = false
      if (mutate === 'unknown') delete e.status
      if (mutate === 'unchanged') e.ux!.changed = false
      if (mutate === 'missingTask') delete e.ux!.longestTaskMs
    }
    expect(baseline(s).status, mutate).toBe('insufficient')
  }
})
it('penalizes observed defects and instability and prevents a release verdict on failed traffic', () => {
  const a = observed()
  const clean = baseline(a)
  a.explorers[2]!.ux!.layoutShift = 0.2
  expect(baseline(a).crowd).toBe(clean.crowd - 10)
  a.bugs.push({
    id: 'QA-1',
    kind: 'javascript',
    detail: 'Uncaught exception',
    steps: [],
    url: a.config.target,
    citizenId: a.explorers[0]!.citizenId,
  })
  expect(baseline(a).status).toBe('notReady')
  expect(baseline(a).readiness).toBeLessThan(clean.readiness)
  a.bugs = []
  a.peak.errorRate = 0.08
  expect(baseline(a).status).toBe('notReady')
})

it('keeps measured results independent of missing forecasts and unsupported advisor recommendations', () => {
  const s = observed()
  const result = baseline(s)
  delete s.experience
  expect(baseline(s)).toMatchObject({ status: result.status, readiness: result.readiness })
  s.peak.utilization = 90
  const suggestions = generatePlans(s)
  expect(suggestions.length).toBeGreaterThan(0)
  for (const plan of suggestions) plan.severity = 'blocker'
  expect(simulate(s, suggestions, new Set())).toMatchObject({
    blockers: 0,
    status: result.status,
    readiness: result.readiness,
  })
})
it('requires a matched click and prevents duplicate audits from inflating the score', () => {
  const s = observed()
  s.explorers.push(s.explorers[2]!)
  expect(coverage(s).scorable).toBe(false)
  s.explorers.pop()
  s.explorers = s.explorers.filter((step) => step.action !== 'click')
  expect(coverage(s)).toMatchObject({ scorable: false, changes: 0 })
})
