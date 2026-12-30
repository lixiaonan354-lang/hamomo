export type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
export type Sprite = HTMLCanvasElement | OffscreenCanvas

export function surface(width: number, height: number): Sprite {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}
export function cacheSprite(size: number, paint: (ctx: Brush) => void) {
  const canvas = surface(size, size)
  const brush = canvas.getContext('2d')!
  brush.translate(size * 0.5, size * 0.5)
  paint(brush)
  return canvas
}
export function glow(hex: string) {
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
