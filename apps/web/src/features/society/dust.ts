import { seeded } from '@hamomo/shared/random'
import { clamp, wrap, type Chart } from './camera'
import { armAngle, projectPoint, twist, type Disc } from './orbit'
import type { Radiance } from './raster'
import type { Starlight } from './starlight'

export const dustCount = 24576
const size = 7
let grains: Float32Array | undefined
// Very small, faint grains in narrow ribbons give the diffuse light a
// fine structure. Only the catalogue pass emits luminous stellar cores.
function filaments() {
  const sample = new Float32Array(size * dustCount)
  const rand = seeded(889143)
  const noise = () => rand() + rand() + rand() - 1.5
  const groups = Array.from({ length: 160 }, (_, i) => ({
    r: rand() * 0.78 + 0.04,
    arm: i % 6 < 4 ? i % 2 : (i % 2) + 2,
    off: noise() * 0.33,
    length: 0.06 + 0.39 * rand(),
    z: noise() * 0.05,
    color: rand(),
    scatter: 0.002 + rand() ** 2 * 0.061,
  }))
  for (let i = 0; i < dustCount; i++) {
    const g = groups[(rand() * groups.length) | 0]!
    const r = Math.abs(g.r + noise() * g.length)
    const u = armAngle(r, g.arm) + g.off + g.scatter * noise() + 0.041 * Math.sin(r * 27 + g.arm)
    const k = i * size
    const strength = (0.15 + 0.85 * rand() ** 2) * clamp(Math.min((1 - r) * 4.55, r * 8.7), 0, 1)
    const hue =
      r < 0.238
        ? [1, 0.8, 0.59]
        : g.color < 0.19
          ? [1, 0.38, 0.71]
          : g.color < 0.6
            ? [0.48, 0.79, 1]
            : [0.71, 0.67, 1]
    sample[k] = r * Math.cos(u)
    sample[k + 1] = r * Math.sin(u)
    sample[k + 2] = g.z + noise() * g.scatter * 0.66
    sample[k + 3] = twist(r)
    for (let j = 0; j < 3; j++) sample[k + 4 + j] = hue[j]! * strength
  }
  return sample
}
export function scatter(
  screen: Radiance | Starlight,
  pose: Disc,
  map: Chart,
  zoom: number,
  w: number,
  h: number,
  gain: number,
  count: number,
) {
  if (gain < 0.01) return
  const data = (grains ??= filaments())
  const intensity = clamp(zoom, 0.18, 1) * gain * 117
  const sx = screen.width / w,
    sy = screen.height / h
  const spot = { x: 0, y: 0 }
  for (let j = 0; j < size * count; j += size) {
    projectPoint(pose, data[j]!, data[j + 1]!, data[j + 2]!, data[j + 3]!, spot)
    const x = (wrap(map.cx + spot.x * zoom, map.spanX) + w * 0.5) * sx
    const y = (wrap(map.cy + spot.y * zoom, map.spanY) + h * 0.5) * sy
    if (x < 1 || x >= screen.width - 1 || y < 1 || y >= screen.height - 1) continue
    screen.grain(x, y, intensity * data[j + 4]!, intensity * data[j + 5]!, intensity * data[j + 6]!)
  }
}
