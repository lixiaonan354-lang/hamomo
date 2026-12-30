// Keep a fixed spectrum under a transparent particle field. Each subpixel stamp
// changes only the opacity channel, so thousands of dots need one canvas upload.
type Stamp = { width: number; weights: Float32Array }
function build(scale: number, radius: number, flare: boolean) {
  const sigma = Math.max(0.37, scale * radius)
  const half = Math.ceil(sigma * (flare ? 3.75 : 2.2))
  const width = half * 2 + 1
  return Array.from({ length: 16 }, (_, p): Stamp => {
    const dx = (p & 3) * 0.25,
      dy = (p >> 2) * 0.25
    const weights = new Float32Array(width * width)
    let cursor = 0
    for (let y = -half; y <= half; y++)
      for (let x = -half; x <= half; x++) {
        const u = x - dx,
          v = y - dy
        const d = (u * u + v * v) / (sigma * sigma)
        const soft = flare ? 0.23 * Math.exp(-d * 0.2) : 0
        const ray = flare ? 0.56 * Math.exp(-d * 0.11 - Math.min(u * u, v * v) * 2) : 0
        weights[cursor++] = Math.min(1, Math.exp(-d * (flare ? 1.8 : 0.78)) + soft + ray)
      }
    return { width, weights }
  })
}

export class Ink {
  private readonly image: ImageData
  private readonly base: Uint8ClampedArray
  private readonly ctx: CanvasRenderingContext2D
  private readonly atlas: Stamp[][]
  private readonly fade: Float32Array
  private readonly w: number
  private readonly h: number
  constructor(
    canvas: HTMLCanvasElement,
    readonly scale: number,
  ) {
    const w = (this.w = canvas.width),
      h = (this.h = canvas.height)
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!
    this.image = this.ctx.createImageData(w, h)
    this.base = new Uint8ClampedArray(w * h * 4)
    const spectrum = [
      [108, 153, 255],
      [171, 173, 255],
      [194, 215, 255],
      [255, 231, 249],
      [151, 211, 255],
      [237, 179, 255],
    ]
    this.fade = new Float32Array(w)
    const feather = canvas.clientWidth < 370 ? 0.38 : 0.23
    for (let x = 0; x < w; x++) {
      const t = x / w,
        pos = t * (spectrum.length - 1)
      const low = Math.floor(pos),
        a = spectrum[low]!,
        b = spectrum[low + 1]!
      const f = pos - low
      const opacity = Math.min(1, t / feather, (1 - t) / 0.025)
      this.fade[x] = opacity * opacity * (3 - 2 * opacity)
      for (let c = 0; c < 3; c++) this.base[x * 4 + c] = a[c]! + (b[c]! - a[c]!) * f
    }
    const row = this.base.subarray(0, 4 * w)
    for (let y = 1; y < h; y++) this.base.set(row, y * 4 * w)
    this.atlas = [0.43, 0.57, 0.69, 0.85, 1.03, 1.19, 1.5, 2, 2.23].map((r, i) =>
      build(scale, r, i === 8),
    )
  }
  clear() {
    this.image.data.set(this.base)
  }
  dot(x: number, y: number, level: number, intensity: number) {
    const cx = (x * this.scale * 4 + 0.5) | 0
    const cy = (y * this.scale * 4 + 0.5) | 0
    const stamp = this.atlas[level]![(cx & 3) + ((cy & 3) << 2)]!
    const w = stamp.width
    const x0 = (cx >> 2) - (w >> 1),
      y0 = (cy >> 2) - (w >> 1)
    if (x0 < 0 || x0 + w > this.w || y0 < 0 || y0 + w > this.h) return
    const opacity = intensity * this.fade[cx >> 2]!
    const data = this.image.data
    let i = 0
    for (let row = 0; row < w; row++) {
      let offset = 4 * ((row + y0) * this.w + x0) + 3
      for (let col = 0; col < w; col++) {
        const alpha = data[offset]!
        data[offset] = alpha + (255 - alpha) * opacity * stamp.weights[i++]!
        offset += 4
      }
    }
  }
  flush() {
    this.ctx.putImageData(this.image, 0, 0)
  }
}
