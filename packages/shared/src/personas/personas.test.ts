import { describe, it, expect } from 'vitest'
import { aesthetics, CitizenPersonaSchema, locales, ProfileSchema } from '../domain'
import { biography, displayName } from './language'
import { generateCitizens, getCitizens, citizenById } from './generator'
import { align, relevance } from './aligner'

describe('society generation', () => {
  it('reproduces a rich and balanced pool in the time budget', () => {
    const start = performance.now(),
      pool = generateCitizens()
    const elapsed = performance.now() - start
    expect(elapsed).toBeLessThan(150)
    expect(pool).toHaveLength(10000)
    expect(new Set(pool.map((p) => p.id)).size).toBe(10000)
    expect(new Set(pool.map((p) => biography(p, 'en-US'))).size).toBe(10000)
    expect(pool.filter((p) => p.outlier).length).toBeGreaterThan(1300)
    expect(pool.filter((p) => p.outlier).length).toBeLessThan(1700)
    for (const kind of aesthetics)
      expect(pool.filter((p) => p.aestheticPreference === kind).length).toBeGreaterThan(1200)
    for (const locale of locales) {
      const p = pool[4302]!
      expect(displayName(p, locale)).toBeTruthy()
      expect(biography(p, locale)).not.toContain('undefined')
    }
    expect(pool.slice(0, 128)).toEqual(generateCitizens(undefined, 128))
    expect(generateCitizens(undefined, -1)).toEqual([])
    expect(generateCitizens(undefined, 99_999)).toHaveLength(10_000)
    expect(pool[0]).not.toEqual(generateCitizens(7)[0])
    for (const p of pool.slice(0, 100)) CitizenPersonaSchema.parse(p)
    expect(citizenById('HM-00001')).toEqual(pool[0])
    expect(citizenById('HM-1')).toBeUndefined()
  })
  it('scores audience relevance, includes diverse skeptics and conserves segment totals', () => {
    const profile = ProfileSchema.parse({
      category: 'education',
      roles: ['student'],
      devices: ['ios'],
      minAge: 18,
      maxAge: 28,
      cohortSize: 1000,
      squadSize: 11,
    })
    const { societyCohort: cohort, representativeSquad: squad, breakdown } = align(profile)
    expect(cohort).toHaveLength(1000)
    expect(cohort.filter((p) => p.role === 'student').length).toBeGreaterThan(690)
    expect(relevance(cohort[0]!, profile)).toBeGreaterThan(relevance(cohort[999]!, profile))
    expect(new Set(squad).size).toBe(11)
    expect(squad.filter((p) => p.outlier)).toHaveLength(2)
    expect(squad.every((p) => cohort.includes(p))).toBe(true)
    expect(new Set(squad.map((p) => p.device)).size).toBe(5)
    expect(Object.values(breakdown.networks).reduce((a, b) => a + b, 0)).toBe(cohort.length)
    expect(align(ProfileSchema.parse({ category: 'ai' })).societyCohort).toHaveLength(
      getCitizens().length,
    )
  })
})
