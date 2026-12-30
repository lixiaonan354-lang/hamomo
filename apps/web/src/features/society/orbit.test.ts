import { describe, expect, it } from 'vitest'
import { chart } from './camera'
import { bankStrength, disc, horizon, orbitPose, projectPoint, turnHome, twist } from './orbit'
import { Plasma, type Sample } from './plasma'
import { refract } from './gravity'
import { encounter, evolve } from './phenomena'

const point = () => ({ x: 0, y: 0 })
const layer = chart({ x: 0, y: 0, zoom: 1 }, 390, 844)
describe('stellar motion', () => {
  it('projects independent depth planes, shear and camera motion', () => {
    const a = point(),
      b = point()
    const pose = disc(300, -0.6, 0.68, 0, 0.56)
    projectPoint(pose, 0.5, 0.2, -0.04, twist(0.5), a)
    projectPoint(pose, 0.5, 0.2, 0.04, twist(0.5), b)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5)
    const second = orbitPose(600, -0.6, 0.68, 4, layer, { x: 0.5, y: 0.4 })
    projectPoint(second, 0.5, 0.2, -0.04, twist(0.5), b)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(10)
    const next = chart({ x: layer.spanX, y: 0, zoom: 1 }, 390, 844)
    horizon(3, 0.25, 0.6, 390, 844, 4, layer, a)
    horizon(3, 0.25, 0.6, 390, 844, 4, next, b)
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(8)
    expect(a.y).toBe(b.y)
  })
  it('stabilizes close-up navigation and uses the shorter arc on the way home', () => {
    expect(bankStrength(1)).toBeCloseTo(1)
    expect(bankStrength(2)).toBeLessThan(0.3)
    expect(bankStrength(256)).toBe(0)
    const start = disc(320, 0.12, 0.4, Math.PI * 2000 + 0.18, 0.3)
    const end = disc(310, 0.09, 0.32, 0, 0.1)
    const half = turnHome(start, end, 0.5)
    expect(half.orbit).toBeCloseTo(0.09)
    expect(half.radius).toBeCloseTo(315)
    expect(turnHome(start, end, 1)).toEqual(end)
  })
  it('projects a new gas layer from world positions, reuses memory and feathers its overscan', () => {
    const gas = new Plasma()
    const sample: Sample = {
      width: 100,
      height: 120,
      scaleX: 0.24,
      scaleY: 0.14,
      quality: 0.24,
      pose: disc(303, -0.7, 0.6, 0, 0.1),
      map: layer,
      zoom: 1,
      gain: 1,
    }
    const original = gas.render(sample)
    const pixels = original.slice()
    const i = 4 * (50 + 60 * 100)
    expect(original[i]).toBeGreaterThan(100)
    expect([...original.slice(0, 4)]).toEqual([0, 0, 0, 255])
    const other = gas.render({ ...sample, pose: disc(303, -1, 0.48, 0.22, -0.12) }, original)
    expect(other).toBe(original)
    expect(pixels.filter((x, i) => x !== other[i]).length).toBeGreaterThan(2300)
    const restored = gas.render(sample, other)
    expect(pixels.every((x, i) => x === restored[i])).toBe(true)
    const resized = gas.render({ ...sample, width: 50, height: 100 }, restored)
    expect(resized.length).toBe(50 * 100 * 4)
  })
  it('keeps a held lens attached past the replay duration and dissolves it after release', () => {
    const event = encounter('gravity', 0, 0.3, 0.5, true)
    event.target = { x: 0.7, y: 0.32 }
    expect(evolve(event, 80, 0.2, 400, 800, false)).toBe(true)
    expect(event.well?.x).toBeCloseTo(280, 0)
    const { x, y, radius } = event.well!
    const pos = point()
    refract(event.well!, x, y, pos)
    expect(pos).toEqual({ x, y })
    refract(event.well!, x + 1000, y, pos)
    expect(pos).toEqual({ x: x + 1000, y })
    refract(event.well!, x + 5, y + 5, pos)
    expect(Math.hypot(pos.x - x, pos.y - y)).toBeGreaterThan(radius)
    event.held = false
    event.release = 80
    expect(evolve(event, 80.4, 0.2, 400, 800, false)).toBe(true)
    expect(event.well!.radius).toBeLessThan(radius)
    expect(evolve(event, 81, 0.2, 400, 800, false)).toBe(false)
    expect(event.light).toBe(0)
  })
  it('makes a static lens usable under reduced motion without starting an animation', () => {
    const event = encounter('gravity', 0, 0.5, 0.5, true)
    evolve(event, 0, 0, 400, 800, true)
    event.target = { x: 0.9, y: 0.2 }
    const before = event.time
    expect(evolve(event, 0, 0, 400, 800, true)).toBe(true)
    expect(event.time).toBe(before)
    expect(event.well).toMatchObject({ x: 360, y: 160 })
    event.release = 0
    expect(evolve(event, 0, 0, 400, 800, true)).toBe(false)
  })
})
