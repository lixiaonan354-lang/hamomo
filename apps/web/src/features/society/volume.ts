import PlasmaWorker from './plasma.worker?worker&inline'
import { Plasma, type Layer, type Sample } from './plasma'
import type { Disc } from './orbit'
import { clamp, wrap } from './camera'

// Overscan supports a last-millisecond camera correction while the next
// volume is being projected. Never queue more than the most recent pose.
const overscan = 1.22
export class Volume {
  private ctx: CanvasRenderingContext2D
  private worker?: Worker
  private fallback?: Plasma
  private current?: Sample
  private pending?: Sample
  private displayed?: Sample
  private buffer?: Uint8ClampedArray<ArrayBuffer>
  private width = 0
  private height = 0
  private widthCSS = 1
  private heightCSS = 1
  private stopped = false
  private low = false
  get threaded() {
    return !!this.worker
  }
  constructor(
    readonly canvas: HTMLCanvasElement,
    private notify: () => void,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
    try {
      this.worker = new PlasmaWorker()
      this.worker.onmessage = ({ data }: MessageEvent<Uint8ClampedArray<ArrayBuffer>>) => {
        const sample = this.current
        this.current = undefined
        if (!sample || this.stopped) return
        if (sample.width === this.width && sample.height === this.height) this.present(sample, data)
        else this.buffer = data
        const next = this.pending
        this.pending = undefined
        if (next) this.submit(next)
        else this.notify()
      }
      this.worker.onerror = (event) => {
        event.preventDefault()
        this.worker?.terminate()
        this.worker = undefined
        const last = this.pending ?? this.current
        this.current = this.pending = undefined
        if (last && !this.stopped) {
          this.submit(last)
          this.notify()
        }
      }
    } catch {
      this.worker = undefined
    }
  }
  private present(sample: Sample, data: Uint8ClampedArray<ArrayBuffer>) {
    // Preserve the previous exposure while a quality change is pending.
    // Clearing the canvas in resize() would make the gas blink out for
    // one or more frames on slow devices.
    if (this.canvas.width !== sample.width) this.canvas.width = sample.width
    if (this.canvas.height !== sample.height) this.canvas.height = sample.height
    this.displayed = sample
    this.buffer = data
    this.ctx.putImageData(new ImageData(data, sample.width, sample.height), 0, 0)
  }
  private submit(sample: Sample) {
    if (this.current) {
      this.pending = sample
      return
    }
    const buffer = this.buffer
    this.buffer = undefined
    if (this.worker) {
      this.current = sample
      this.worker.postMessage({ sample, buffer }, buffer ? [buffer.buffer] : [])
    } else {
      this.fallback ??= new Plasma()
      this.present(
        sample,
        this.fallback.render({ ...sample, quality: Math.min(0.26, sample.quality) }, buffer),
      )
    }
  }
  resize(w: number, h: number, budget: number) {
    if (w !== this.widthCSS || h !== this.heightCSS) this.displayed = undefined
    this.widthCSS = w
    this.heightCSS = h
    const scale = Math.min(0.88, Math.sqrt(Math.min(this.worker ? budget : 71680, budget) / (w * h)))
    const width = Math.max(20, Math.ceil(w * scale * overscan)),
      height = Math.max(20, Math.ceil(h * scale * overscan))
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    this.low = budget < 57000
  }
  render(pose: Disc, map: Layer, zoom: number, gain: number, quality = 1) {
    if (!this.width || !this.height || this.stopped) return
    const previous = this.pending ?? this.current ?? this.displayed
    if (
      previous &&
      previous.width === this.width &&
      previous.height === this.height &&
      previous.zoom === zoom &&
      previous.gain === gain &&
      previous.map.u === map.u &&
      previous.map.v === map.v &&
      previous.pose.xx === pose.xx &&
      previous.pose.yy === pose.yy &&
      previous.pose.shear === pose.shear &&
      previous.pose.radius === pose.radius
    )
      return
    this.submit({
      width: this.width,
      height: this.height,
      scaleX: this.width / (this.widthCSS * overscan),
      scaleY: this.height / (this.heightCSS * overscan),
      pose,
      map,
      zoom,
      gain,
      quality: this.low ? 0.24 : quality,
    })
  }
  // Crop a previously completed volume to the exact live pixel offset. The
  // next completed frame includes the new 3D inclination and orbital phase.
  align(map: Layer, zoom: number) {
    const old = this.displayed
    if (!old) return
    const dx = wrap((old.map.u - map.u) * map.spanX, map.spanX)
    const dy = wrap((old.map.v - map.v) * map.spanY, map.spanY)
    const scale = clamp(zoom / old.zoom, 0.79, 1.36)
    const width = this.widthCSS * scale * overscan,
      height = this.heightCSS * scale * overscan
    return {
      x: (this.widthCSS - width) * 0.5 + dx,
      y: (this.heightCSS - height) * 0.5 + dy,
      width,
      height,
    }
  }
  dispose() {
    this.stopped = true
    this.worker?.terminate()
    this.worker = undefined
    this.pending = this.current = this.displayed = undefined
    this.buffer = undefined
  }
}
