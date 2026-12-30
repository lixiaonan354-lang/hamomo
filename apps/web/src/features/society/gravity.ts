import { cacheSprite, type Brush, type Sprite } from './brush'
import { seeded } from '@hamomo/shared/random'
import { clamp, type Point } from './camera'
import { Radiation } from './radiation'
import { tau } from './orbit'

export const aperture = { width: 8, height: 4.8 }
export const lensRadius = (width: number, height: number) =>
  clamp(Math.min(width, height) * 0.139, 39, 114)
export type Well = Point & { radius: number; spin: number }

// Positive image of a point-mass lens, with a smooth cutoff five radii
// out. Use the deflected position in BOTH the catalogue and the hit map.
export function refract(well: Well, x: number, y: number, out: Point) {
  const dx = x - well.x,
    dy = y - well.y
  const d2 = dx * dx + dy * dy
  const r2 = well.radius * well.radius
  if (d2 >= 25 * r2 || d2 < 0.00001) {
    out.x = x
    out.y = y
    return
  }
  const falloff = 1 - d2 / (25 * r2)
  const lift = (Math.sqrt(1 + (4.6 * r2) / d2) - 1) * 0.5 * falloff * falloff + 1
  const turn = (well.spin * falloff * falloff) / (1 + d2 / r2)
  const c = Math.cos(turn) * lift,
    s = Math.sin(turn) * lift
  out.x = well.x + c * dx - s * dy
  out.y = well.y + s * dx + c * dy
}

// Orbits are sampled once in their local frame. Each ring advects a
// band-limited heat signal at its Kepler rate, with stronger blue emission
// on the approaching limb. Rays on the far side fold up over the shadow.
const steps = 1024
function rings() {
  const rand = seeded(438378)
  return Array.from({ length: 67 }, (_, i) => {
    const r = 1.062 + ((i + rand() * 0.66) / 67) ** 1.26 * 2.616
    const rate = (steps * 0.58) / r ** 1.5
    const altitude = (rand() + rand() - 1) * (0.053 + rand() ** 2 * 0.142)
    const amplitude = (13 + rand() ** 2 * 51) * clamp((3.78 - r) * 0.49, 0, 1) ** 1.48
    const heat = new Float32Array(steps)
    const orbit = new Float32Array(steps * 6)
    const p = rand() * tau,
      q = rand() * tau,
      b = rand() * tau
    for (let j = 0; j < steps; j++) {
      const t = (tau * j) / steps,
        x = r * Math.cos(t),
        y = Math.sin(t)
      const froth =
        0.5 + 0.25 * Math.sin(7 * t + p) + 0.13 * Math.sin(29 * t + q) + 0.12 * Math.cos(3 * t + b)
      heat[j] =
        amplitude *
        (0.26 + froth * 0.52 + 3.9 * froth ** 4 + 7 * Math.max(0, Math.cos(4 * t + p)) ** 79)
      const hue = clamp(x * 0.41, -1, 1)
      const k = j * 6
      orbit[k] = x
      orbit[k + 1] = r * y
      orbit[k + 2] =
        altitude +
        0.01 * Math.sin(2 * t + p) -
        (y < 0 ? (y * y * (0.95 + (r - 1) * 0.115)) / (1 + 0.31 * x * x) : 0)
      orbit[k + 3] = clamp(1 + hue * 0.87, 0.32, 1)
      orbit[k + 4] = clamp(0.955 - 0.25 * hue - 0.3 * hue * hue, 0.36, 0.98)
      orbit[k + 5] = clamp(0.91 - 0.66 * hue, 0.35, 1)
    }
    return { rate, heat, orbit }
  })
}

let disc: Radiation | undefined
let streams: ReturnType<typeof rings> | undefined
function accretion(ctx: Brush, time: number, opacity: number) {
  const light = (disc ??= new Radiation(460, 248, 7.8, 4.2))
  light.clear()
  const tilt = 0.124 + 0.028 * Math.sin(0.85 * time)
  for (const { rate, heat, orbit } of (streams ??= rings())) {
    const phase = time * rate
    const shift = Math.floor(phase)
    const f = phase - shift
    for (let j = 0; j < steps; j++) {
      const pixel = (j - shift) & (steps - 1)
      const energy = heat[pixel]! * (1 - f) + heat[(pixel - 1) & (steps - 1)]! * f
      const k = j * 6
      const x = orbit[k]!,
        depth = orbit[k + 1]!,
        y = depth * tilt + orbit[k + 2]!
      const r = orbit[k + 3]!,
        g = orbit[k + 4]!,
        b = orbit[k + 5]!
      if (depth >= 0 || x * x + y * y > 1) light.point(x, y, r, g, b, energy)
      if (depth < 0 && x * x + y * y > 1.11) light.point(x, -y * 0.94, r, g, b, energy * 0.26)
    }
  }
  light.flush(ctx, opacity * 0.91, 1, true)
}

// The circular shadow has the same profile at every inclination.
let umbra: Sprite | undefined
function makeShadow() {
  return cacheSprite(496, (ctx) => {
    ctx.scale(496 / 4.7, 496 / 4.7)
    const voidLight = ctx.createRadialGradient(0, 0, 0.91, 0, 0, 2.35)
    voidLight.addColorStop(0, '#01000a')
    voidLight.addColorStop(0.06, '#100820de')
    voidLight.addColorStop(0.35, '#04051c8e')
    voidLight.addColorStop(1, '#03011900')
    ctx.fillStyle = voidLight
    ctx.fillRect(-2.35, -2.35, 4.7, 4.7)
    ctx.globalCompositeOperation = 'lighter'
    const ring = ctx.createRadialGradient(0, 0, 0.82, 0, 0, 1.65)
    ring.addColorStop(0, '#321e6300')
    ring.addColorStop(0.13, '#84b8ff36')
    ring.addColorStop(0.203, '#fffde5')
    ring.addColorStop(0.22, '#ffac8e9b')
    ring.addColorStop(0.34, '#a473ed3d')
    ring.addColorStop(1, '#8656ee00')
    ctx.fillStyle = ring
    ctx.fillRect(-1.65, -1.65, 3.3, 3.3)
    ctx.globalCompositeOperation = 'source-over'
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    shadow.addColorStop(0, '#010008')
    shadow.addColorStop(0.81, '#010008')
    shadow.addColorStop(0.965, '#110724')
    shadow.addColorStop(1, '#250f4b4a')
    ctx.beginPath()
    ctx.arc(0, 0, 1, 0, tau)
    ctx.fillStyle = shadow
    ctx.fill()
  })
}

export function drawWell(ctx: Brush, well: Well, time: number, opacity: number, white: Sprite) {
  const r = well.radius
  if (r < 2 || opacity <= 0) return
  ctx.save()
  ctx.translate(well.x, well.y)
  ctx.rotate(-0.29 + Math.sin(time * 0.46) * 0.09)
  ctx.scale(r, r)
  ctx.globalAlpha = opacity
  ctx.drawImage((umbra ??= makeShadow()), -2.35, -2.35, 4.7, 4.7)
  ctx.globalCompositeOperation = 'lighter'
  accretion(ctx, time, opacity)
  for (let j = 0; j < 7; j++) {
    const phase = (time * 1.52 + j * 0.88) % tau
    const x = Math.cos(phase) * 1.058,
      y = -Math.sin(phase) * 1.058
    const d = 0.22 + 0.2 * Math.sin(phase * 3 + j)
    ctx.globalAlpha = opacity * 0.8
    ctx.drawImage(white, x - d, y - d, d * 2, d * 2)
  }
  ctx.restore()
}
