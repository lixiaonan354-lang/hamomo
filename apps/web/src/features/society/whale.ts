import type { Brush, Sprite } from './brush'
import { seeded } from '@hamomo/shared/random'
import { clamp, type Point } from './camera'
import { Radiation } from './radiation'
import { tau } from './orbit'
import type { Encounter } from './phenomena'

// Cross-sections, from the broad rostrum to the caudal peduncle. Units
// are fractions of body length, y points down, z towards the observer.
const body = [
  [0, 0.004, 0.001, 0.008],
  [0.012, 0.005, 0.024, 0.035],
  [0.052, 0.002, 0.041, 0.052],
  [0.135, 0.004, 0.063, 0.072],
  [0.23, 0.01, 0.089, 0.083],
  [0.32, 0.003, 0.108, 0.092],
  [0.42, -0.001, 0.104, 0.088],
  [0.51, -0.003, 0.09, 0.077],
  [0.62, -0.002, 0.064, 0.059],
  [0.73, 0.003, 0.041, 0.037],
  [0.83, 0, 0.024, 0.021],
  [0.91, 0, 0.018, 0.012],
  [0.942, 0, 0.009, 0.006],
] as const
type Node = { x: number; y: number; z: number }
function skin(u: number, a: number): Node {
  const j = body.findIndex((p) => p[0] >= u)
  const lo = body[Math.max(0, j - 1)]!,
    hi = body[j < 0 ? body.length - 1 : j]!
  const f = (u - lo[0]) / Math.max(0.001, hi[0] - lo[0])
  const left = body[Math.max(0, j - 2)]!,
    right = body[Math.min(j + 1, body.length - 1)]!
  const spline = (axis: 1 | 2 | 3) => {
    const m = ((hi[axis] - left[axis]) * (hi[0] - lo[0])) / Math.max(0.001, hi[0] - left[0])
    const n = ((right[axis] - lo[axis]) * (hi[0] - lo[0])) / Math.max(0.001, right[0] - lo[0])
    return (
      lo[axis] +
      f * (m + f * (3 * (hi[axis] - lo[axis]) - 2 * m - n + f * (2 * (lo[axis] - hi[axis]) + m + n)))
    )
  }
  const cy = spline(1),
    ry = spline(2),
    rz = spline(3)
  return { x: u, y: cy + ry * Math.sin(a), z: rz * Math.cos(a) }
}
function fin(part: 'fluke' | 'flipper' | 'dorsal', u: number, v: number, k: number): Node {
  if (part === 'flipper') {
    const edge = Math.sin(Math.PI * u) ** 0.73 * (0.054 - 0.02 * u)
    const dent = Math.sin(u * 46) * 0.0027 * (1 - v)
    return {
      x: 0.324 + 0.296 * u - 0.067 * Math.sin(Math.PI * u) + edge * v + dent,
      y: 0.034 + u * 0.184 + 0.053 * Math.sin(Math.PI * u) - edge * v * 0.92,
      z: k * (0.072 + 0.135 * u),
    }
  }
  if (part === 'dorsal')
    return {
      x: 0.567 + 0.136 * u + 0.034 * Math.sin(u * Math.PI) * v,
      y: -0.063 + 0.018 * u - 0.037 * Math.sin(u * Math.PI) ** 1.5 * v,
      z: 0,
    }
  const x = 0.867 + 0.177 * u - 0.058 * Math.sin(u * Math.PI)
  const span = (0.092 + 0.045 * Math.sin(u * 3.1)) * (1 - u ** 1.72)
  return { x: x + span * v, y: -0.009 - 0.023 * u * u + 0.004 * v - 0.063 * k * u, z: k * 0.196 * u }
}
const rand = seeded(741085)
type Scale = Node & { size: number; tone: number; light: number; glow: boolean }
function school() {
  const points: Scale[] = []
  function add(p: Node, r: number, light: number, tone: number) {
    points.push({ ...p, size: r, light, tone, glow: rand() > 0.913 })
  }
  for (let i = 0; i < 2860; i++) {
    const u = 0.935 * rand() ** 1.23
    const a = rand() * tau
    const shade = Math.sin(a)
    const rim = Math.abs(shade) ** 3
    const radius = 0.5 + rand() ** 3 * 1.38
    const light = (0.36 + 0.61 * rim) * (0.39 + rand() * 0.61)
    const p = skin(u, a)
    add(p, radius, light, shade < -0.22 ? 0 : shade > 0.42 ? 2 : 1)
  }
  for (let j = 0; j < 2; j++) {
    const sign = j === 0 ? 1 : -1
    for (let i = 0; i < 271; i++) {
      const u = rand()
      add(
        fin(i % 2 === 0 ? 'flipper' : 'fluke', u, rand(), sign),
        0.59 + rand(),
        0.37 + 0.48 * rand(),
        i % 3,
      )
    }
  }
  for (let i = 0; i < 125; i++) {
    const u = rand()
    add(
      skin(0.009 + u * 0.23, -1.06 + rand() * 0.7),
      0.62 + rand() ** 2 * 1.29,
      0.53 + rand() * 0.43,
      2,
    )
  }
  return points
}
let dots: Scale[] | undefined
let bodyLight: Radiation | undefined
const tint = ['#62e1ff', '#9689ff', '#e7faff']
const mist = Array.from({ length: 294 }, () => ({
  z: rand(),
  phase: rand(),
  speed: 0.23 + rand() * 0.39,
  scatter: rand() - 0.5,
  size: 0.51 + rand() ** 3 * 2,
}))

