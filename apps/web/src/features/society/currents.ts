import { seeded } from '@hamomo/shared/random'
import { clamp, wrap, type Chart } from './camera'
import { armAngle, projectPoint, twist, type Disc } from './orbit'
import { glow } from './brush'

const random = seeded(810665)
const mains = 10
const currents = Array.from({ length: 36 }, (_, i) => ({
  arm: i % 6 < 4 ? i % 2 : 2 + (i % 2),
  phase: i < mains ? (i * 0.38197 + 0.485) % 1 : random(),
  speed: i < mains ? 0.14 + random() * 0.046 : 0.085 + random() * 0.13,
  lateral: (random() + random() - 1) * 0.52 + (i < mains ? 0.255 : 0),
  z: (random() - 0.5) * 0.12,
  length: i < mains ? 0.091 + random() * 0.056 : 0.016 + random() ** 2 * 0.083,
  weight: i < mains ? 0.97 : 0.24 + random() ** 2 * 0.66,
  hue: i % 5 === 1 ? 2 : i % 3 === 2 ? 1 : 0,
}))
const colors = ['#63cfff', '#a282ff', '#ffa779']
const bright = ['#c4faff', '#f2cdff', '#ffe6bc']

// A wave travels through the spiral's actual 3D orbit. Unwrap its tail
// relative to its head so a trail never crosses the screen at a seam.
export class Currents {
  private sparks = colors.map(glow)
  private x = new Float32Array(27)
  private y = new Float32Array(27)
  draw(
    ctx: CanvasRenderingContext2D,
    pose: Disc,
    map: Pick<Chart, 'cx' | 'cy' | 'spanX' | 'spanY'>,
    w: number,
    h: number,
    zoom: number,
    time: number,
    exposure: number,
  ) {
    if (exposure <= 0) return
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const spot = { x: 0, y: 0 }
    const n = w * h < 160000 ? 23 : currents.length
    const scale = clamp(Math.sqrt((pose.radius * zoom) / 540), 0.52, 1.32)
    for (let i = 0; i < n; i++) {
      const lane = currents[i]!
      const major = i < mains
      const phase = (time * lane.speed + lane.phase) % 1
      const strength = Math.sin(phase * Math.PI) * lane.weight * exposure
      if (strength < 0.035) continue
      const front = 0.068 + phase * 0.909
      const steps = major ? 26 : 7
      let offsetX = 0,
        offsetY = 0
      for (let j = 0; j <= steps; j++) {
        const r = Math.max(0.04, front - (j * lane.length) / steps)
        const a = armAngle(r, lane.arm) + lane.lateral
        projectPoint(pose, Math.cos(a) * r, Math.sin(a) * r, lane.z, twist(r), spot)
        const dx = map.cx + spot.x * zoom,
          dy = map.cy + spot.y * zoom
        if (j === 0) {
          offsetX = w * 0.5 + wrap(dx, map.spanX) - dx
          offsetY = h * 0.5 + wrap(dy, map.spanY) - dy
        }
        this.x[j] = dx + offsetX
        this.y[j] = dy + offsetY
      }
      const x = this.x[0]!,
        y = this.y[0]!
      const edge = Math.min(x, w - x, y, h - y)
      if (edge < -170) continue
      const intensity = strength * clamp((170 + edge) / 150, 0, 1)
      const hue = colors[lane.hue]!
      const gradient = ctx.createLinearGradient(x, y, this.x[steps]!, this.y[steps]!)
      gradient.addColorStop(0, '#fff')
      gradient.addColorStop(0.12, bright[lane.hue]!)
      gradient.addColorStop(0.3, hue + 'ec')
      gradient.addColorStop(0.7, hue + '5f')
      gradient.addColorStop(1, hue + '00')
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let j = 1; j <= steps; j++) ctx.lineTo(this.x[j]!, this.y[j]!)
      ctx.strokeStyle = gradient
      if (major) {
        ctx.lineWidth = 12 * scale
        ctx.globalAlpha = intensity * 0.058
        ctx.stroke()
        ctx.lineWidth = 5 * scale
        ctx.globalAlpha = intensity * 0.16
        ctx.stroke()
      }
      ctx.lineWidth = major ? 1.48 * scale : 0.78
      ctx.globalAlpha = intensity
      ctx.stroke()
      const d = (major ? 42 : 15) * (1 + Math.sin(time * 4 + i) * 0.15) * scale
      const spark = this.sparks[lane.hue]!
      ctx.drawImage(spark, x - d / 2, y - d / 2, d, d)
      if (major) {
        // A comet head, tapering beads of light and a faint displaced
        // filament, all advected along the same curved 3D stream.
        for (let j = 1; j <= 7; j++) {
          const radius = (12 - 1.21 * j) * scale
          const sx = this.x[j]!,
            sy = this.y[j]!
          ctx.globalAlpha = intensity * (0.69 - j * 0.08)
          ctx.drawImage(spark, sx - radius, sy - radius, radius * 2, radius * 2)
        }
        ctx.beginPath()
        for (let j = 0; j < steps; j++) {
          const a = j * 0.018 + time * 0.7 + i
          const r = j * 0.52 * scale
          ctx.lineTo(this.x[j]! + Math.sin(a) * r, this.y[j]! + Math.cos(a) * r)
        }
        ctx.lineWidth = 0.9 * scale
        ctx.globalAlpha = intensity * 0.46
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}
