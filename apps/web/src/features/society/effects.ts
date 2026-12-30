import { getCitizens, seeded } from '@hamomo/shared'
import community from '../../design/community.webp'
import portraits from '../../design/citizens.webp'
import { portraitIndex } from '../../design/Hero'
import { clamp } from './camera'

const tau = 2 * Math.PI
export const secrets = ['meteor', 'origin', 'voyager'] as const
export type Secret = (typeof secrets)[number]
type Brush = CanvasRenderingContext2D
const people = getCitizens()
function circle(ctx: Brush, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
}

function cacheSprite(size: number, paint: (ctx: Brush) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const brush = canvas.getContext('2d')!
  brush.translate(size * 0.5, size * 0.5)
  paint(brush)
  return canvas
}
function glow(hex: string) {
  return cacheSprite(128, (ctx) => {
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(0.036, '#fff')
    grad.addColorStop(0.13, hex + 'd9')
    grad.addColorStop(0.29, hex + '68')
    grad.addColorStop(0.53, hex + '24')
    grad.addColorStop(1, hex + '00')
    ctx.fillStyle = grad
    ctx.fillRect(-64, -64, 128, 128)
  })
}
function avatars(img: HTMLImageElement, columns: number) {
  const s = img.naturalWidth / columns
  return Array.from({ length: columns * columns }, (_, i) =>
    cacheSprite(152, (ctx) => {
      circle(ctx, 0, 0, 64)
      ctx.fillStyle = '#f6f5ff'
      ctx.shadowBlur = 10
      ctx.shadowColor = '#a5caff'
      ctx.fill()
      ctx.shadowBlur = 0
      circle(ctx, 0, 0, 59)
      ctx.clip()
      ctx.drawImage(img, (i % columns) * s, Math.floor(i / columns) * s, s, s, -60, -60, 120, 120)
    }),
  )
}
function planet() {
  return cacheSprite(360, (ctx) => {
    ctx.rotate(-0.35)
    const disk = ctx.createRadialGradient(-32, -45, 6, 6, 6, 86)
    disk.addColorStop(0, '#fff9ee')
    disk.addColorStop(0.5, '#ffc492')
    disk.addColorStop(0.76, '#d88882')
    disk.addColorStop(0.96, '#764b85')
    disk.addColorStop(1, '#423674')
    function rings(rear: boolean) {
      for (let i = 0; i < 28; i++) {
        ctx.lineWidth = i % 4 === 0 ? 2.5 : 1.4
        ctx.beginPath()
        ctx.ellipse(0, 0, 103 + i * 2.38, 26 + i * 0.55, 0, rear ? Math.PI : 0, rear ? tau : Math.PI)
        ctx.strokeStyle =
          i === 15 || i === 16
            ? '#2a133944'
            : i % 7 === 0
              ? '#fff4dcdf'
              : i % 2
                ? '#ffbea984'
                : '#d8d3ff99'
        ctx.stroke()
      }
    }
    rings(true)
    ctx.save()
    circle(ctx, 0, 0, 79)
    ctx.fillStyle = disk
    ctx.shadowBlur = 20
    ctx.shadowColor = '#fcb7cd86'
    ctx.fill()
    ctx.clip()
    ctx.shadowBlur = 0
    for (let i = -94; i < 84; i += 4) {
      ctx.beginPath()
      ctx.moveTo(-85, i)
      ctx.quadraticCurveTo(0, i + 25, 85, i)
      ctx.strokeStyle = i % 12 === 2 ? '#fff4cf2e' : '#ad5e8324'
      ctx.lineWidth = i % 8 === 2 ? 5 : 2
      ctx.stroke()
    }
    ctx.restore()
    rings(false)
  })
}
function glider() {
  return cacheSprite(192, (ctx) => {
    ctx.rotate(-0.46)
    ctx.fillStyle = '#bfceff'
    ctx.fillRect(-70, -3, 140, 6)
    for (const x of [-78, 24]) {
      ctx.fillStyle = '#433cac'
      ctx.fillRect(x, -18, 54, 36)
      ctx.strokeStyle = '#bcddff'
      ctx.lineWidth = 1.45
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) ctx.strokeRect(x + i * 18, -18 + j * 18, 18, 18)
    }
    ctx.fillStyle = '#f5ac78'
    ctx.fillRect(-16, -26, 32, 52)
    ctx.fillStyle = '#ffdead'
    ctx.fillRect(-12, -26, 15, 52)
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(0, -34, 26, 0, Math.PI)
    ctx.fill()
    ctx.fillRect(-1.5, -45, 3, 26)
    circle(ctx, 0, -48, 5)
    ctx.fill()
    ctx.fillRect(-11, 26, 22, 7)
  })
}
const rand = seeded(92046)
const streams = Array.from({ length: 45 }, () => ({
  x: 0.4 + rand() * 1.28,
  y: -0.15 + rand() * 0.92,
  start: rand() * 3.45,
  speed: 0.7 + rand() * 0.6,
}))

