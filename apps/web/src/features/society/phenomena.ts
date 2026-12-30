import { seeded } from '@hamomo/shared/random'
import { cacheSprite, type Sprite, type Brush } from './brush'
import { clamp, type Point } from './camera'
import { drawWell, lensRadius, type Well } from './gravity'
import { tau } from './orbit'
import { swim } from './whale'

export const secrets = ['gravity', 'meteor', 'origin', 'voyager'] as const
export type Secret = (typeof secrets)[number]
export const durations: Record<Secret, number> = { gravity: 8.8, meteor: 9.6, origin: 10, voyager: 12 }

export type Encounter = {
  key: Secret
  start: number
  held: boolean
  release?: number
  target: Point
  aim: Point
  well?: Well
  time: number
  light: number
}

export function encounter(key: Secret, clock: number, x = 0.5, y = 0.5, held = false): Encounter {
  return { key, start: clock, held, aim: { x, y }, target: { x, y }, time: 0, light: 0 }
}

function smooth(phase: number) {
  const u = clamp(phase, 0, 1)
  return u * u * (3 - 2 * u)
}
export function evolve(e: Encounter, clock: number, dt: number, w: number, h: number, still: boolean) {
  const duration = durations[e.key]
  const t = (e.time = still ? e.time || duration * 0.4 : clock - e.start)
  const release = e.release
  const light = (e.light =
    smooth(t / (e.key === 'gravity' ? 0.37 : 0.84)) *
    (release !== undefined
      ? still
        ? 0
        : 1 - smooth((clock - release) * 1.34)
      : e.held
        ? 1
        : smooth((duration - t) * 0.88)))
  const k = still ? 1 : 1 - Math.exp(-dt * (e.held ? 42 : 7))
  e.aim.x += (e.target.x - e.aim.x) * k
  e.aim.y += (e.target.y - e.aim.y) * k
  if (e.key === 'gravity') {
    e.well = {
      x: e.aim.x * w,
      y: e.aim.y * h,
      radius: lensRadius(w, h) * Math.sqrt(light),
      spin: 1.88 + 0.87 * Math.sin(t * 1.36),
    }
  }
  return release !== undefined ? !still && clock - release < 0.75 : e.held || t < duration
}

const random = seeded(393858)
const tones = ['#6bc9ff', '#9178ff', '#ffd6ac', '#ff87cc', '#eafffe']
const travelers = Array.from({ length: 495 }, (_, i) => {
  const a = random() * tau
  const r = 0.094 + 0.275 * random() ** 1.9
  return {
    x: r * Math.cos(a),
    y: r * Math.sin(a),
    speed: 0.27 + random() * 0.42,
    phase: random(),
    length: 0.5 + random() ** 2,
    size: 0.51 + random() ** 2 * 1.5,
    color: i % 7 === 0 ? 2 : i % 11 === 0 ? 3 : i % 3 === 0 ? 4 : i % 2,
  }
})

const haze = new Map<string, Sprite>()
function aura(ctx: Brush, x: number, y: number, r: number, tint: string, power: number) {
  let image = haze.get(tint)
  if (!image) {
    image = cacheSprite(208, (brush) => {
      const fill = brush.createRadialGradient(0, 0, 0, 0, 0, 104)
      fill.addColorStop(0, tint)
      fill.addColorStop(0.159, tint + '64')
      fill.addColorStop(0.51, tint + '21')
      fill.addColorStop(1, tint + '00')
      brush.fillStyle = fill
      brush.fillRect(-104, -104, 208, 208)
    })
    haze.set(tint, image)
  }
  ctx.globalAlpha = power
  ctx.drawImage(image, x - r, y - r, r * 2, r * 2)
}

function jump(ctx: Brush, e: Encounter, w: number, h: number, glints: Sprite[]) {
  const t = e.time,
    power = e.light
  const tilt = e.aim.x - 0.5,
    pitch = e.aim.y - 0.5
  const x = w * (0.5 + tilt * 0.74 + Math.sin(t * 0.99) * 0.022)
  const y = h * (0.5 + pitch * 0.74 + Math.cos(t * 0.72) * 0.024)
  const scale = Math.hypot(w, h)
  const charge = smooth(t / 2) * smooth((durations.meteor - t) * 0.53)
  const motion = 0.195 * t + 0.075 * t * t - 0.00492 * t * t * t
  ctx.globalCompositeOperation = 'lighter'
  aura(ctx, x, y, scale * 0.63, '#485fff', power * 0.39)
  aura(ctx, x, y, scale * 0.19, '#ce80ff', power * 0.21)
  const roll = 0.085 * Math.sin(t * 0.95) + 0.37 * tilt
  const c = Math.cos(roll),
    s = Math.sin(roll)
  ctx.lineCap = 'round'
  // Project both shutter times through the same curving flight path.
  for (const p of travelers) {
    const depth = 1 - ((motion * p.speed + p.phase) % 1)
    const z = 0.054 + depth * 2.49
    const z0 = z + p.length * (0.025 + charge * 0.3)
    const u = scale * (p.x * c - p.y * s),
      v = scale * (p.y * c + p.x * s)
    const bx = w * tilt * 0.12,
      by = h * pitch * 0.12
    const sx = x + u / z + bx / (z * z + 0.3),
      sy = y + v / z + by / (z * z + 0.3)
    const ox = x + u / z0 + bx / (z0 * z0 + 0.3),
      oy = y + v / z0 + by / (z0 * z0 + 0.3)
    if (ox < -10 || ox > w + 10 || oy < -10 || oy > h + 10) continue
    const alpha = (power * clamp((1 - depth) * 3.2, 0, 1)) / (1 + 7 * depth * depth)
    const color = tones[p.color]!
    const bright = p.size > 1.41 && depth < 0.48
    if (bright) {
      const g = ctx.createLinearGradient(ox, oy, sx, sy)
      g.addColorStop(0, color + '00')
      g.addColorStop(0.63, color)
      g.addColorStop(1, '#ffffff')
      ctx.strokeStyle = g
    } else ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(sx, sy)
    if (bright) {
      ctx.lineWidth = 5.5
      ctx.globalAlpha = alpha * 0.155
      ctx.stroke()
      ctx.globalAlpha = alpha
      ctx.drawImage(glints[p.color % 3]!, sx - 9, sy - 9, 18, 18)
    }
    ctx.lineWidth = p.size * (1.1 - 0.77 * depth)
    ctx.globalAlpha = alpha
    ctx.stroke()
  }
}

