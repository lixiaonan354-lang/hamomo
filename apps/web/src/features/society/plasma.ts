import { Cirrus } from './cirrus'
import { seeded } from '@hamomo/shared/random'
import { clamp, wrap, type Chart } from './camera'
import { armAngle, projectPoint, tau, twist, type Disc } from './orbit'

// Every sample has a position, height above the galactic plane, orbital
// shear, emission spectrum and mass. No colour buffer survives a new pose.
const population = 147456
const stride = 6
const emission = { cloud: 0, hydrogen: 1, dust: 2, bulge: 3 } as const
let model: Float32Array | undefined
function particles() {
  if (model) return model
  const data = new Float32Array(population * stride)
  const rand = seeded(283741)
  const gauss = () => rand() + rand() + rand() - 1.5
  // A coarse hierarchy of star forming regions produces clumpy ridges.
  // Each lane has bays and fractures instead of a uniformly bright swirl.
  const nurseries = Array.from({ length: 840 }, (_, i) => {
    const r = 0.09 + 0.86 * rand()
    const a = armAngle(r, i % 6 < 4 ? i % 2 : (i % 2) + 2) + gauss() * 0.3 - 0.05
    const spread = (0.008 + rand() ** 2 * 0.05) * (0.55 + r)
    return { r, a, z: gauss() * 0.045, spread }
  })
  for (let i = 0; i < population; i++) {
    const p = i * stride
    const arm = i % 8 < 6 ? i % 2 : (i % 2) + 2
    let r = 0.025 + 0.991 * rand() ** 0.82
    const zone = rand()
    let a = armAngle(r, arm)
    const wobble = 0.055 * Math.sin(31 * r + arm * 4) + 0.035 * Math.cos(72 * r + arm)
    let z = gauss() * (0.032 + 0.038 * r)
    let color: number = emission.cloud
    let mass = 0.57 + rand() ** 3 * 1.95
    if (zone < 0.14) {
      // Old, warm stars in the bar and the thicker central bulge.
      r = 0.003 + 0.45 * rand() ** 1.13
      a = rand() * tau
      z = gauss() * (0.011 + r * 0.16)
      color = emission.bulge
      mass *= 1.15 * clamp((0.46 - r) * 3, 0, 1)
    } else if (zone < 0.32) {
      r = 0.03 + rand() * 0.98
      a = rand() * tau
      z = gauss() * 0.139
      mass *= 0.32
      if (r < 0.35) color = emission.bulge
    } else if (zone < 0.54) {
      const knot = nurseries[(rand() * nurseries.length) | 0]!
      const segment = gauss() * knot.spread
      r = knot.r + segment
      a = knot.a + (armAngle(r, 0) - armAngle(knot.r, 0)) + (knot.spread * gauss()) / (r + 0.046)
      z = knot.z + gauss() * knot.spread * 0.9
      if (i % 5 === 0) color = emission.hydrogen
      mass *= 1.26
    } else if (zone < 0.714) {
      // Sparse, thin sheets on the leading edge absorb light from behind.
      a += 0.206 + wobble + gauss() * 0.127
      z = 0.005 + 0.032 * gauss()
      color = emission.dust
      mass *= 1.86
    } else {
      a += wobble + gauss() * (0.19 + 0.24 * r)
      if (i % 9 === 0) a -= 0.33
      if (r < 0.29 && rand() < 0.65) color = emission.bulge
    }
    const fade = clamp((1.015 - r) * 3.3, 0, 1)
    const bar = zone < 0.14 ? 0.81 : 1
    data[p] = r * Math.cos(a)
    data[p + 1] = r * Math.sin(a) * bar
    data[p + 2] = z + 0.018 * Math.sin(a * 2.0 + 6 * r) * r
    data[p + 3] = twist(r)
    data[p + 4] = color
    data[p + 5] =
      mass * fade * (0.92 + 0.23 * Math.sin(a * 3 - 21 * r) + 0.16 * Math.sin(a * 7 + r * 31))
  }
  return (model = data)
}

function splat(
  field: Float32Array,
  stride: number,
  x: number,
  y: number,
  channel: number,
  mass: number,
) {
  const ix = x | 0,
    iy = y | 0,
    fracX = x - ix,
    fracY = y - iy
  const a = (1 - fracY) * mass,
    b = fracY * mass
  const offset = (ix << 2) + iy * stride + channel
  field[offset] = field[offset]! + a * (1 - fracX)
  field[offset + 4] = field[offset + 4]! + a * fracX
  field[offset + stride] = field[offset + stride]! + b * (1 - fracX)
  field[offset + stride + 4] = field[offset + stride + 4]! + b * fracX
}

const tone = new Uint8ClampedArray(4096)
for (let i = 0; i < tone.length; i++) tone[i] = 255 * (1 - Math.exp(-i / 337))
function light(x: number) {
  return tone[Math.min(4095, x | 0)]!
}

