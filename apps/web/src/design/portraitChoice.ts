import type { CitizenPersona } from '@hamomo/shared'

const senior = [6, 39, 40, 41, 42, 43, 44]
const mature = [3, 4, 7, 8, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38]
const young = Array.from({ length: 32 }, (_, i) => (i >= 6 ? i + 1 : i))
const choices = (age: number) => (age >= 62 ? senior : age >= 48 ? mature : young)
const start = (id: number) => Math.imul((id * 1091) ^ 2695, 2654435761) >>> 0

export function choice(person: CitizenPersona, offset = 0) {
  const options = choices(person.age)
  return options[(start(Number(person.id.slice(3))) + offset) % options.length]!
}
