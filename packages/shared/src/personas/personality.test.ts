import { describe, expect, it } from 'vitest'
import {
  CitizenPersonaSchema,
  PersonalityEditsSchema,
  ProfileSchema,
  traits,
  getCitizens,
  citizenById,
  connections,
  buildCommunity,
  contextualize,
  citizensFor,
  interpretPersonality,
  personalityOf,
  perspectiveOf,
  alignTest,
  reportCitizen,
  scenarioConfig,
  dimensions,
  bounds,
  valueOfTrait,
  setTrait,
} from '../index'

const original = citizenById('HM-00006')!
describe('personality descriptions', () => {
  it('changes recognized dimensions only and preserves the base', () => {
    const initial = structuredClone(original)
    const reading = interpretPersonality(original, '有点内向，特别细心，最多愿意等三秒。')
    expect(reading.signals).toEqual(['conscientiousness', 'extraversion', 'patienceSeconds'])
    expect(reading.values.patienceSeconds).toBe(3)
    expect(reading.values.big5.conscientiousness).toBeGreaterThan(90)
    expect(reading.values.big5.extraversion).toBeLessThan(50)
    expect(reading.values.big5.openness).toBe(original.big5.openness)
    expect(interpretPersonality(original, '蓝色 书桌 西瓜').signals).toEqual([])
    expect(original).toEqual(initial)
  })
  it('keeps unrelated durations and negative cues out of the wrong fields', () => {
    for (const text of ['没有耐心', '没什么耐心', '缺乏耐心', '耐心不足', '不愿意等待']) {
      expect(interpretPersonality(original, text).values.patienceSeconds, text).toBeLessThan(20)
    }
    const plain = interpretPersonality(original, '安静耐心，不喜欢社交，爱看 5 秒的动画。')
    expect(plain.values.patienceSeconds).toBeGreaterThan(40)
    expect(plain.values.big5.extraversion).toBeLessThan(35)
    expect(
      interpretPersonality(original, '喜欢 3 秒动效，最多愿意等 12 秒').values.patienceSeconds,
    ).toBe(12)
    expect(
      interpretPersonality(original, 'Prefers 3 second animations, waits at most 7 seconds.').values
        .patienceSeconds,
    ).toBe(7)
    expect(interpretPersonality(original, '动画时长 5 秒').signals).not.toContain('patienceSeconds')
  })
  it('recognizes negation, intensity, EN and Japanese in the same rule set', () => {
    const a = interpretPersonality(
      original,
      '性格不太外向，喜欢探索，对 BUG 不敏感，不喜欢动画，最多等十六秒。',
    )
    expect(a.values.big5.extraversion).toBeLessThan(50)
    expect(a.values.big5.openness).toBeGreaterThan(70)
    expect(a.values.bugSensitivity).toBeLessThan(5)
    expect(a.values.motionTolerance).toBeLessThan(5)
    expect(a.values.patienceSeconds).toBe(16)
    const b = interpretPersonality(
      original,
      'Very friendly, extremely curious, not patient, hates clutter. Calm and quiet.',
    )
    expect(b.values.big5.agreeableness).toBeGreaterThan(90)
    expect(b.values.big5.neuroticism).toBeLessThan(20)
    expect(b.values.patienceSeconds).toBeLessThan(20)
    expect(b.values.clutterTolerance).toBeLessThan(5)
    const c = interpretPersonality(original, '内気で優しい。とても几帳面。５秒待てる。')
    expect(c.values.big5.extraversion).toBeLessThan(30)
    expect(c.values.big5.agreeableness).toBeGreaterThan(70)
    expect(c.values.big5.conscientiousness).toBeGreaterThan(90)
    expect(c.values.patienceSeconds).toBe(5)
    expect(interpretPersonality(original, '愿意等 900 秒').values.patienceSeconds).toBe(60)
    expect(interpretPersonality(original, '只等 1 秒').values.patienceSeconds).toBe(3)
  })
  it('accepts only numeric settings for real citizen IDs and clamps all controls', () => {
    const edit = personalityOf(original)
    for (const d of dimensions) {
      setTrait(edit, d, -9)
      expect(valueOfTrait(edit, d)).toBe(bounds(d)[0])
      setTrait(edit, d, 999)
      expect(valueOfTrait(edit, d)).toBe(bounds(d)[1])
    }
    for (const id of ['HM-00000', 'HM-10001', 'HM-A0000', 'HM-002']) {
      expect(PersonalityEditsSchema.safeParse({ [id]: edit }).success).toBe(false)
    }
    expect(PersonalityEditsSchema.safeParse({ 'HM-10000': edit, 'HM-00001': edit }).success).toBe(true)
    expect(
      PersonalityEditsSchema.safeParse({ 'HM-00001': { ...edit, raw: 'do not store' } }).success,
    ).toBe(false)
  })
})
it('adapts task-specific traits while preserving identity and respecting frozen edits', () => {
  const people = getCitizens()
  const edu = ProfileSchema.parse({ category: 'education', adaptive: true })
  const shop = ProfileSchema.parse({ category: 'shop', adaptive: true })
  expect(citizensFor({ ...shop, adaptive: false })).toBe(people)
  const students = citizensFor(edu)
  const buyers = citizensFor(shop)
  expect(new Set(students.map(perspectiveOf)).size).toBe(4)
  const variations = new Set<number>()
  for (const index of [0, 1, 2, 7, 13, 225, 345, 5010, 9999]) {
    const p = students[index]!,
      base = people[index]!
    expect(CitizenPersonaSchema.safeParse(p).success).toBe(true)
    expect(p.patienceSeconds).toBeGreaterThan(buyers[index]!.patienceSeconds)
    expect([p.id, p.role, p.device, p.networkTier, p.age, p.story]).toEqual([
      base.id,
      base.role,
      base.device,
      base.networkTier,
      base.age,
      base.story,
    ])
    for (const key of traits) expect(Math.abs(p.big5[key] - base.big5[key])).toBeLessThan(19)
    variations.add(p.big5.openness - base.big5.openness)
  }
  expect(variations.size).toBeGreaterThan(1)
  const values = interpretPersonality(original, '相当外向，很好奇，能等 12 秒').values
  const edits = { [original.id]: values }
  for (const profile of [edu, shop]) {
    const config = { ...scenarioConfig('campus'), profile, personalities: edits }
    const p = alignTest(config).societyCohort.find((p) => p.id === original.id)!
    expect(personalityOf(p)).toEqual(values)
    expect(reportCitizen(original.id, config)).toEqual(p)
    expect(contextualize(original, profile, edits)).toEqual(p)
    expect(contextualize(original, profile)).not.toEqual(p)
  }
})
it('builds the same sparse reciprocal graph for every visit, including isolated citizens', () => {
  const people = getCitizens()
  const graph = buildCommunity(people)
  let alone = 0,
    linked = 0
  for (const p of people) {
    const edges = graph.get(p.id)!
    if (!edges.length) alone++
    else linked++
    if (edges.length > 6 || new Set(edges.map((e) => e.id)).size !== edges.length)
      throw Error('duplicate or unbounded')
    for (const { id, tie } of edges) {
      const other = citizenById(id)!
      if (p.id === id || !connections(id).some((e) => e.id === p.id && e.tie === tie))
        throw Error('non-reciprocal')
      if (tie === 'studio' && p.aestheticPreference !== other.aestheticPreference)
        throw Error('wrong club')
      if (tie === 'neighbors' && p.region !== other.region) throw Error('wrong region')
      if (tie === 'peers' && p.role !== other.role) throw Error('wrong profession')
    }
  }
  expect(alone).toBeGreaterThan(0)
  expect(linked).toBeGreaterThan(0)
  expect(alone + linked).toBe(10000)
  expect(connections('nonexistent')).toEqual([])
  expect(connections('HM-00006')).toHaveLength(6)
  expect(connections('HM-00017')).toHaveLength(0)
})
