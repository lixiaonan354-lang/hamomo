import { expect, it } from 'vitest'
import { Camera, farLimit, nearLimit, projection, separateContacts } from './camera'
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
  expect(camera.view).toEqual({ x: 0, y: 0, zoom: farLimit })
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
  const { x, y, zoom } = camera.view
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