// A separable five-tap point spread function. Work is proportional to the
// screen, never the distance travelled or number of previous views.
function blur(a: Float32Array, b: Float32Array, step: number) {
  const stop = a.length - step * 2
  for (let p = step * 2; p < stop; p++) {
    b[p] =
      (a[p - step - step]! + 4 * (a[p - step]! + a[p + step]!) + 6 * a[p]! + a[p + step + step]!) *
      0.0625
  }
}

export type Layer = Pick<Chart, 'spanX' | 'spanY' | 'cx' | 'cy' | 'u' | 'v'>
export type Sample = {
  width: number
  height: number
  scaleX: number
  scaleY: number
  pose: Disc
  map: Layer
  zoom: number
  gain: number
  quality: number
}
export class Plasma {
  private field = new Float32Array(0)
  private stage = new Float32Array(0)
  private readonly model = particles()
  private readonly sky = new Cirrus()
  render(
    { width: w, height: h, scaleX: sx, scaleY: sy, pose, map, zoom, gain, quality }: Sample,
    reuse?: Uint8ClampedArray<ArrayBuffer>,
  ) {
    if (this.field.length !== w * h * 4) {
      this.field = new Float32Array(w * h * 4)
      this.stage = new Float32Array(w * h * 4)
    }
    const data = this.field,
      source = this.model,
      tmp = this.stage
    const point = { x: 0, y: 0 }
    const n = Math.round(quality * population)
    const pitch = w * 4
    data.fill(0)
    const expansion = Math.min(1, zoom)
    const density = (pose.radius * pose.radius * pose.tilt * sx * sy * 3.14) / n
    const mass = clamp(density * expansion * expansion, 0.014, 3) * Math.min(3, zoom ** 1.48)
    if (gain > 0.005)
      for (let j = 0, end = n * stride; j < end; j += stride) {
        projectPoint(pose, source[j]!, source[j + 1]!, source[j + 2]!, source[j + 3]!, point)
        const x = w * 0.5 + wrap(map.cx + point.x * zoom, map.spanX) * sx
        const y = h * 0.5 + wrap(map.cy + point.y * zoom, map.spanY) * sy
        if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) continue
        const c = source[j + 4]!
        const intensity = source[j + 5]! * mass
        splat(data, pitch, x, y, c, intensity)
      }
    if (gain > 0.005) {
      blur(data, tmp, 4)
      blur(tmp, data, pitch)
    }
    const pixels = reuse?.length === data.length ? reuse : new Uint8ClampedArray(data.length)
    const mix = 0.5 + 0.5 * Math.sin(map.u * 1.8 - map.v * 2)
    const red = 31 + mix * 23,
      green = 91 - mix * 29
    const bright = gain * 0.62 * (1 + 0.05 * Math.sin(pose.orbit * 13))
    const c = Math.cos(pose.orientation),
      s = Math.sin(pose.orientation)
    const inverse = 1 / Math.max(1, pose.radius * zoom)
    const squash = 1 / (0.38 + 0.62 * pose.tilt)
    const depth = 1.82 - clamp(gain, 0, 1) * 0.87
    this.sky.fill(w, h, map.u, map.v, pose.orbit)
    let j = 0
    for (let y = 0; y < h; y++) {
      const fadeY = Math.min(1, (Math.min(y, h - 1 - y) * 18) / h)
      const dy = wrap((y - h * 0.5) / sy - map.cy, map.spanY) * inverse
      for (let x = 0; x < w; x++) {
        const dx = wrap((x - w * 0.5) / sx - map.cx, map.spanX) * inverse
        const across = dx * c + dy * s,
          along = (dy * c - dx * s) * squash
        const d = across * across + along * along
        const falloff = 1 / (1 + 97 * d)
        const broad = gain * (112 * falloff + 258 / (1 + 825 * d) + 295 / (1 + 4900 * d))
        const behind = 1 / (1 + data[j + 2]! * 0.97)
        const back = bright * behind
        const cold = data[j]! * back,
          pink = data[j + 1]! * back,
          core = data[j + 3]! * back
        const heat = broad * (0.56 + 0.44 * behind)
        const cirrus = this.sky.at(x, y) * depth
        const tint = this.sky.at(x, y, true) * depth
        // Feather outside the crop. Fast swipes may briefly expose overscan.
        const edge = Math.min(fadeY, (Math.min(x, w - 1 - x) * 18) / w)
        const fade = edge * edge * (3 - 2 * edge)
        pixels[j] = light(cold * red + pink * 216 + core * 112 + heat + cirrus * 8 + tint * 18) * fade
        pixels[j + 1] =
          light(cold * green + pink * 46 + core * 87 + heat * 0.76 + cirrus * 22 - tint * 14) * fade
        pixels[j + 2] = light(cold * 178 + pink * 124 + core * 62 + heat * 0.56 + cirrus * 39) * fade
        pixels[j + 3] = 255
        j += 4
      }
    }
    return pixels
  }
}
