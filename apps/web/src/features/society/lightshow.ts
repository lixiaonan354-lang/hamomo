import ShowWorker from './lightshow.worker?worker&inline'
import type { ShowFrame } from './lightshow.worker'
import type { Encounter } from './phenomena'
import { aperture, lensRadius } from './gravity'

// At most one frame on the wire and one pending pose. The compositor
// receives the display surface directly, without round-tripping pixels.
export class Lightshow {
  private worker?: Worker
  private screen?: HTMLCanvasElement
  private disabled = false
  private busy = false
  private pending = false
  private owner?: Encounter
  private width = 0
  private height = 0
  constructor(private readonly lens: HTMLCanvasElement) {}

  private start() {
    try {
      const screen = (this.screen = document.createElement('canvas'))
      screen.className = 'sky-show'
      screen.setAttribute('aria-hidden', 'true')
      this.lens.before(screen)
      const target = screen.transferControlToOffscreen()
      const worker = (this.worker = new ShowWorker())
      worker.onmessage = () => {
        if (this.worker !== worker) return
        this.busy = false
        if (this.pending) this.submit()
      }
      worker.onmessageerror = worker.onerror = (event: Event) => {
        event.preventDefault()
        if (this.worker === worker) {
          this.disabled = true
          this.reset()
        }
      }
      this.submit(target)
    } catch {
      this.disabled = true
      this.reset()
    }
  }
  prepare(scene: Encounter, width: number, height: number) {
    if (
      this.disabled ||
      typeof OffscreenCanvas === 'undefined' ||
      !HTMLCanvasElement.prototype.transferControlToOffscreen ||
      scene.key === 'origin'
    )
      return
    if (this.owner !== scene || width !== this.width || height !== this.height) {
      this.reset()
      this.owner = scene
      this.width = width
      this.height = height
      this.start()
    } else if (this.busy) this.pending = true
    else this.submit()
    if (this.screen && scene.well) {
      const { x, y, radius } = scene.well
      this.screen.style.transform = `translate3d(${x - radius * aperture.width * 0.5}px,${y - radius * aperture.height * 0.5}px,0) scale(${radius / this.size()})`
    }
  }
  private size() {
    return lensRadius(this.width, this.height)
  }
  private submit(target?: OffscreenCanvas) {
    const { width, height, owner: scene, screen, worker } = this
    if (!worker || !scene || !screen) return
    const w = scene.well ? this.size() * aperture.width : width,
      h = scene.well ? this.size() * aperture.height : height
    const scale = Math.min(devicePixelRatio || 1, 1.56, Math.sqrt(840000 / (w * h)))
    const data: ShowFrame = { scene, width: w, height: h, scale, target }
    if (target) {
      screen.style.width = w + 'px'
      screen.style.height = h + 'px'
    }
    this.busy = true
    this.pending = false
    worker.postMessage(data, target ? [target] : [])
  }
  get rendering() {
    return !!this.worker
  }
  reset() {
    this.worker?.terminate()
    this.worker = undefined
    this.screen?.remove()
    this.screen = undefined
    this.owner = undefined
    this.busy = this.pending = false
  }
}