export class Effects {
  private ctx: Brush
  private tiles: HTMLCanvasElement[] = []
  private sheets = [new Image(), new Image()]
  private saturn?: HTMLCanvasElement
  private probe?: HTMLCanvasElement
  private shine = glow('#9fceff')
  private focus = glow('#ffdbac')
  private ray = glow('#bea2ff')
  private w = 0
  private h = 0
  private dirty = false
  private scale = 1
  private near = new Uint16Array(10000)
  private nearby = 0
  private diameter = new Float32Array(people.length)
  private heads = new Int32Array(1)
  private stride = 1
  private next = new Int32Array(people.length)
  constructor(
    private readonly canvas: HTMLCanvasElement,
    draw: () => void,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.sheets.forEach((image, i) => {
      image.onload = () => {
        const start = i === 0 ? 0 : 9
        avatars(image, i === 0 ? 3 : 6).forEach((tile, slot) => {
          this.tiles[start + slot] = tile
        })
        draw()
      }
      image.src = i === 0 ? portraits : community
    })
  }
  resize(width: number, height: number) {
    this.stride = Math.ceil(width / 72) + 5
    this.heads = new Int32Array(this.stride * (Math.ceil(height / 72) + 5))
    this.w = width
    this.h = height
    this.scale = Math.min(window.devicePixelRatio || 1, 1.65, Math.sqrt(1450000 / (width * height)))
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
  }
  clear() {
    if (this.dirty) this.ctx.clearRect(0, 0, this.w, this.h)
    this.dirty = false
  }
  person(i: number, x: number, y: number, size: number) {
    const tile = this.tiles[portraitIndex(people[i]!)]
    if (!tile || x < -size || y < -size || x > this.w + size || y > this.h + size) return
    this.dirty = true
    this.ctx.drawImage(tile, x - size / 2, y - size / 2, size, size)
  }
  beginCloseup() {
    this.nearby = 0
    this.heads.fill(-1)
  }
  // A projected spatial grid keeps adjacent faces apart without moving any
  // underlying star. Only rebuild when the camera or visibility changes.
  place(i: number, x: number, y: number, size: number, live: Float32Array) {
    const cell = Math.floor(x / 72) + 2 + (Math.floor(y / 72) + 2) * this.stride
    this.near[this.nearby++] = i
    this.diameter[i] = size
    for (let r = -1; r <= 1; r++)
      for (let c = -1; c <= 1; c++) {
        for (let j = this.heads[cell + r * this.stride + c]!; j >= 0; j = this.next[j]!) {
          const dx = x - live[j * 2]!,
            dy = y - live[j * 2 + 1]!
          const gap = Math.sqrt(dx * dx + dy * dy) - 6
          if (gap < size) {
            this.diameter[i] = Math.min(this.diameter[i]!, gap)
            this.diameter[j] = Math.min(this.diameter[j]!, gap)
          }
        }
      }
    this.next[i] = this.heads[cell]!
    this.heads[cell] = i
  }
  closeups(live: Float32Array, zoom: number, time: number) {
    const ctx = this.ctx
    for (let j = 0; j < this.nearby; j++) {
      const i = this.near[j]!
      const size = this.diameter[i]!
      if (size < 3) continue
      const x = live[i * 2]!,
        y = live[i * 2 + 1]!
      if (zoom > 18 && size >= 15) {
        const alpha = clamp((zoom - 18) / 18, 0, 1)
        const tint = ['#a5d4ff', '#d9baff', '#ffcfaf', '#80efe7'][i % 4]!
        const angle = time * 0.45 + i * 2.4
        const r = size * 0.52 + 2
        ctx.globalAlpha = 0.46 * alpha
        ctx.strokeStyle = tint
        ctx.lineWidth = 0.85
        circle(ctx, x, y, r)
        ctx.stroke()
        ctx.globalAlpha = 0.95 * alpha
        ctx.lineWidth = 1.65
        ctx.beginPath()
        ctx.arc(x, y, r, angle, angle + Math.PI * (0.18 + 0.025 * (i % 12)))
        ctx.stroke()
        ctx.globalAlpha = 1
        this.dirty = true
      }
      this.person(i, x, y, size)
    }
    if (zoom > 36) this.captions(zoom, live)
  }
  // Suppress captions wherever a nearby orbit or label would overlap. Work
  // stays bounded even when the camera is centred on a dense cluster.
  private captions(zoom: number, live: Float32Array) {
    const ctx = this.ctx
    const n = this.nearby
    if (n > 220) return
    ctx.save()
    ctx.globalAlpha = clamp((zoom - 36) / 15, 0, 1)
    ctx.textAlign = 'center'
    ctx.font = '500 11px -apple-system,system-ui,sans-serif'
    candidate: for (let j = 0; j < n; j++) {
      const i = this.near[j]!
      const radius = this.diameter[i]! / 2 + 4
      if (radius < 17) continue
      const x = live[i * 2]!,
        y = live[i * 2 + 1]! + radius + 15
      if (x < 38 || x > this.w - 38 || y > this.h - 12) continue
      for (let k = 0; k < n; k++) {
        if (j === k) continue
        const other = this.near[k]! * 2
        const dx = Math.abs(live[other]! - x),
          dy = live[other + 1]! - y
        const r = this.diameter[this.near[k]!]! / 2 + 4
        if ((dx < 36 + r && Math.abs(dy) < r + 12) || (dx < 80 && Math.abs(dy + r + 15) < 23))
          continue candidate
      }
      ctx.beginPath()
      ctx.roundRect(x - 36, y - 9, 72, 18, 9)
      ctx.fillStyle = '#040c22a8'
      ctx.fill()
      ctx.fillStyle = '#e4eaff'
      ctx.fillText(people[i]!.id, x, y + 3.6)
      this.dirty = true
    }
    ctx.restore()
  }
  private beam(x: number, y: number, a: number, b: number, age: number, index: number, still: boolean) {
    const ctx = this.ctx
    const dx = a - x,
      dy = b - y
    const reveal = still ? 1 : 1 - Math.pow(1 - clamp((age - index * 0.042) / 0.68, 0, 1), 3)
    const bend = (index % 2 === 0 ? 1 : -1) * 0.115
    const cx = x + (dx * 0.5 - dy * bend) * reveal
    const cy = y + (dy * 0.5 + dx * bend) * reveal
    const atX = (u: number) => x + dx * u - dy * 2 * bend * u * (1 - u)
    const atY = (u: number) => y + dy * u + dx * 2 * bend * u * (1 - u)
    const tx = atX(reveal),
      ty = atY(reveal)
    ctx.globalCompositeOperation = 'lighter'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(cx, cy, tx, ty)
    const tint = ctx.createLinearGradient(x, y, tx, ty)
    tint.addColorStop(0, '#ffe1b5')
    tint.addColorStop(0.5, index % 2 === 0 ? '#7fbbff' : '#d39fff')
    tint.addColorStop(1, '#c6efff')
    ctx.strokeStyle = tint
    ctx.globalAlpha = 0.12
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.lineWidth = 2.8
    ctx.globalAlpha = 0.24
    ctx.stroke()
    ctx.lineWidth = 1.25
    ctx.globalAlpha = 0.94
    ctx.stroke()
    const phase = reveal < 1 ? reveal : (age * 0.55 + index * 0.39) % 1
    const length = Math.max(35, Math.sqrt(dx * dx + dy * dy))
    for (let j = 0; j < 8; j++) {
      const u = phase - (2.6 * j) / length
      if (u < 0) break
      const d = j === 0 ? 28 : 10
      ctx.globalAlpha = 1 - j * 0.123
      ctx.drawImage(j === 0 ? this.shine : this.ray, atX(u) - d * 0.5, atY(u) - d * 0.5, d, d)
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
  network(
    live: Float32Array,
    star: number,
    peers: readonly number[],
    time: number,
    age: number,
    still: boolean,
  ) {
    const x = live[star * 2]!,
      y = live[star * 2 + 1]!
    const ctx = this.ctx
    this.dirty = true
    for (let j = 0; j < peers.length; j++) {
      const i = peers[j]! * 2
      this.beam(x, y, live[i]!, live[i + 1]!, age, j, still)
    }
    for (let j = peers.length - 1; j >= -1; j--) {
      const primary = j < 0
      const i = primary ? star : peers[j]!
      const px = live[i * 2]!,
        py = live[i * 2 + 1]!
      if (px < -60 || px > this.w + 60 || py < -60 || py > this.h + 60) continue
      const radius = primary ? 24 : 15
      const white = primary ? '#ffe6bb' : '#bfe7ff'
      const pulse = still ? 0.5 : (time * 0.56 + j * 0.18 + 1) % 1
      ctx.lineWidth = 1.1
      ctx.strokeStyle = white
      ctx.globalAlpha = (1 - pulse) * 0.8
      circle(ctx, px, py, radius + 18 * pulse)
      ctx.stroke()
      ctx.globalAlpha = 0.94
      circle(ctx, px, py, radius)
      ctx.stroke()
      ctx.globalAlpha = 1
      const sprite = primary ? this.focus : this.shine
      ctx.drawImage(sprite, px - 2 * radius, py - 2 * radius, 4 * radius, 4 * radius)
      this.person(i, px, py, primary ? 48 : 29)
    }
  }
  secret(egg: Secret, t: number) {
    this.dirty = true
    const ctx = this.ctx
    ctx.save()
    if (egg === 'meteor') {
      ctx.globalCompositeOperation = 'lighter'
      for (const streak of streams) {
        const a = (t - streak.start) * streak.speed
        if (a < 0 || a > 1.55) continue
        const px = (streak.x - a * 0.86) * this.w
        const py = (streak.y + a * 0.53) * this.h
        const tx = px + this.w * 0.155,
          ty = py - this.h * 0.096
        const g = ctx.createLinearGradient(px, py, tx, ty)
        g.addColorStop(0, '#effaff')
        g.addColorStop(0.29, '#8fcfff90')
        g.addColorStop(1, '#a599ff00')
        ctx.globalAlpha = Math.sin((a * Math.PI) / 1.55)
        ctx.strokeStyle = g
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(tx, ty)
        ctx.stroke()
        ctx.drawImage(this.shine, px - 19, py - 19, 38, 38)
      }
    } else {
      const d = egg === 'origin' ? clamp(this.w * 0.31, 112, 246) : 65
      const u = t / 7
      const x = egg === 'origin' ? this.w * (0.16 + 0.14 * u) : this.w * (1.11 - 1.31 * u)
      const y =
        egg === 'origin'
          ? this.h * 0.25 + Math.sin(t) * 9
          : this.h * (0.17 + 0.23 * u) + Math.sin(5 * u) * 29
      ctx.globalAlpha = clamp(Math.min(t, 7 - t) * 1.65, 0, 1)
      const object = egg === 'origin' ? (this.saturn ??= planet()) : (this.probe ??= glider())
      ctx.drawImage(object, x - d * 0.5, y - d * 0.5, d, d)
      ctx.drawImage(this.shine, x + d * 0.16 - 13, y - d * 0.25 - 13, 26, 26)
    }
    ctx.restore()
  }
  dispose() {
    for (const image of this.sheets) image.onload = null
  }
}
