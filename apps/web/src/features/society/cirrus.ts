import { seeded } from '@hamomo/shared/random'

// A continuous interstellar medium seen through the gaps in the disc.
// Sample one quarter resolution in each axis and reconstruct a smooth
// band. Coordinates stay in sky space, including during a sector change.
const random = seeded(2605923)
const noise = Float32Array.from({ length: 256 * 256 }, () => random() * 2 - 1)
function sample(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y)
  const u = x - a,
    v = y - b
  const t = u * u * (3 - 2 * u),
    f = v * v * (3 - 2 * v)
  const x0 = a & 255,
    x1 = (a + 1) & 255,
    y0 = (b & 255) * 256,
    y1 = ((b + 1) & 255) * 256
  const top = noise[y0 + x0]! * (1 - t) + noise[y0 + x1]! * t
  const low = noise[y1 + x0]! * (1 - t) + noise[y1 + x1]! * t
  return top + (low - top) * f
}
function drift(x: number, y: number) {
  let n = 0,
    amp = 0.8
  for (let j = 0; j < 5; j++) {
    n += amp * sample(x, y)
    const prev = x
    x = 1.74 * x + 1.126 * y + 28.1
    y = 1.74 * y - 1.126 * prev - 11.4
    amp *= 0.62
  }
  return n
}
export class Cirrus {
  private data = new Float32Array(0)
  private tint = new Float32Array(0)
  private cols = 0
  private last?: { u: number; v: number; clock: number; w: number; h: number }
  fill(w: number, h: number, u: number, v: number, clock: number) {
    const last = this.last
    if (
      last &&
      last.w === w &&
      last.h === h &&
      Math.abs(last.u - u) + Math.abs(last.v - v) < 0.0003 &&
      Math.abs(clock - last.clock) < 0.019
    )
      return
    this.last = { u, v, w, h, clock }
    const cols = (this.cols = (w >> 2) + 2)
    const rows = (h >> 2) + 2
    if (this.data.length !== rows * cols) {
      this.data = new Float32Array(rows * cols)
      this.tint = new Float32Array(rows * cols)
    }
    const span = 2.7 / Math.min(rows, cols)
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = (i - cols * 0.5) * span + u * 0.84
        const y = (j - rows * 0.5) * span + v * 0.91
        const haze = drift(x + 11.7, y + 14.3)
        const wave = drift(x * 1.3 - haze * 0.34 + clock * 0.012, y * 1.3 + 7.16)
        const crease = drift(x * 6 + haze, y * 6 + wave)
        const band = Math.sin(y + x * 0.74 + wave * 0.45 + haze * 0.18 + crease * 0.07 + 0.34)
        const filaments = 0.12 + 1 / (1 + band * band * 36)
        const light = filaments * Math.max(0.08, 1 + 0.48 * wave + 0.54 * haze + 0.23 * crease) ** 2
        const intensity = Math.min(2.4, light)
        this.data[j * cols + i] = intensity
        this.tint[j * cols + i] = intensity * (0.5 - 0.5 * Math.sin(1.04 * x - 0.93 * y + wave))
      }
    }
  }
  at(i: number, j: number, tint = false) {
    const buffer = tint ? this.tint : this.data
    const k = (i >> 2) + (j >> 2) * this.cols
    const u = (i & 3) * 0.25,
      v = (j & 3) * 0.25
    return (
      ((1 - u) * buffer[k]! + u * buffer[k + 1]!) * (1 - v) +
      (buffer[k + this.cols]! * (1 - u) + buffer[k + this.cols + 1]! * u) * v
    )
  }
}
