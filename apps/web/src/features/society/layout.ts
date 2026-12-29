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
    const rgb = mode === 'aligned' ? [255, 169, 95] : count || i % 5 === 0 ? colors[k]! : spiral
    for (let c = 0; c < 3; c++) lights[i * 3 + c] = rgb[c]!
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
