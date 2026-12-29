import { aesthetics, devices, locales, networks, roles, type CitizenPersona } from '../domain'
import { names, surnames } from './language'

export const POOL_SIZE = 10_000
export const DEFAULT_SEED = 732941
export function seeded(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}
const bound = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
export function generateCitizens(seed = DEFAULT_SEED, limit = POOL_SIZE): CitizenPersona[] {
  const random = seeded(seed)
  const int = (n: number) => Math.floor(random() * n)
  const pick = <T>(values: readonly T[]) => values[int(values.length)]!
  const grade = () => 1 + int(10)
  const trait = () => Math.round(((random() + random() + random()) * 100) / 3)
  const citizens: CitizenPersona[] = []
  for (let i = 0; i < Math.min(POOL_SIZE, Math.trunc(limit)); i++) {
    const role = pick(roles)
    const specialist = role === 'developer' || role === 'qa'
    const outlier = random() < 0.15
    const story = (i * 7411 + (seed >>> 0)) % POOL_SIZE
    const quirk = outlier ? story % 6 : -1
    const aestheticPreference = role === 'access' && random() < 0.55 ? 'contrast' : pick(aesthetics)
    const device = quirk === 0 ? 'android' : pick(devices)
    const networkTier = quirk === 1 ? 'subway' : pick(networks)
    const big5 = {
      openness: trait(),
      conscientiousness: trait(),
      extraversion: trait(),
      agreeableness: trait(),
      neuroticism: trait(),
    }
    const age =
      role === 'student'
        ? 18 + int(12)
        : role === 'parent'
          ? 26 + int(38)
          : 19 + Math.floor(57 * random() ** 1.45)
    const nameIndex = story % names.length
    const surnameIndex = (Math.floor(story / 13) + i) % surnames.length
    citizens.push({
      id: 'HM-' + String(i + 1).padStart(5, '0'),
      name: names[nameIndex]![0] + ' ' + surnames[surnameIndex]![0],
      nameIndex,
      surnameIndex,
      age,
      region: int(12),
      cityTier: 1 + int(3),
      role,
      story,
      outlier,
      big5,
      patienceSeconds:
        quirk === 1
          ? 3
          : bound(3 + int(30) + Math.round(big5.conscientiousness * 0.32) - int(8), 3, 60),
      techLiteracy: specialist ? 8 + int(3) : role === 'parent' ? 1 + int(6) : grade(),
      bugSensitivity: role === 'qa' || quirk === 3 ? 10 : grade(),
      aestheticPreference,
      clutterTolerance: aestheticPreference === 'minimal' ? 1 + int(3) : grade(),
      motionTolerance: role === 'access' || quirk === 4 ? 1 : grade(),
      device,
      networkTier,
      language: pick(locales),
    })
  }
  return citizens
}
let pool: CitizenPersona[] | undefined
export function getCitizens() {
  return (pool ??= generateCitizens())
}
export function citizenById(id: string, pool = getCitizens()) {
  const citizen = pool[Number(id.slice(3)) - 1]
  return citizen?.id === id ? citizen : undefined
}
