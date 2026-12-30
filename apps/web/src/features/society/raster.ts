// Additive, subpixel particle sprites. A small cache of fractional offsets keeps
// the glow stable as stars move between pixels and avoids 10k individual paths.
type Kernel = { half: number; energy: Float32Array; offsets: Int32Array }
function kernels(scale: number, level: number, stride: number) {
  const half = Math.ceil([1.25, 2.25, 5.5, 10][level]! * scale)
  const sigma = [0.45, 0.72, 1.04, 1.25][level]! * scale
  return Array.from({ length: 16 }, (_, fraction): Kernel => {
    const dx = (fraction % 4) / 4,
      dy = Math.floor(fraction / 4) / 4
    const energy: number[] = [],
      offsets: number[] = []
    for (let y = -half; y <= half; y++)
      for (let x = -half; x <= half; x++) {
        const d = ((x - dx) ** 2 + (y - dy) ** 2) / (sigma * sigma)
        const bloom = level > 1 ? 0.21 * Math.exp(-d / 14) : 0
        const rays =
          level === 3
            ? 0.37 * Math.exp(-d / 25 - (2.7 * Math.min((x - dx) ** 2, (y - dy) ** 2)) / scale ** 2)
            : 0
        const value = Math.exp(-d * 0.5) + bloom + rays
        // Precompute the scanline offsets and omit subpixel weights below half a byte.
        if (value < 0.0019) continue
        energy.push(value)
        offsets.push((y * stride + x) * 4)
      }
    return { half, energy: Float32Array.from(energy), offsets: Int32Array.from(offsets) }
  })
}

export class Radiance {
  private readonly image: ImageData
  private readonly context: CanvasRenderingContext2D
  private readonly base: Uint8ClampedArray
  private readonly sprites: Kernel[][]
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly width: number,
    readonly height: number,
    scale: number,
  ) {
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    this.context = ctx
    const ink = ctx.createLinearGradient(0, 0, width * 0.87, height)
    ink.addColorStop(0, '#091128')
    ink.addColorStop(0.45, '#020412')
    ink.addColorStop(1, '#100a20')
    ctx.fillStyle = ink
    ctx.fillRect(0, 0, width, height)
    this.image = ctx.getImageData(0, 0, width, height)
    this.base = this.image.data.slice()
    this.sprites = [0, 1, 2, 3].map((kind) => kernels(scale, kind, width))
  }
  clear() {
    this.image.data.set(this.base)
  }
  grain(x: number, y: number, r: number, g: number, b: number) {
    const X = x | 0,
      Y = y | 0
    const offset = (Y * this.width + X) * 4
    const dx = x - X,
      dy = y - Y
    const data = this.image.data
    this.scatter(data, offset, (1 - dx) * (1 - dy), r, g, b)
    this.scatter(data, offset + 4, dx * (1 - dy), r, g, b)
    this.scatter(data, offset + 4 * this.width, (1 - dx) * dy, r, g, b)
    this.scatter(data, offset + 4 * this.width + 4, dx * dy, r, g, b)
  }
  private scatter(data: Uint8ClampedArray, offset: number, f: number, r: number, g: number, b: number) {
    data[offset] = data[offset]! + r * f
    data[offset + 1] = data[offset + 1]! + g * f
    data[offset + 2] = data[offset + 2]! + b * f
  }
  star(x: number, y: number, r: number, g: number, b: number, level: number) {
    const cx = (x * 4 + 0.5) | 0,
      cy = (y * 4 + 0.5) | 0
    const k = this.sprites[level]![(cx & 3) + ((cy & 3) << 2)]!
    const a = k.half,
      sx = cx >> 2,
      sy = cy >> 2
    if (sx < a || sy < a || sx + a >= this.width || sy + a >= this.height) return
    const data = this.image.data
    const base = (sy * this.width + sx) * 4
    for (let i = 0; i < k.offsets.length; i++) {
      const offset = base + k.offsets[i]!
      const light = k.energy[i]!
      data[offset] = data[offset]! + r * light
      data[offset + 1] = data[offset + 1]! + g * light
      data[offset + 2] = data[offset + 2]! + b * light
    }
  }
  volume(source: HTMLCanvasElement, x: number, y: number, width: number, height: number) {
    this.context.globalCompositeOperation = 'lighter'
    this.context.drawImage(source, x, y, width, height)
    this.context.globalCompositeOperation = 'source-over'
  }
  surface(w: number, h: number) {
    this.context.setTransform(this.width / w, 0, 0, this.height / h, 0, 0)
    return this.context
  }
  flush() {
    this.context.resetTransform()
    this.context.putImageData(this.image, 0, 0)
  }
}
