import { devices, type CitizenPersona, type Profile, type Role, type GrayTestConfig } from '../domain'
import { citizensFor } from './personality'

export const audiences: Record<Profile['category'], Role[]> = {
  general: [],
  saas: ['developer', 'manager', 'operations', 'buyer'],
  shop: ['parent', 'buyer', 'freelancer'],
  education: ['student', 'teacher', 'parent'],
  community: ['student', 'creator', 'access'],
  ai: ['developer', 'designer', 'qa', 'creator'],
  portfolio: ['designer', 'freelancer', 'creator'],
}
export function relevance(p: CitizenPersona, profile: Targeting) {
  const targetRoles = profile.roles.length ? profile.roles : audiences[profile.category]
  const distance = Math.max(0, profile.minAge - p.age, p.age - profile.maxAge)
  return (
    (targetRoles.includes(p.role) ? 35 : 0) +
    Math.max(0, 25 - distance * 2.5) +
    (!profile.devices.length || profile.devices.includes(p.device) ? 20 : 0) +
    (!profile.aesthetic || profile.aesthetic === p.aestheticPreference ? 15 : 0) +
    (p.bugSensitivity + p.techLiteracy) / 4
  )
}
export function counts<T>(rows: readonly T[], read: (item: T) => string): Record<string, number> {
  const groups: Record<string, number> = {}
  for (const row of rows) {
    const key = read(row)
    groups[key] = (groups[key] ?? 0) + 1
  }
  return groups
}
export function portrait(pool: CitizenPersona[]) {
  return {
    roles: counts(pool, (p) => p.role),
    devices: counts(pool, (p) => p.device),
    networks: counts(pool, (p) => p.networkTier),
    aesthetics: counts(pool, (p) => p.aestheticPreference),
    age: counts(pool, (p) =>
      p.age < 25 ? '18–24' : p.age < 35 ? '25–34' : p.age < 50 ? '35–49' : '50+',
    ),
    patience: counts(pool, (p) =>
      p.patienceSeconds <= 10
        ? '3–10'
        : p.patienceSeconds <= 20
          ? '11–20'
          : p.patienceSeconds <= 35
            ? '21–35'
            : '36–60',
    ),
    outliers: pool.filter((p) => p.outlier).length,
    total: pool.length,
  }
}
export type Targeting = Omit<Profile, 'cohortSize' | 'squadSize'>

// Relevance lies on a quarter-point grid. A stable bucket pass preserves the
// original pool order for ties. Rank once when the criteria change, slice on resize.
export function rankAudience(profile: Targeting, pool = citizensFor(profile)) {
  const buckets: CitizenPersona[][] = []
  for (const p of pool) {
    const score = relevance(p, profile) * 4
    ;(buckets[score] ??= []).push(p)
  }
  const ranked: CitizenPersona[] = []
  for (let i = buckets.length - 1; i >= 0; i--) {
    const bucket = buckets[i]
    if (bucket) for (const p of bucket) ranked.push(p)
  }
  return ranked
}

export function align(profile: Profile, pool = citizensFor(profile)) {
  const societyCohort = rankAudience(profile, pool).slice(0, profile.cohortSize)
  const chosen = new Set<CitizenPersona>()
  const edgeCount = profile.squadSize >= 10 ? 2 : 1
  const choose = (c?: CitizenPersona) => {
    if (c && chosen.size < profile.squadSize) chosen.add(c)
  }
  const edge = societyCohort.filter((p) => p.outlier)
  for (const person of edge.slice(0, edgeCount)) choose(person)
  const ordinary = societyCohort.filter((p) => !p.outlier)
  const allDevices = Array.from(new Set([...profile.devices, ...devices]))
  for (const device of allDevices) {
    if (![...chosen].some((p) => p.device === device)) choose(ordinary.find((p) => p.device === device))
  }
  for (const p of ordinary) {
    if (chosen.size === profile.squadSize) break
    if (![...chosen].some((c) => p.role === c.role && p.networkTier === c.networkTier)) choose(p)
  }
  for (const p of societyCohort) {
    if (chosen.size === profile.squadSize) break
    choose(p)
  }
  const breakdown = portrait(societyCohort)
  return {
    societyCohort,
    representativeSquad: [...chosen],
    breakdown,
    loadSwarmDistribution: {
      devices: breakdown.devices,
      networks: breakdown.networks,
      patience: breakdown.patience,
    },
  }
}
export type Alignment = ReturnType<typeof align>
export function alignTest(config: GrayTestConfig) {
  return align(config.profile, citizensFor(config.profile, config.personalities))
}
