import { expect, it } from 'vitest'
import {
  advance,
  align,
  getCitizens,
  GrayTestConfigSchema,
  makeReport,
  ProfileSchema,
  rankAudience,
  relevance,
  runDemo,
  scenarioConfig,
} from '../index'

it.each([1, 2, 7, 11, 43, 2357, 9999, 10000])(
  'keeps %i unique people in alignment, feedback and exports',
  async (count) => {
    const config = { ...scenarioConfig('campus', count), virtualUsers: count }
    const { societyCohort, representativeSquad, breakdown } = align(config.profile)
    const ids = new Set(societyCohort.map((p) => p.id))
    expect(ids.size).toBe(count)
    expect(breakdown.total).toBe(count)
    expect(representativeSquad.length).toBe(Math.min(8, count))
    let report = makeReport(config, 'count')
    await runDemo(config, (e) => (report = advance(report, e)), new AbortController().signal, 1)
    expect(report.experience?.overall.count).toBe(count)
    expect(report.experience?.funnel.landing).toBe(count)
    expect(report.metrics.every((m) => m.activeVUs > 0 && m.activeVUs <= count)).toBe(true)
    expect(report.explorers.every((e) => ids.has(e.citizenId))).toBe(true)
    for (const post of report.posts) {
      expect(ids.has(post.citizenId)).toBe(true)
      expect(post.agrees).toBeLessThan(count)
      if (post.parentId)
        expect(report.posts.find((p) => p.id === post.parentId)?.citizenId).not.toBe(post.citizenId)
    }
  },
)
it('matches a stable full sort for weighted audience ties', () => {
  for (const category of ['education', 'shop', 'portfolio', 'ai'] as const) {
    const profile = ProfileSchema.parse({
      category,
      minAge: 20,
      maxAge: 36,
      devices: ['ipad', 'ios'],
      aesthetic: 'vivid',
    })
    const pool = getCitizens()
    const expected = [...pool].sort((a, b) => relevance(b, profile) - relevance(a, profile))
    expect(rankAudience(profile, pool).map((p) => p.id)).toEqual(expected.map((p) => p.id))
  }
})
it.each([0, 0.5, -1, 1.3, 10001, NaN, Infinity])(
  'rejects out-of-range or non-integer count %s',
  (n) => {
    const c = scenarioConfig('checkout')
    for (const field of ['squadSize', 'cohortSize']) {
      expect(ProfileSchema.safeParse({ ...c.profile, [field]: n }).success).toBe(false)
    }
    expect(GrayTestConfigSchema.safeParse({ ...c, virtualUsers: n }).success).toBe(false)
  },
)
