import { connections, getCitizens } from '@hamomo/shared'
import { expect, it } from 'vitest'
import { portraitIndex } from './portraits'
import { choice } from './portraitChoice'
import overrides from './portraitOverrides.json'

it('keeps portraits distinct within every selectable constellation', () => {
  const people = getCitizens()
  const portraits = new Map(people.map((p) => [p.id, portraitIndex(p)]))
  const duplicates = people.filter((p) => {
    const faces = [portraits.get(p.id), ...connections(p.id).map((link) => portraits.get(link.id))]
    return faces.includes(undefined) || new Set(faces).size !== faces.length
  })
  expect(
    duplicates.map((p) => p.id),
    'Regenerate using node --import tsx tools/assign-portraits.mjs',
  ).toEqual([])
  expect(people.filter((p) => portraitIndex(p) !== choice(p))).toHaveLength(overrides.length)
  expect([...portraits.values()].every((slot) => slot >= 0 && slot < 45)).toBe(true)
})
