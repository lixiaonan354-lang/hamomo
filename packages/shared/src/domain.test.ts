import { describe, it, expect } from 'vitest'
import { ProfileSchema, GrayTestConfigSchema, LoadMetricsSchema } from './domain'
describe('shared contracts', () => {
  it('bounds cohort size and age range', () => {
    expect(ProfileSchema.parse({ category: 'saas' }).cohortSize).toBe(10000)
    for (const bad of [{ cohortSize: 10001 }, { minAge: 30, maxAge: 18 }, { squadSize: 50 }])
      expect(ProfileSchema.safeParse({ category: 'saas', ...bad }).success).toBe(false)
  })
  it('excludes secrets from persisted mission configuration', () => {
    const request = {
      mode: 'url',
      target: 'https://example.org',
      profile: { category: 'ai' },
      duration: 'rapid',
      sensitivity: 'standard',
      mix: 'real',
    }
    expect(GrayTestConfigSchema.parse(request).authorized).toBe(false)
    expect(GrayTestConfigSchema.safeParse({ ...request, credentials: 'test' }).success).toBe(false)
  })
  it('enforces proportions on the wire', () => {
    expect(LoadMetricsSchema.shape.errorRate.safeParse(2).success).toBe(false)
  })
})
