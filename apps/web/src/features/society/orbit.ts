import { clamp, wrap, type Chart, type Point } from './camera'

export const tau = 2 * Math.PI
// Two principal arms, two spurs, and a transition from the central bar.
// This law is shared by the gas, the travelling wavefronts and the citizens.
export function armAngle(r: number, arm: number) {
  return (
    Math.PI * (arm & 1) +
    (arm >= 2 ? 1.42 + 0.18 * r : 0) +
    3.74 * Math.log(1 + 4.5 * r) +
    0.19 * Math.sin(7 * r)
  )
}
export const twist = (r: number) => (1 - r) * (1 - r) - 0.21

/** Camera axes for a tilted stellar disc. Depth, inclination and differential
 * angular motion are applied before the final projection onto the screen. */
export function disc(radius: number, orientation: number, tilt: number, orbit: number, shear: number) {
  const c = Math.cos(orientation),
    s = Math.sin(orientation)
  const cos = Math.cos(orbit),
    sin = Math.sin(orbit)
  const front = Math.sqrt(1 - tilt * tilt)
  return {
    radius,
    orientation,
    tilt,
    shear,
    orbit,
    xx: (c * cos - s * tilt * sin) * radius,
    xy: (-c * sin - s * tilt * cos) * radius,
    xz: s * front * radius,
    yx: (s * cos + c * tilt * sin) * radius,
    yy: (-s * sin + c * tilt * cos) * radius,
    yz: -c * front * radius,
    zx: sin * front * 0.17,
    zy: cos * front * 0.17,
    zz: tilt * 0.17,
  }
}
export type Disc = ReturnType<typeof disc>
export function orbitPose(
  diameter: number,
  angle: number,
  squash: number,
  clock: number,
  map: Pick<Chart, 'u' | 'v'>,
  lean: Point,
) {
  const travel = 1 - 0.5 * (Math.cos(map.u * 1.19) + Math.cos(map.v * 1.46))
  const bank = 0.32 * Math.sin(map.u * 1.42 + map.v * 0.8) + 0.12 * travel
  const tilt = clamp(
    squash +
      0.078 * Math.sin(clock * 0.32) +
      0.136 * Math.sin(map.u * 1.16 - map.v * 1.71) +
      lean.y * 0.12,
    0.26,
    0.85,
  )
  return disc(
    diameter * 0.5 * (1 + 0.025 * Math.sin(clock * 0.39) - 0.11 * travel),
    angle + bank + 0.048 * Math.sin(clock * 0.21) + 0.083 * lean.x,
    tilt,
    -0.16 + clock * 0.048 + map.u * 0.37 - map.v * 0.48 + 0.1 * lean.x,
    0.42 * Math.sin(clock * 0.31) + 0.26 * Math.sin(map.u * 1.8 + map.v * 1.52),
  )
}

// A flight home should take the short way round, regardless of how far
// the camera has travelled. Interpolate the angles, not the basis vectors.
export function turnHome(from: Disc, to: Disc, phase: number) {
  const f = phase * phase * (3 - 2 * phase)
  const mix = (a: number, b: number) => a + (b - a) * f
  return disc(
    mix(from.radius, to.radius),
    mix(from.orientation, to.orientation),
    mix(from.tilt, to.tilt),
    to.orbit + wrap(from.orbit - to.orbit, tau) * (1 - f),
    mix(from.shear, to.shear),
  )
}

export function bankStrength(zoom: number) {
  // Outside panorama scale even a small lean could throw the star
  // underneath a fingertip all the way off the display.
  return clamp((2.3 - zoom) / 1.3, 0, 1)
}

// Write to a shared point instead of allocating a vector per particle.
// A second-order rotation suffices for the bounded shear (under .54 rad).
export function projectPoint(m: Disc, x: number, y: number, z: number, drift: number, out: Point) {
  const a = drift * m.shear
  const k = 1 - 0.5 * a * a
  const u = k * x - a * y,
    v = k * y + a * x
  const perspective = 1 / (1 + u * m.zx + v * m.zy + z * m.zz)
  out.x = (m.xx * u + m.xy * v + m.xz * z) * perspective
  out.y = (m.yx * u + m.yy * v + m.yz * z) * perspective
}

// These are ordinary selectable citizens on sight lines at different
// distances. The smaller parallax keeps the sky populated between arms
// and beyond the close-up range of the main disc.
export function horizon(
  index: number,
  startX: number,
  startY: number,
  w: number,
  h: number,
  clock: number,
  chart: Chart,
  out: Point,
) {
  const depth = ((index * 17) % 127) / 127
  const drift = 0.12 + depth * depth * 1.18
  const dx = (w + 104) * (startX - 0.5 - chart.u * drift)
  const dy = (h + 104) * (startY - 0.5 - chart.v * drift)
  out.x = wrap(dx + Math.sin(index * 3.9 + clock * 0.17) * 5, w + 104)
  out.y = wrap(dy + Math.cos(index * 1.2 + clock * 0.21) * 4, h + 104)
}