// Animate in object space. The spine drives the flukes with a travelling
// vertical wave. Both pectorals articulate independently of the torso.
export function swim(ctx: Brush, e: Encounter, w: number, h: number, sparks: Sprite[]) {
  const t = e.time
  const progress = t / 12
  const scale = Math.min(w * 0.772, h * 0.821, 890) * (0.88 + 0.12 * Math.sin(Math.PI * progress))
  const x = w * (0.454 + (e.aim.x - 0.5) * 0.56 + (0.5 - progress) ** 3 * 3.2)
  const y =
    h * (w < 760 ? 0.34 : 0.345) + h * (e.aim.y - 0.5) * 0.46 + Math.cos(t * 0.7) * scale * 0.047
  const phase = t * 1.83
  const roll = -0.21 + 0.17 * Math.sin(t * 0.83)
  const cr = Math.cos(roll),
    sr = Math.sin(roll)
  const yaw = 0.17 * Math.cos(t * 0.63)
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw)
  const ink = e.light
  const out = { x: 0, y: 0 }
  const lift = 0.041 * Math.cos(phase - 4.6)
  const finBeat = 0.41 * Math.sin(phase * 0.68)
  function project(p: Node, point: Point = out) {
    const u = p.x
    const tail = clamp((u - 0.41) * 1.64, 0, 1)
    const arc = Math.sin(phase - 5.5 * u)
    const limb = Math.max(0, Math.abs(p.z) - 0.09)
    const bend = u < 0.76 ? finBeat * limb * Math.sign(p.z) : lift * limb * 4.8
    const v = p.y + arc * tail * tail * 0.129 + bend
    const z = p.z * cr - v * sr
    const depth = (u - 0.45) * sy + z * cy
    const k = scale / (1 - 0.59 * depth)
    point.x = ((u - 0.45) * cy - z * sy) * k
    point.y = (p.z * sr + v * cr) * k
    return k
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(0.15 + 0.18 * Math.cos(t * 0.57))
  const aura = ctx.createRadialGradient(0, 0, scale * 0.045, 0, 0, scale * 0.54)
  aura.addColorStop(0, '#0833789f')
  aura.addColorStop(0.43, '#14135560')
  aura.addColorStop(1, '#28104000')
  ctx.fillStyle = aura
  ctx.globalAlpha = ink
  ctx.fillRect(-scale, -scale, 2 * scale, 2 * scale)
  const skinTint = ctx.createLinearGradient(0, -scale * 0.115, 0, scale * 0.125)
  skinTint.addColorStop(0, '#1966b6')
  skinTint.addColorStop(0.15, '#185cb3')
  skinTint.addColorStop(0.35, '#112c71')
  skinTint.addColorStop(0.61, '#111044')
  skinTint.addColorStop(0.86, '#3156a8')
  skinTint.addColorStop(1, '#284191')
  function trace(p: Node) {
    project(p)
    ctx.lineTo(out.x, out.y)
  }
  function coat(power: number) {
    ctx.closePath()
    ctx.fillStyle = skinTint
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = ink * 0.67 * power
    ctx.fill()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#51cdff'
    ctx.lineWidth = 6
    ctx.globalAlpha = ink * 0.13 * power
    ctx.stroke()
    ctx.lineWidth = 1.03
    ctx.globalAlpha = ink * 0.52 * power
    ctx.stroke()
  }
  function foil(part: Parameters<typeof fin>[0], k: number, strength: number) {
    ctx.beginPath()
    for (let i = 0; i <= 38; i++) trace(fin(part, i / 38, 0, k))
    for (let i = 38; i >= 0; i--) trace(fin(part, i / 38, 1, k))
    coat(strength)
    if (part === 'dorsal') return
    ctx.globalAlpha = ink * 0.21 * strength
    ctx.lineWidth = 0.7
    for (let i = 1; i < 6; i++) {
      ctx.beginPath()
      for (let j = 1; j <= 26; j++) trace(fin(part, j / 26, i / 6, k))
      ctx.stroke()
    }
  }
  // The far flipper is occluded by the belly. The upper and lower
  // silhouettes follow the visible limb of each rotating cross-section.
  foil('flipper', -1, 0.7)
  foil('dorsal', 1, 0.81)
  foil('fluke', -1, 0.84)
  foil('fluke', 1, 1)
  ctx.beginPath()
  for (let j = 0; j <= 100; j++) trace(skin((0.94 * j) / 100, -1.57 - roll))
  for (let j = 100; j >= 0; j--) trace(skin((0.94 * j) / 100, 1.57 - roll))
  coat(1)
  for (let j = 0; j <= 10; j++) {
    // Mouth line and ventral pleats.
    ctx.beginPath()
    for (let i = 0; i <= 34; i++) {
      const u = i / 34
      const a = 0.147 + 0.63 * Math.sin(Math.PI * u) * 0.55 - 0.11 * u + j * 0.115
      trace(skin(0.006 + u * (j === 0 ? 0.234 : 0.397), a - roll))
    }
    ctx.globalAlpha = ink * (j === 0 ? 0.68 : 0.25)
    ctx.lineWidth = j === 0 ? 1.1 : 0.65
    ctx.strokeStyle = j === 0 ? '#d5fbff' : '#64b9ff'
    ctx.stroke()
  }
  const eye = skin(0.258, 0.099 - roll)
  project(eye)
  const radius = clamp(scale * 0.024, 7, 18)
  ctx.globalAlpha = ink
  ctx.drawImage(sparks[2]!, out.x - radius, out.y - radius, 2 * radius, 2 * radius)
  foil('flipper', 1, 1)
  const grains = (dots ??= school())
  const field = (bodyLight ??= new Radiation(600, 300, 1.4, 0.7))
  field.clear()
  for (let i = 0; i < grains.length; i++) {
    const p = grains[i]!
    const k = project(p)
    const size = p.size * clamp(k / 522, 0.85, 1.48)
    const ripple = 0.5 + 0.5 * Math.cos(21 * p.x - 3.6 * t + 19 * p.y)
    const alpha = clamp(p.light * (0.68 + 0.26 * Math.sin(3 * t + i * 2.76)) + 0.46 * ripple ** 6, 0, 1)
    const x = out.x / scale,
      y = out.y / scale
    const hue = p.tone
    const r = hue === 2 ? 0.85 : hue === 1 ? 0.62 : 0.26,
      g = hue === 1 ? 0.58 : 0.91
    const power = alpha * size * 423
    field.point(x, y, r, g, 1, power)
    if (p.glow) field.light(x, y, r, g, 1, power * 0.94, (0.012 + 0.012 * ripple ** 4) * size)
  }
  field.flush(ctx, ink, scale)
  // A few short-lived wakes roll off the illuminated edge of the fins.
  ctx.lineWidth = 0.9
  for (let j = 0; j < 9; j++) {
    const k = j % 2 === 1 ? 1 : -1
    const tail = fin('fluke', 0.64 + j * 0.034, 1, k)
    project(tail)
    const tx = out.x,
      ty = out.y
    const reach = scale * (0.18 + 0.056 * j)
    const flow = ctx.createLinearGradient(tx, ty, tx + reach, ty)
    flow.addColorStop(0, '#b6ecff')
    flow.addColorStop(0.22, '#6788ff83')
    flow.addColorStop(1, '#8880ff00')
    ctx.strokeStyle = flow
    ctx.globalAlpha = ink * 0.65
    ctx.beginPath()
    for (let n = 0; n <= 34; n++) {
      const v = n / 34
      ctx.lineTo(
        tx + reach * v,
        ty + scale * v * (0.13 * Math.sin(t * 1.78 - j * 0.49 - v * 3.9) + (0.018 * j - 0.09)),
      )
    }
    ctx.stroke()
  }
  // Luminous spray from the blowhole, plus the wake left by the flukes.
  for (let i = 0; i < mist.length; i++) {
    const p = mist[i]!
    const v = (t * p.speed + p.phase) % 1
    const r = p.size
    if (i < 106) {
      const start = skin(0.233, -1.57)
      project(start)
      out.x += v * p.scatter * scale * 0.23 + scale * v * v * 0.08
      out.y -= scale * v * (0.46 - v * 0.39) * (0.51 + p.z * 0.87)
    } else {
      project({ x: 0.9, y: 0, z: p.scatter * 0.34 })
      out.x += v * scale * 0.48
      out.y += scale * v * (p.z - 0.5) * 0.38
    }
    ctx.globalAlpha = ink * (1 - v) * 0.89
    ctx.fillStyle = tint[i % 3]!
    ctx.fillRect(out.x, out.y, r, r)
    if (i % 11 === 0) ctx.drawImage(sparks[0]!, out.x - 6, out.y - 6, 12, 12)
  }
  ctx.restore()
}
