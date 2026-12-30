import { Lightshow } from './lightshow'
import { cacheSprite, glow, type Sprite, type Brush } from './brush'
import { getCitizens } from '@hamomo/shared'
import community from '../../design/community.webp'
import portraits from '../../design/citizens.webp'
import { portraitIndex } from '../../design/Hero'
import { clamp, type Chart } from './camera'
import { Currents } from './currents'
import { tau, type Disc } from './orbit'
import { illuminate, type Encounter } from './phenomena'

const people = getCitizens()
function circle(ctx: Brush, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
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
export class Effects {
  private ctx: CanvasRenderingContext2D
  private tiles: Sprite[] = []
  private sheets = [new Image(), new Image()]
  private shine = glow('#9fceff')
  private focus = glow('#ffdbac')
  private ray = glow('#bea2ff')
  private glints = [this.shine, this.ray, this.focus]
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
    accelerated: boolean,
  ) {
    this.show = new Lightshow(canvas)
    this.ctx = canvas.getContext('2d', { willReadFrequently: !accelerated })!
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
  resize(width: number, height: number, accelerated: boolean) {
    this.stride = Math.ceil(width / 72) + 5
    this.heads = new Int32Array(this.stride * (Math.ceil(height / 72) + 5))
    this.w = width
    this.h = height
    this.scale = Math.min(
      window.devicePixelRatio || 1,
      accelerated ? 1.8 : 1.41,
      Math.sqrt((accelerated ? 1600000 : 965000) / (width * height)),
    )
    this.canvas.width = Math.round(width * this.scale)
    this.canvas.height = Math.round(height * this.scale)
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
  }
  clear() {
    if (this.dirty) this.ctx.clearRect(0, 0, this.w, this.h)
    this.dirty = false
  }
  private readonly flow = new Currents()
  currents(
    pose: Disc,
    map: Chart,
    zoom: number,
    clock: number,
    alpha: number,
    direct?: CanvasRenderingContext2D,
  ) {
    if (!direct) this.dirty = true
    this.flow.draw(direct ?? this.ctx, pose, map, this.w, this.h, zoom, clock, alpha)
  }
  glint(
    x: number,
    y: number,
    light: number,
    dx: number,
    dy: number,
    direct?: CanvasRenderingContext2D,
  ) {
    const ctx = direct ?? this.ctx
    if (!direct) this.dirty = true
    ctx.save()
    const r = 12 + light * 15
    ctx.globalAlpha = light
    ctx.globalCompositeOperation = 'lighter'
    ctx.drawImage(this.shine, x - r, y - r, 2 * r, 2 * r)
    ctx.fillStyle = '#daefff'
    ctx.globalAlpha = light * 0.75
    ctx.fillRect(x - r * 0.38, y - 0.45, r * 0.76, 0.9)
    ctx.fillRect(x - 0.45, y - r * 0.54, 0.9, r * 1.08)
    if (dx * dx + dy * dy > 8) {
      const g = ctx.createLinearGradient(x, y, x - dx, y - dy)
      g.addColorStop(0, '#b3eaff')
      g.addColorStop(1, '#8e9bff00')
      ctx.strokeStyle = g
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - dx, y - dy)
      ctx.stroke()
    }
    ctx.restore()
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
  private beam(
    x: number,
    y: number,
    a: number,
    b: number,
    age: number,
    index: number,
    still: boolean,
    visibility: number,
  ) {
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
    ctx.globalAlpha = visibility * 0.12
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.lineWidth = 2.8
    ctx.globalAlpha = visibility * 0.24
    ctx.stroke()
    ctx.lineWidth = 1.25
    ctx.globalAlpha = visibility * 0.94
    ctx.stroke()
    const phase = reveal < 1 ? reveal : (age * 0.55 + index * 0.39) % 1
    const length = Math.max(35, Math.sqrt(dx * dx + dy * dy))
    for (let j = 0; j < 8; j++) {
      const u = phase - (2.6 * j) / length
      if (u < 0) break
      const d = j === 0 ? 28 : 10
      ctx.globalAlpha = visibility * (1 - j * 0.123)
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
      const px = live[i]!,
        py = live[i + 1]!
      // When an endpoint passes behind the viewport, fade the beam
      // before its next appearance in a different neighbourhood.
      const edge = Math.min(x, y, this.w - x, this.h - y, px, py, this.w - px, this.h - py)
      if (edge > -28) this.beam(x, y, px, py, age, j, still, clamp((edge + 28) / 38, 0, 1))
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
  readonly show: Lightshow
  secret(
    scene: Encounter,
    live: Float32Array,
    selected: number,
    paused: boolean,
    direct?: CanvasRenderingContext2D,
  ) {
    if (!paused && this.show.rendering) return
    if (!direct) this.dirty = true
    const origin =
      selected >= 0
        ? { x: live[selected * 2]!, y: live[selected * 2 + 1]! }
        : { x: this.w * 0.5, y: this.h * 0.5 }
    illuminate(direct ?? this.ctx, scene, this.w, this.h, origin, this.glints)
  }
  dispose() {
    this.show.reset()
    for (const image of this.sheets) image.onload = null
  }
}
