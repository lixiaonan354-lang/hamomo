export const farLimit = 0.24
export const nearLimit = 256
export function clamp(v: number, a: number, b: number) {
  return Math.min(b, Math.max(a, v))
}
export type Point = { x: number; y: number }
export type View = Point & { zoom: number }
export type FrameArea = { x0: number; x1: number; y0: number; y1: number }
function neutral(): View {
  return { x: 0, y: 0, zoom: 1 }
}

// The coordinates are unbounded. A chart is a small, camera-relative
// neighbourhood in this plane. Keep periods wider than the visible area
// even at minimum magnification, so a citizen never appears twice.
export const wrap = (value: number, span: number) => value - Math.floor(value / span + 0.5) * span
const scaleAt = (zoom: number) => Math.max(0.88, zoom)
export function chart(v: View, w: number, h: number) {
  const stepX = Math.max(w * 1.37, w + 130)
  const stepY = Math.max(h * 1.36, h + 130)
  const x = v.x / v.zoom
  const y = v.y / v.zoom
  const scale = scaleAt(v.zoom)
  return {
    cx: wrap(x, stepX) * scale,
    cy: wrap(y, stepY) * scale,
    spanX: stepX * scale,
    spanY: stepY * scale,
    column: -Math.floor(x / stepX + 0.5),
    row: -Math.floor(y / stepY + 0.5),
    stepX,
    stepY,
    u: -x / stepX,
    v: -y / stepY,
  }
}
export type Chart = ReturnType<typeof chart>

// World units are CSS pixels at 1×. Keep each wheel or pinch anchored
// around its own local origin even thousands of screens from the start.
export class Camera {
  view = neutral()
  target = neutral()
  private vx = 0
  private vy = 0
  private width = 1
  private height = 1
  private extentX = 1
  private extentY = 1
  resize(w: number, h: number, extentX: number, extentY: number) {
    if (this.width > 1) {
      for (const v of [this.target, this.view]) {
        const from = chart(v, this.width, this.height)
        const to = chart(v, w, h)
        // Rotation must not transport the observer across thousands of
        // neighbourhoods. Scale only the local displacement around the core.
        function remap(axis: number, oldStep: number, newStep: number, ratio: number) {
          const local = wrap(axis / v.zoom, oldStep)
          const sector = Math.round((axis / v.zoom - local) / oldStep)
          const blend = clamp((4 * Math.abs(local)) / oldStep - 1, 0, 1)
          return v.zoom * (sector * newStep + local * (ratio + (newStep / oldStep - ratio) * blend))
        }
        v.x = remap(v.x, from.stepX, to.stepX, extentX / this.extentX)
        v.y = remap(v.y, from.stepY, to.stepY, extentY / this.extentY)
      }
    }
    this.width = w
    this.height = h
    this.extentX = extentX
    this.extentY = extentY
  }
  reset() {
    // Avoid flying past every previously visited star on the way back.
    const { cx, cy } = chart(this.view, this.width, this.height)
    const ratio = this.view.zoom / scaleAt(this.view.zoom)
    this.view = { x: cx * ratio, y: cy * ratio, zoom: this.view.zoom }
    this.target = neutral()
    this.vx = this.vy = 0
  }
  stop() {
    this.vx = this.vy = 0
    this.target = { ...this.view }
  }
  pan(dx: number, dy: number, instant = false) {
    if (!Number.isFinite(dx + dy)) return
    const ratio = this.target.zoom / scaleAt(this.target.zoom)
    this.target.x += dx * ratio
    this.target.y += dy * ratio
    if (instant) this.view = { ...this.target }
  }
  coast(vx: number, vy: number) {
    this.vx = clamp(vx, -1850, 1850)
    this.vy = clamp(vy, -1850, 1850)
  }
  zoomBy(factor: number, pivotX = this.width * 0.5, pivotY = this.height * 0.5, instant = false) {
    this.vx = this.vy = 0
    const t = this.target
    if (!Number.isFinite(factor + pivotX + pivotY) || factor <= 0) return
    const zoom = clamp(t.zoom * factor, farLimit, nearLimit)
    const amount = zoom / t.zoom
    const map = chart(t, this.width, this.height)
    function anchor(center: number, span: number, origin: number, pivot: number) {
      const copy = Math.round((pivot - center) / span)
      const offset = center + copy * span
      return (
        ((offset * amount + pivot * (1 - amount)) / scaleAt(zoom) -
          origin -
          (copy * span) / scaleAt(t.zoom)) *
        zoom
      )
    }
    t.x = anchor(map.cx, map.spanX, map.column * map.stepX, pivotX - this.width * 0.5)
    t.y = anchor(map.cy, map.spanY, map.row * map.stepY, pivotY - this.height * 0.5)
    t.zoom = zoom
    if (instant) this.view = { ...this.target }
  }
  frame(points: readonly Point[], selectedOnly = false, area?: FrameArea) {
    if (!points.length) return
    const w = this.width,
      h = this.height
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y)
    const left = Math.min(...xs),
      right = Math.max(...xs)
    const top = Math.min(...ys),
      bottom = Math.max(...ys)
    // Keep the constellation in the free area above the bottom inspector.
    const landscape = h <= 570 && w >= 550
    const narrow = w < 760 && !landscape
    const { x0, x1, y0, y1 } = area ?? {
      x0: narrow ? 42 : 58,
      x1: w - (narrow ? 42 : landscape ? Math.min(300, w * 0.45) + 71 : 400),
      y0: narrow ? 167 : landscape ? 83 : 113,
      y1: h - (narrow ? Math.min(255, h * 0.39) + 59 : landscape ? 95 : 117),
    }
    const max = selectedOnly
      ? Math.max(24, Math.min(110, this.target.zoom * 3))
      : points.length === 1
        ? 2.25
        : 3.1
    const zoom = clamp(
      Math.min((x1 - x0) / Math.max(1, right - left), (y1 - y0) / Math.max(1, bottom - top)),
      farLimit + 0.001,
      max,
    )
    const map = chart(this.view, w, h)
    const ratio = zoom / scaleAt(zoom)
    this.target = {
      zoom,
      x: (x0 + x1 - w - (left + right) * zoom) * 0.5 * ratio - map.column * map.stepX * zoom,
      y: (y0 + y1 - h - (top + bottom) * zoom) * 0.5 * ratio - map.row * map.stepY * zoom,
    }
    this.vx = this.vy = 0
  }
  step(dt: number, instant: boolean) {
    if (Math.abs(this.vx) + Math.abs(this.vy) > 3) {
      this.pan(dt * this.vx, dt * this.vy)
      this.vx *= Math.exp(-7 * dt)
      this.vy *= Math.exp(-7 * dt)
    }
    const t = this.target,
      v = this.view
    const a = instant ? 1 : 1 - Math.exp(-dt * 13.8)
    v.x += (t.x - v.x) * a
    v.y += (t.y - v.y) * a
    v.zoom += (t.zoom - v.zoom) * a
    if (Math.abs(v.zoom - t.zoom) < 0.00008 && Math.abs(v.x - t.x) + Math.abs(v.y - t.y) < 0.02) {
      this.view = { ...t }
      return false
    }
    return true
  }
}

