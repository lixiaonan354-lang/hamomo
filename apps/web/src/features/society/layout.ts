import { armAngle } from './orbit'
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
function geometry(pool: CitizenPersona[], mode: Mode) {
  const random = seeded(1832)
  const points = new Float32Array(pool.length * 2)
  const centers = new Float32Array(pool.length * 2)
  const lights = new Float32Array(pool.length * 3)
  const colors = palette.map((hex) => [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)))
  const count = sectors(mode).length
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i]!
    const k =
      mode === 'byNetwork' ? networks.indexOf(p.networkTier) : aesthetics.indexOf(p.aestheticPreference)
    const c = count ? center(k, count) : { x: 0.5, y: 0.5 }
    centers[i * 2] = c.x
    centers[i * 2 + 1] = c.y
    // The same logarithmic spiral as the emitting gas. Thicker, diffuse
    // outer arms and a halo of independent stars keep the silhouette soft.
    const radius = 0.009 + 0.966 * Math.pow(random(), count ? 0.64 : 0.72)
    const scatter = random() + random() + random() - 1.5
    const angle =
      armAngle(radius, i % 6 < 4 ? i % 2 : (i % 2) + 2) +
      (i % 10 < 7 ? scatter * (0.41 + 0.24 * radius) : random() * Math.PI * 2)
    points[i * 2] = c.x + Math.cos(angle) * radius * (count ? 0.144 : 0.5)
    points[i * 2 + 1] = c.y + Math.sin(angle) * radius * (count ? 0.155 : 0.5)
    const warm = Math.max(0, 1 - radius * 3.3)
    const hue = random()
    const spiral =
      hue > 0.935
        ? [255, 168 + 62 * warm, 113]
        : hue > 0.82
          ? [226, 164, 249]
          : hue > 0.59
            ? [185, 216, 255]
            : hue > 0.37
              ? [126, 185, 255]
              : [171, 154, 255]
    const rgb = count ? colors[k]! : mode === 'aligned' && i % 3 === 0 ? [255, 196, 139] : spiral
    const core = [255, 226, 179]
    for (let a = 0; a < 3; a++) lights[i * 3 + a] = rgb[a]! * (1 - warm) + warm * core[a]!
  }
  return { points, centers, lights }
}
// Reuse the immutable geometry when searching, filtering or replaying transitions.
const shapes = new WeakMap<CitizenPersona[], Map<Mode, ReturnType<typeof geometry>>>()
export function layout(pool: CitizenPersona[], mode: Mode) {
  let shapesForPool = shapes.get(pool)
  if (!shapesForPool) {
    shapesForPool = new Map()
    shapes.set(pool, shapesForPool)
  }
  let shape = shapesForPool.get(mode)
  if (!shape) {
    shape = geometry(pool, mode)
    shapesForPool.set(mode, shape)
  }
  return shape
}

// Selection changes far more often than geometry. Reuse a byte per citizen
// for both lighting and hit tests, local to each canvas (including fullscreen).
export function selectionMask(pool: readonly CitizenPersona[]) {
  const index = new Map<string, number>()
  for (let i = 0; i < pool.length; i++) index.set(pool[i]!.id, i)
  const active = new Uint8Array(pool.length)
  return {
    active,
    update(selected: readonly CitizenPersona[]) {
      if (selected === pool) {
        active.fill(1)
        return
      }
      active.fill(0)
      for (const p of selected) {
        const i = index.get(p.id)
        if (i !== undefined) active[i] = 1
      }
    },
  }
}
export function nearest(
  points: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
  radius = 12,
  candidates?: Uint8Array,
) {
  let best = -1,
    dist = radius * radius
  for (let i = 0; i < points.length; i += 2) {
    const dx = points[i]! * width - x
    if (Math.abs(dx) > radius) continue
    const dy = points[i + 1]! * height - y
    const d = dx * dx + dy * dy
    if (d < dist && (!candidates || candidates[i / 2])) {
      dist = d
      best = i / 2
    }
  }
  return best
}
export function progress(ms: number) {
  const s = Math.max(ms, 0) / 1000
  return ms >= 1100 ? 1 : 1 - Math.exp(-7 * s) * (Math.cos(7 * s) + Math.sin(7 * s))
}
