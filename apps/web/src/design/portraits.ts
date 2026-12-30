import type { CitizenPersona } from '@hamomo/shared'
import { choice } from './portraitChoice'
import overrides from './portraitOverrides.json'

// Each integer encodes a catalogue number and a six-bit portrait slot.
// Avoid generating 10,000 citizens and a social graph for the home page.
const faces = new Map(overrides.map((value) => [value >> 6, value & 63]))
export function portraitIndex(person: CitizenPersona) {
  return faces.get(Number(person.id.slice(3))) ?? choice(person)
}
