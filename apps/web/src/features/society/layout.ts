import { aesthetics, networks, seeded, type CitizenPersona } from '@hamomo/shared'
export const modes = ['allPool', 'byStyle', 'byNetwork', 'aligned'] as const
export type Mode = (typeof modes)[number]
export const palette = ['#ab93ff', '#60c8ff', '#ff99c9', '#ffd490', '#7ae4da', '#d2b9ff']
export function sectors(mode: Mode) {
  return mode === 'byStyle' ? aesthetics : mode === 'byNetwork' ? networks : []
}
function center(idx: number, count: number) {
  if (count === 5) return { x: idx < 3 ? (idx + 0.5) / 3 : (idx - 3 + 1) / 3, y: idx < 3 ? 0.28 : 0.72 }
  return { x: ((idx % 3) + 0.5) / 3, y: idx < 3 ? 0.28 : 0.72 }
}
export function clusterLabel(index: number, count: number) {
  const { x, y } = center(index, count)
  return { left: x * 100 + '%', top: (y + 0.167) * 100 + '%' }
}
// Normalized coordinates keep hit tests, the gallery and the full-screen canvas in sync.
export function layout(pool: CitizenPersona[], mode: Mode, selected: ReadonlySet<string>) {
  const random = seeded(1832)
  const points = new Float32Array(pool.length * 2)
  const centers = new Float32Array(pool.length * 2)
  const lights = new Float32Array(pool.length * 3)
  const colors = palette.map((hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)))
  const buckets = Array.from({ length: 8 }, () => [] as number[])
  const count = sectors(mode).length
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i]!
    const k =
      mode === 'byNetwork' ? networks.indexOf(p.networkTier) : aesthetics.indexOf(p.aestheticPreference)
    const active = selected.has(p.id)
    const group = !active ? 6 : mode === 'aligned' ? 7 : k
    buckets[group]!.push(i)
    const c = count ? center(k, count) : { x: 0.5, y: 0.5 }
    centers[i * 2] = c.x
    centers[i * 2 + 1] = c.y
    const radius = Math.pow(random(), count ? 0.72 : 0.9)
    const angle =
      (i % 5) * ((2 * Math.PI) / 5) +
      radius * (count ? 3.5 : 5.15) +
      (random() - 0.5) * (count ? 1.28 : i % 4 === 1 ? 3.4 : 0.37)
    const spreadX = count ? 0.14 : 0.45,
      spreadY = count ? 0.156 : 0.385
    const dx = Math.cos(angle) * radius * spreadX
    const dy = Math.sin(angle) * radius * spreadY
    points[i * 2] = c.x + dx + (random() - 0.5) * 0.026
    points[i * 2 + 1] = c.y + dy + (random() - 0.5) * 0.048 - (count ? 0 : 0.34 * dx)
    const warm = Math.max(0, 1 - radius * 2.4)
    const spiral = [
      125 + warm * 130 + Math.sin(angle) * 41,
      102 + radius * 54 + warm * 86,
      248 - warm * 66,
    ]
    const rgb = !active
      ? [26, 29, 58]
      : mode === 'aligned'
        ? [255, 169, 95]
        : count || i % 5 === 0
          ? colors[k]!
          : spiral
    for (let c = 0; c < 3; c++) lights[i * 3 + c] = rgb[c]!
  }
  return { points, buckets, centers, lights }
}
export function nearest(
  points: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
  radius = 12,
  candidates?: ReadonlySet<number>,
) {
  let best = -1,
    dist = radius * radius
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i]! * width - x
    if (Math.abs(dx) > radius) continue
    const dy = points[i + 1]! * height - y
    const d = dx * dx + dy * dy
    if (d < dist && (!candidates || candidates.has(i / 2))) {
      dist = d
      best = i / 2
    }
  }
  return best
}
export function progress(ms: number) {
  const s = ms / 1000
  return ms >= 1100 ? 1 : 1 - Math.exp(-7 * s) * (Math.cos(7 * s) + Math.sin(7 * s))
}