function binary(ctx: Brush, e: Encounter, w: number, h: number, origin: Point, glints: Sprite[]) {
  const t = e.time,
    a = e.light
  const r = clamp(Math.min(w, h) * 0.25, 74, 229)
  const back = Math.sin(t * 1.31)
  ctx.translate(origin.x, origin.y)
  ctx.rotate(-0.43 + 0.23 * Math.sin(t * 0.7))
  ctx.globalCompositeOperation = 'lighter'
  const flare = Math.sin(t * 2.72) ** 8
  aura(ctx, 0, 0, 1.77 * r, '#7648ff', a * 0.54)
  const wave = (t * 0.58) % 1
  for (let j = 0; j < 3; j++) {
    const u = (wave + j / 3) % 1
    const distance = r * (0.55 + u * 1.48)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, distance)
    grad.addColorStop(0, '#6a80ff00')
    grad.addColorStop(0.8, '#5393ff00')
    grad.addColorStop(0.96, '#718cff4a')
    grad.addColorStop(0.994, '#8adfff82')
    grad.addColorStop(1, '#6a90ff00')
    ctx.fillStyle = grad
    ctx.globalAlpha = a * (1 - u) ** 2
    ctx.fillRect(-distance, -distance, 2 * distance, 2 * distance)
  }
  for (let j = 0; j < 2; j++) {
    const k = j === 0 ? 1 : -1
    const sprite = glints[j === 0 ? 0 : 2]!
    const q = 0.17 * back * k
    const radius = r * (1 + q) * (0.92 + 0.14 * Math.cos(2.72 * t))
    const x = Math.cos(t * 1.31) * k * radius,
      y = back * k * 0.46 * radius
    const d = radius * (0.48 + flare * 0.3)
    const tone = j === 0 ? '#58d5ff' : '#ff9054'
    aura(ctx, x, y, d * 1.7, tone, a * 0.96)
    ctx.globalAlpha = a
    ctx.drawImage(sprite, x - d, y - d, d * 2, d * 2)
    for (let n = 0; n < 5; n++) {
      ctx.beginPath()
      for (let m = 0; m <= 60; m++) {
        const p = m / 60
        const angle = t * 1.31 - p * 2.16 + n * p * 0.051
        const reach = radius * (1 - p * p * (0.77 - n * 0.07))
        ctx.lineTo(Math.cos(angle) * k * reach, Math.sin(angle) * 0.46 * k * reach)
      }
      const g = ctx.createLinearGradient(x, y, -x, -y)
      g.addColorStop(0, '#fff')
      g.addColorStop(0.3, tone + 'ad')
      g.addColorStop(0.61, tone + '00')
      ctx.strokeStyle = g
      ctx.lineWidth = n === 0 ? 2.8 : 0.91
      ctx.globalAlpha = a * 0.75
      ctx.stroke()
    }
  }
  // A rotating bipolar outflow and two expanding shock fronts.
  for (const p of travelers) {
    const u = (p.phase + t * p.speed * 0.7) % 1
    const side = p.x > 0 ? 1 : -1
    const x = p.x * r * (0.16 + u) + Math.sin(u * 6 - t * 1.31) * r * 0.13 * u
    const y = side * (0.24 + 1.54 * u) * r
    ctx.globalAlpha = a * (1 - u) * p.length * 0.63
    ctx.fillStyle = tones[p.color]!
    ctx.fillRect(x, y, p.size, p.size)
  }
}

export function illuminate(
  ctx: Brush,
  e: Encounter,
  w: number,
  h: number,
  origin: Point,
  glints: Sprite[],
) {
  ctx.save()
  switch (e.key) {
    case 'gravity':
      if (e.well) drawWell(ctx, e.well, e.time, e.light, glints[0]!)
      break
    case 'meteor':
      jump(ctx, e, w, h, glints)
      break
    case 'origin':
      binary(ctx, e, w, h, origin, glints)
      break
    case 'voyager':
      swim(ctx, e, w, h, glints)
      break
  }
  ctx.restore()
}
