import type { CitizenPersona } from '../domain'
import { getCitizens, seeded } from './generator'

export const ties = ['peers', 'neighbors', 'studio'] as const
export type Tie = (typeof ties)[number]
export type Bond = { id: string; tie: Tie }
export function buildCommunity(pool: readonly CitizenPersona[]) {
  const links = new Map<string, Bond[]>(pool.map((person) => [person.id, []]))
  const random = seeded(31878)
  const pair = (a: string, b: string, tie: Tie) => {
    const left = links.get(a)!,
      right = links.get(b)!
    if (left.some((link) => link.id === b) || a === b) return
    left.push({ id: b, tie })
    right.push({ id: a, tie })
  }
  // Synthetic memberships are fixed before layout, selection or any task.
  // Each club is a small circle with two adjacent peers at most per member.
  for (const tie of ties) {
    const groups = new Map<string, string[]>()
    for (const person of pool) {
      const joins = random()
      if (joins > (tie === 'peers' ? 0.66 : tie === 'neighbors' ? 0.43 : 0.24)) continue
      const key =
        tie === 'peers'
          ? person.role + person.language
          : tie === 'neighbors'
            ? person.language + person.region
            : person.aestheticPreference
      const group = groups.get(key) ?? []
      group.push(person.id)
      groups.set(key, group)
    }
    for (const members of groups.values()) {
      for (let i = members.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        const old = members[i]!
        members[i] = members[j]!
        members[j] = old
      }
      for (let pos = 0; pos < members.length;) {
        const end = Math.min(pos + 2 + Math.floor(random() * 4), members.length)
        for (let i = pos + 1; i < end; i++) pair(members[i - 1]!, members[i]!, tie)
        if (end - pos > 2) pair(members[end - 1]!, members[pos]!, tie)
        pos = end
      }
    }
  }
  return links
}

let graph: ReturnType<typeof buildCommunity> | undefined
export function connections(id: string): readonly Bond[] {
  graph ??= buildCommunity(getCitizens())
  return graph.get(id) ?? []
}
