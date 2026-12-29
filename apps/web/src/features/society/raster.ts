// Additive, subpixel particle sprites. A small cache of fractional offsets keeps
// the glow stable as stars move between pixels and avoids 10k individual paths.
type Kernel = { half: number; energy: Float32Array }
function kernels(scale: number, level: number) {
  const half = Math.ceil([1.25, 2.25, 5.5, 10][level]! * scale)
  const sigma = [0.45, 0.72, 1.04, 1.25][level]! * scale
  return Array.from({ length: 16 }, (_, fraction): Kernel => {
    const dx = (fraction % 4) / 4,
      dy = Math.floor(fraction / 4) / 4
    const energy = new Float32Array((half * 2 + 1) ** 2)
    let index = 0
    for (let y = -half; y <= half; y++)
      for (let x = -half; x <= half; x++) {
        const d = ((x - dx) ** 2 + (y - dy) ** 2) / (sigma * sigma)
        const bloom = level > 1 ? 0.21 * Math.exp(-d / 14) : 0
        const rays =
          level === 3
            ? 0.3 * (Math.abs(y - dy) < 0.5 || Math.abs(x - dx) < 0.5 ? Math.exp(-d / 25) : 0)
            : 0
        energy[index++] = Math.exp(-d * 0.5) + bloom + rays
      }
    return { half, energy }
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
    const ctx = canvas.getContext('2d', { alpha: false })!
    this.context = ctx
    ctx.fillStyle = '#100f24'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.translate(width * 0.5, height * 0.5)
    ctx.rotate(-0.175)
    ctx.scale(width * 0.54, height * 0.56)
    const haze = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    haze.addColorStop(0, '#422a72')
    haze.addColorStop(0.45, '#2c2355')
    haze.addColorStop(1, '#100f2400')
    ctx.fillStyle = haze
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
    this.image = ctx.getImageData(0, 0, width, height)
    this.base = this.image.data.slice()
    this.sprites = [0, 1, 2, 3].map((kind) => kernels(scale, kind))
  }
  clear() {
    this.image.data.set(this.base)
  }
  star(x: number, y: number, r: number, g: number, b: number, level: number) {
    const cx = (x * 4 + 0.5) | 0,
      cy = (y * 4 + 0.5) | 0
    const k = this.sprites[level]![(cx & 3) + ((cy & 3) << 2)]!
    const a = k.half,
      side = 2 * a + 1
    const startX = (cx >> 2) - a,
      startY = (cy >> 2) - a
    if (startX < 0 || startY < 0 || startX + side > this.width || startY + side > this.height) return
    const data = this.image.data
    let i = 0
    for (let j = 0; j < side; j++) {
      let offset = 4 * ((startY + j) * this.width + startX)
      for (let n = 0; n < side; n++) {
        const light = k.energy[i++]!
        data[offset] = data[offset]! + r * light
        data[offset + 1] = data[offset + 1]! + g * light
        data[offset + 2] = data[offset + 2]! + b * light
        offset += 4
      }
    }
  }
  flush() {
    this.context.putImageData(this.image, 0, 0)
  }
}
