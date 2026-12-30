import { aperture } from './gravity'
import { glow } from './brush'
import { illuminate, type Encounter } from './phenomena'

let ctx: OffscreenCanvasRenderingContext2D | undefined
const glints = [glow('#9fceff'), glow('#bea2ff'), glow('#ffdbac')]

export type ShowFrame = {
  scene: Encounter
  width: number
  height: number
  scale: number
  target?: OffscreenCanvas
}

// The lens uses local coordinates. The main thread can move the shadow
// even while the next frame of its accretion disc is being painted.
self.onmessage = ({ data }: MessageEvent<ShowFrame>) => {
  const { scene, width, height, scale, target } = data
  if (target) {
    target.width = Math.ceil(width * scale)
    target.height = Math.ceil(height * scale)
    ctx = target.getContext('2d', { willReadFrequently: true })!
    ctx.setTransform(target.width / width, 0, 0, target.height / height, 0, 0)
  }
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  const center = { x: width * 0.5, y: height * 0.5 }
  if (scene.well) scene.well = { ...center, radius: width / aperture.width, spin: scene.well.spin }
  illuminate(ctx, scene, width, height, center, glints)
  self.postMessage({ paintedAt: scene.time })
}
