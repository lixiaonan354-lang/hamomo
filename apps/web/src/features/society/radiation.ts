import { surface, type Brush, type Sprite } from './brush'
// A small local light field in the object's coordinates. Sum linear RGB
// energy first, then convert to straight-alpha once. Subpixel motion and
// faint glows survive even on a browser without accelerated Canvas.
export class Radiation {
  private canvas: Sprite
  private ctx: Brush
  private image: ImageData
  private energy: Float32Array
  private stride: number
  private sx: number
  private sy: number
  constructor(
    readonly width: number,
    readonly height: number,
    private spanX: number,
    private spanY: number,
  ) {
    this.canvas = surface(width, height)
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!
    this.sx = width / spanX
    this.sy = height / spanY
    this.stride = width * 3
    this.energy = new Float32Array(height * this.stride)
    this.image = this.ctx.createImageData(width, height)
  }
  clear() {
    this.energy.fill(0)
  }
  private add(j: number, k: number, r: number, g: number, b: number) {
    const a = this.energy
    a[j] = a[j]! + k * r
    a[j + 1] = a[j + 1]! + k * g
    a[j + 2] = a[j + 2]! + k * b
  }
  point(x: number, y: number, r: number, g: number, b: number, energy: number) {
    const u = this.width * 0.5 + x * this.sx,
      v = this.height * 0.5 + y * this.sy
    if (u < 0 || u >= this.width - 1 || v < 0 || v >= this.height - 1) return
    const ix = u | 0,
      iy = v | 0
    const j = ix * 3 + iy * this.stride
    const fx = u - ix,
      fy = v - iy
    const a = energy * (1 - fy),
      c = energy * fy
    this.add(j, a * (1 - fx), r, g, b)
    this.add(j + 3, a * fx, r, g, b)
    this.add(j + this.stride, c * (1 - fx), r, g, b)
    this.add(j + this.stride + 3, c * fx, r, g, b)
  }
  light(x: number, y: number, r: number, g: number, b: number, energy: number, size: number) {
    this.point(x, y, r, g, b, energy)
    for (let j = 1; j < 11; j++) {
      const radius = size * j * 0.066
      const u = radius * Math.cos(j * 2.39996),
        v = radius * Math.sin(j * 2.39996)
      const magnitude = energy * (0.45 - 0.036 * j)
      this.point(x + u, y + v, r, g, b, magnitude)
      this.point(x - u, y - v, r, g, b, magnitude)
    }
  }
  private bloom?: Brush
  flush(ctx: Brush, alpha: number, scale = 1, bloom = false) {
    const light = this.energy
    const out = this.image.data
    for (let j = 0, k = 0; j < light.length; j += 3, k += 4) {
      const r = light[j]!,
        g = light[j + 1]!,
        b = light[j + 2]!
      const peak = Math.max(r, g, b)
      if (peak < 0.6) {
        out[k + 3] = 0
        continue
      }
      const norm = 255 / Math.min(255, peak)
      out[k] = r * norm
      out[k + 1] = g * norm
      out[k + 2] = b * norm
      out[k + 3] = peak
    }
    this.ctx.putImageData(this.image, 0, 0)
    const w = this.spanX * scale,
      h = this.spanY * scale
    ctx.globalAlpha = alpha
    ctx.drawImage(this.canvas, -w * 0.5, -h * 0.5, w, h)
    if (bloom) {
      if (!this.bloom) {
        const spread = surface(Math.ceil(this.width / 6), Math.ceil(this.height / 6))
        this.bloom = spread.getContext('2d', { willReadFrequently: true })!
        this.bloom.imageSmoothingQuality = 'medium'
        this.bloom.globalCompositeOperation = 'copy'
      }
      const dst = this.bloom.canvas
      this.bloom.drawImage(this.canvas, 0, 0, dst.width, dst.height)
      ctx.globalAlpha = alpha * 0.82
      ctx.drawImage(dst, -w * 0.5, -h * 0.5, w, h)
    }
  }
}
