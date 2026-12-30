import type { Point } from './camera'
import type { Galaxy } from './galaxy'

type Actions = {
  galaxy: Galaxy
  tap: (x: number, y: number, touch: boolean) => void
  clear: () => void
}
function midpoint([a, b]: Point[]) {
  return {
    x: (a!.x + b!.x) / 2,
    y: (a!.y + b!.y) / 2,
    distance: Math.max(4, Math.hypot(a!.x - b!.x, a!.y - b!.y)),
  }
}

// Capture only the immersive surface. The embedded map must allow ordinary
// vertical scrolling. Pinches never produce a synthetic tap on pointerup.
export function gestures(canvas: HTMLCanvasElement, { galaxy, tap, clear }: Actions) {
  const pointers = new Map<number, Point>()
  let box = canvas.getBoundingClientRect()
  let dragged = false,
    origin = { x: 0, y: 0 },
    vx = 0,
    vy = 0,
    stamp = 0
  let lastTouch: { x: number; y: number; stamp: number } | undefined
  let timer: number | undefined
  let gravity = false
  function stopHold() {
    window.clearTimeout(timer)
    timer = undefined
    if (gravity) galaxy.releaseLens()
    gravity = false
  }
  function down(event: PointerEvent) {
    if (event.button !== 0 || pointers.size >= 2) return
    clear()
    stopHold()
    canvas.setPointerCapture(event.pointerId)
    box = canvas.getBoundingClientRect()
    const point = { x: event.clientX - box.left, y: event.clientY - box.top }
    if (!pointers.size) {
      origin = point
      galaxy.hold(true)
      dragged = false
      timer = window.setTimeout(() => {
        if (dragged || pointers.size !== 1 || document.hidden) return
        gravity = dragged = true
        lastTouch = undefined
        galaxy.lens(point.x, point.y)
      }, 455)
    } else dragged = true
    pointers.set(event.pointerId, point)
    stamp = event.timeStamp
    vx = vy = 0
  }
  function move(event: PointerEvent) {
    const before = pointers.get(event.pointerId)
    if (!before) return
    const next = { x: event.clientX - box.left, y: event.clientY - box.top }
    const dx = next.x - before.x,
      dy = next.y - before.y
    if (gravity) {
      pointers.set(event.pointerId, next)
      galaxy.lens(next.x, next.y)
      return
    }
    if (pointers.size === 2) {
      const a = midpoint([...pointers.values()])
      pointers.set(event.pointerId, next)
      const b = midpoint([...pointers.values()])
      galaxy.zoom(b.distance / a.distance, a.x, a.y, true)
      galaxy.pan(b.x - a.x, b.y - a.y, true)
      vx = vy = 0
    } else {
      if (!dragged && Math.hypot(next.x - origin.x, next.y - origin.y) < 5) return
      stopHold()
      dragged = true
      const elapsed = Math.max(8, event.timeStamp - stamp) * 0.001
      vx = 0.66 * vx + (0.34 * dx) / elapsed
      vy = 0.66 * vy + (0.34 * dy) / elapsed
      pointers.set(event.pointerId, next)
      galaxy.pan(dx, dy, true)
    }
    stamp = event.timeStamp
  }
  function release(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return
    const wasLens = gravity
    stopHold()
    if (pointers.size) return
    galaxy.hold(false)
    if (wasLens) return
    if (event.type !== 'pointerup') return
    if (dragged) {
      lastTouch = undefined
      if (event.timeStamp - stamp < 74) galaxy.fling(vx, vy)
    } else {
      const { x, y } = origin
      if (
        lastTouch &&
        event.timeStamp - lastTouch.stamp < 320 &&
        Math.hypot(x - lastTouch.x, y - lastTouch.y) < 22
      ) {
        galaxy.zoom(2.45, x, y)
        lastTouch = undefined
      } else {
        tap(x, y, event.pointerType !== 'mouse')
        lastTouch = { x, y, stamp: event.timeStamp }
      }
    }
  }
  function wheel(event: WheelEvent) {
    event.preventDefault()
    stopHold()
    clear()
    const bounds = canvas.getBoundingClientRect()
    const dy =
      event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1)
    const delta = Math.max(-0.72, Math.min(0.72, dy * (event.ctrlKey ? 0.009 : 0.0028)))
    galaxy.zoom(Math.exp(-delta), event.clientX - bounds.left, event.clientY - bounds.top)
  }
  function cancel() {
    if (pointers.size) galaxy.hold(false)
    pointers.clear()
    stopHold()
    lastTouch = undefined
  }
  const noMenu = (event: Event) => event.preventDefault()
  document.addEventListener('visibilitychange', cancel)
  window.addEventListener('blur', cancel)
  canvas.addEventListener('contextmenu', noMenu)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', release)
  canvas.addEventListener('lostpointercapture', release)
  canvas.addEventListener('wheel', wheel, { passive: false })
  return () => {
    cancel()
    document.removeEventListener('visibilitychange', cancel)
    window.removeEventListener('blur', cancel)
    canvas.removeEventListener('contextmenu', noMenu)
    canvas.removeEventListener('pointerdown', down)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', release)
    canvas.removeEventListener('pointercancel', release)
    canvas.removeEventListener('lostpointercapture', release)
    canvas.removeEventListener('wheel', wheel)
  }
}
