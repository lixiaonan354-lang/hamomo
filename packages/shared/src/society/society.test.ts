import { expect, it } from 'vitest'
import {
  align,
  axes,
  community,
  counts,
  experience,
  funnelStages,
  locales,
  makeReport,
  scenarioConfig,
  SocietyPostSchema,
  ExperienceSchema,
  advance,
  runDemo,
  scorePerson,
  signals,
  getCitizens,
} from '../index'
const config = scenarioConfig('campus')
const pool = align(config.profile).societyCohort
function trial(ms = 110, errorRate = 0) {
  const s = makeReport(config, 'test')
  s.peak = { ...s.peak, p95Ms: ms, errorRate, ticks: 1 }
  return { s, result: experience(s, pool), moods: counts(community(s, pool), (p) => p.sentiment) }
}
it('models the same citizens deterministically and respects segment and funnel bounds', () => {
  const { s, result } = trial()
  expect(ExperienceSchema.parse(result)).toEqual(experience(s, pool))
  expect(result.funnel.landing).toBe(10000)
  expect(result.segments.ios?.count).toBe(pool.filter((p) => p.device === 'ios').length)
  const stages = funnelStages.map((key) => result.funnel[key])
  expect(stages).toEqual([...stages].sort((a, b) => b - a))
  expect(community(s, pool)).toEqual(community(s, pool))
})
it.each([
  [5000, 0],
  [140, 0.36],
])('degrades retention, sentiment and smoothness at %i ms with %f errors', (ms, errors) => {
  const good = trial()
  const poor = trial(ms, errors)
  for (const axis of ['smoothness', 'retention', 'comfort'] as const)
    expect(poor.result.overall.scores[axis]).toBeLessThan(good.result.overall.scores[axis] - 10)
  expect(poor.result.overall.nps).toBeLessThan(good.result.overall.nps)
  expect(poor.result.weakDrop).toBeGreaterThan(good.result.weakDrop)
  expect(poor.moods.frustrated).toBeGreaterThan(0)
  expect(poor.moods.delighted).toBeLessThan(good.moods.delighted!)
})
it('penalizes weak connections and impatient citizens without erasing layout differences', () => {
  const g = signals(trial(2500).s)
  const p = getCitizens()[0]!
  const phone = scorePerson(
    { ...p, patienceSeconds: 3, device: 'ios', networkTier: 'delayed' },
    { ...g, overflow: true },
  )
  const desktop = scorePerson({ ...p, patienceSeconds: 60, device: 'mac', networkTier: 'fiber' }, g)
  for (const key of axes) expect(phone[key]).toBeLessThan(desktop[key])
})
it.each(['campus', 'checkout'] as const)(
  'streams localized, grounded threads for %s',
  async (scenario) => {
    const config = scenarioConfig(scenario)
    config.profile.cohortSize = 1000
    config.virtualUsers = 360
    const ids = new Set(align(config.profile).societyCohort.map((p) => p.id))
    let s = makeReport(config, 'trial')
    await runDemo(
      config,
      (e) => {
        s = advance(s, e)
      },
      new AbortController().signal,
      1,
    )
    expect(s.stage).toBe('completed')
    expect(s.experience).toEqual(experience(s, align(config.profile).societyCohort))
    expect(s.metrics).toHaveLength(20)
    expect(Math.max(...s.metrics.map((m) => m.activeVUs))).toBe(360)
    expect(s.posts.length).toBeGreaterThanOrEqual(20)
    expect(s.posts.length).toBeLessThanOrEqual(60)
    expect(s.posts.some((p) => p.parentId)).toBe(true)
    for (const p of SocietyPostSchema.array().parse(s.posts)) {
      expect(ids.has(p.citizenId)).toBe(true)
      if (p.parentId) expect(s.posts.some((r) => r.id === p.parentId)).toBe(true)
      if (p.bugId && !p.parentId)
        expect(s.bugs.find((b) => b.id === p.bugId)?.citizenId).toBe(p.citizenId)
      expect(new Set(locales.map((l) => p.message[l])).size).toBe(3)
    }
    for (const locale of locales)
      expect(s.posts.some((p) => p.message[locale].includes(String(s.peak.p95Ms)))).toBe(true)
  },
)