export function projection(w: number, h: number, clusters: boolean) {
  const portrait = clamp((1.22 - w / h) * 1.35, 0, 1)
  const angle = clusters ? 0 : -0.34 - 0.76 * portrait
  const squash = clusters ? 1 : 0.57 - 0.15 * portrait
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const spanX = Math.sqrt(c * c + s * s * squash * squash)
  const spanY = Math.sqrt(s * s + c * c * squash * squash)
  const diameter = Math.min((w / spanX) * 1.22, (h / spanY) * 1.18)
  return {
    angle,
    squash,
    c,
    s,
    diameter,
    extentX: clusters ? w * 0.5 : spanX * diameter * 0.5,
    extentY: clusters ? h * 0.5 : spanY * diameter * 0.5,
  }
}

// The anchor stays fixed. Only the enlarged contact badges are spaced out.
// At most six badges, so this pass never touches unrelated stars.
export function separateContacts(
  points: Float32Array,
  anchor: number,
  contacts: readonly number[],
  reveal: number,
) {
  for (let j = 0; j < contacts.length; j++) {
    const index = contacts[j]! * 2
    const ox = points[index]!,
      oy = points[index + 1]!
    let x = ox,
      y = oy
    for (let pass = 0; pass < 11; pass++) {
      let clear = true
      for (let k = -1; k < j; k++) {
        const other = (k < 0 ? anchor : contacts[k]!) * 2
        const dx = x - points[other]!,
          dy = y - points[other + 1]!
        const distance = Math.sqrt(dx * dx + dy * dy)
        const spacing = k < 0 ? 52 : 42
        if (distance >= spacing - 0.01) continue
        const angle = distance < 0.01 ? j * 2.4 : Math.atan2(dy, dx)
        x += Math.cos(angle) * (spacing - distance)
        y += Math.sin(angle) * (spacing - distance)
        clear = false
      }
      if (clear) break
    }
    points[index] = ox + (x - ox) * reveal
    points[index + 1] = oy + (y - oy) * reveal
  }
}
