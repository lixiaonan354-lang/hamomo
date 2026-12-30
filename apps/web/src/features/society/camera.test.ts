import { expect, it } from 'vitest'
import { Camera, chart, farLimit, nearLimit, projection, separateContacts, wrap } from './camera'
it('preserves a gesture anchor across zoom, bounds, pans, and reset', () => {
  const camera = new Camera()
  camera.resize(390, 844, 220, 410)
  camera.zoomBy(3, 230, 302, true)
  expect(195 + camera.view.x + (230 - 195) * camera.view.zoom).toBeCloseTo(230)
  expect(422 + camera.view.y + (302 - 422) * camera.view.zoom).toBeCloseTo(302)
  camera.pan(-18, 29, true)
  expect(camera.view.x).toBe(-88)
  camera.zoomBy(1000, 230, 302, true)
  expect(camera.view.zoom).toBe(nearLimit)
  camera.zoomBy(0.0001, 230, 302, true)
  expect(camera.view.zoom).toBe(farLimit)
  const far = chart(camera.view, 390, 844)
  // Zooming out must no longer snap a travelling observer home.
  expect(far.cx + (35 + 18 / 3) * farLimit).toBeCloseTo(35)
  expect(far.cy + (-120 - 29 / 3) * farLimit).toBeCloseTo(-120)
  camera.reset()
  for (let n = 0; n < 90; n++) camera.step(0.016, false)
  expect(camera.view).toEqual({ x: 0, y: 0, zoom: 1 })
})
it('keeps the relationship group inside the mobile area above the inspector', () => {
  const camera = new Camera()
  const { extentX, extentY } = projection(390, 844, false)
  camera.resize(390, 844, extentX, extentY)
  const group = [
    { x: -110, y: 74 },
    { x: 125, y: -275 },
    { x: 60, y: 212 },
  ]
  camera.frame(group)
  camera.step(0.016, true)
  const { zoom } = camera.view
  const { cx: x, cy: y } = chart(camera.view, 390, 844)
  for (const p of group) {
    expect(p.x * zoom + 195 + x).toBeGreaterThanOrEqual(40)
    expect(p.x * zoom + 195 + x).toBeLessThanOrEqual(350)
    expect(p.y * zoom + 422 + y).toBeGreaterThanOrEqual(160)
    expect(p.y * zoom + 422 + y).toBeLessThanOrEqual(535)
  }
  const live = new Float32Array([100, 110, 110, 112, 110, 112, 501, 26])
  separateContacts(live, 0, [1, 2], 1)
  expect([...live.slice(0, 2)]).toEqual([100, 110])
  expect([...live.slice(-2)]).toEqual([501, 26])
  expect(Math.hypot(live[2]! - live[4]!, live[3]! - live[5]!)).toBeGreaterThan(40)
})

it('pans in every direction across 10,000 viewports at both limits and keeps the local pivot', () => {
  for (const z of [farLimit, 0.71, 1, 14, nearLimit]) {
    const camera = new Camera()
    camera.resize(390, 844, 230, 410)
    camera.zoomBy(z, 195, 422, true)
    const { spanX, spanY } = chart(camera.view, 390, 844)
    expect(spanX).toBeGreaterThan(390 + 70)
    expect(spanY).toBeGreaterThan(844 + 70)
    for (const sign of [1, -1]) {
      camera.pan(sign * spanX * 10000 + 27, -sign * spanY * 10000 - 29, true)
      const sky = chart(camera.view, 390, 844)
      expect(sky.cx).toBeCloseTo(27, 4)
      expect(sky.cy).toBeCloseTo(-29, 4)
      expect(sky.column).toBe(-10000 * sign)
      expect(sky.row).toBe(10000 * sign)
      const zoomFactor = z === nearLimit ? 0.53 : 1.8
      camera.zoomBy(zoomFactor, 240, 380, true)
      const after = chart(camera.view, 390, 844)
      expect(after.cx + 18 * zoomFactor).toBeCloseTo(45, 4)
      expect(after.cy - 13 * zoomFactor).toBeCloseTo(-42, 4)
      camera.resize(844, 390, 421, 228)
      const rotated = chart(camera.view, 844, 390)
      expect(rotated.column).toBe(sky.column)
      expect(rotated.row).toBe(sky.row)
      camera.resize(390, 844, 230, 410)
      const restored = chart(camera.view, 390, 844)
      expect(restored.u).toBeCloseTo(after.u)
      expect(restored.v).toBeCloseTo(after.v)
      camera.reset()
      camera.step(0.016, true)
      camera.zoomBy(z, 195, 422, true)
    }
  }
})
it('moves continuously across the wrap seam and discards nonfinite input', () => {
  const camera = new Camera()
  camera.resize(390, 844, 220, 410)
  const before = chart(camera.view, 390, 844)
  camera.pan(before.spanX / 2 - 0.1, 0, true)
  const a = chart(camera.view, 390, 844)
  camera.pan(0.2, 0, true)
  const b = chart(camera.view, 390, 844)
  expect(wrap(b.cx - 179, b.spanX) - wrap(a.cx - 179, a.spanX)).toBeCloseTo(0.2)
  expect(b.u - a.u).toBeCloseTo(-0.2 / b.spanX, 9)
  camera.pan(Infinity, 0, true)
  camera.zoomBy(Number.NaN)
  camera.zoomBy(0)
  expect(chart(camera.target, 390, 844)).toEqual(b)
})
