import { getCitizens, seeded } from '@hamomo/shared'
import { layout, nearest, progress, sectors, type Mode } from './layout'
import { Radiance } from './raster'

export function createGalaxy(el: HTMLCanvasElement, reduced: boolean) {
  const people = getCitizens()
  const live = new Float32Array(people.length * 2),
    initial = live.slice()
  const rgb = new Float32Array(people.length * 3),
    fromRGB = rgb.slice()
  const depth = new Float32Array(people.length)
  const strength = new Float32Array(people.length)
  const kind = new Uint8Array(people.length)
  const rand = seeded(64887)
  for (let i = 0; i < people.length; i++) {
    const light = rand()
    kind[i] = light > 0.996 ? 3 : light > 0.974 ? 2 : light > 0.758 ? 1 : 0
    strength[i] = 0.35 + light * 0.6
    depth[i] = rand() - 0.5
  }
  let scene: ReturnType<typeof layout> | undefined
  let screen: Radiance | undefined
  let allowed = new Set<number>()
  let stopped = false,
    visible = true,
    clustered = false,
    frame = 0,
    elapsed = 0,
    last = 0,
    changed = 0,
    rotation = 0
  let mx = 0,
    my = 0,
    px = 0,
    py = 0,
    pinned = -1
  let gain = 1
  function paint(now: number) {
    if (!scene || !screen || !visible || stopped || document.hidden) return
    const step = Math.max(0, Math.min(45, now - last)) * 0.001
    last = now
    const f = reduced ? 1 : progress(now - changed)
    elapsed += step
    if (!reduced) {
      rotation += step * (pinned >= 0 ? 0.016 : 0.085)
      mx += (px - mx) * (1 - Math.exp(-step * 6))
      my += (py - my) * (1 - Math.exp(-step * 6))
    }
    const co = Math.cos(rotation),
      si = Math.sin(rotation)
    const { points, centers, lights } = scene
    const { width, height } = screen
    const tilt = clustered ? 0 : 0.34,
      ratio = clustered ? 1 : 0.86
    screen.clear()
    for (let i = 0; i < people.length; i++) {
      const j = i * 2,
        k = i * 3
      const ox = centers[j]!,
        oy = centers[j + 1]!
      const u = points[j]! - ox,
        v = (points[j + 1]! - oy + u * tilt) / ratio
      const dx = u * co - v * si,
        dy = v * co + u * si
      const z = depth[i]!
      const x = ox + dx + mx * (0.026 * z + dy * 0.04)
      const y = oy + dy * ratio - tilt * dx + my * (0.05 * z + dx * 0.07)
      live[j] = initial[j]! * (1 - f) + x * f
      live[j + 1] = initial[j + 1]! * (1 - f) + y * f
      rgb[k] = fromRGB[k]! * (1 - f) + lights[k]! * f
      rgb[k + 1] = fromRGB[k + 1]! * (1 - f) + lights[k + 1]! * f
      rgb[k + 2] = fromRGB[k + 2]! * (1 - f) + lights[k + 2]! * f
      const intensity = kind[i]!
      const pulse = intensity >= 1 ? Math.sin(elapsed * (1.35 + z) + i * 7.31) * 0.18 : 0
      const brightness = (pinned === i ? 1.5 : strength[i]! + pulse) * gain
      screen.star(
        live[j]! * width,
        live[j + 1]! * height,
        rgb[k]! * brightness,
        rgb[k + 1]! * brightness,
        rgb[k + 2]! * brightness,
        i === pinned ? 3 : intensity,
      )
    }
    screen.flush()
    if (!reduced) frame = requestAnimationFrame(paint)
  }
  function request() {
    cancelAnimationFrame(frame)
    if (visible && !stopped && !document.hidden) frame = requestAnimationFrame(paint)
  }
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    const dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1_700_000 / (w * h)))
    const scale = Math.max(0.76, Math.min(1.15, Math.sqrt((w * h) / 280000)))
    gain = Math.max(0.53, Math.min(1, Math.sqrt((w * h) / 245000)))
    screen = new Radiance(el, Math.round(w * dpr), Math.round(h * dpr), scale * dpr)
    request()
  }
  const observer = new ResizeObserver(resize)
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? true
    request()
  })
  observer.observe(el)
  intersection.observe(el)
  document.addEventListener('visibilitychange', request)
  return {
    set(mode: Mode, selected: ReadonlySet<string>) {
      const first = !scene
      scene = layout(people, mode, selected)
      clustered = sectors(mode).length !== 0
      allowed = new Set(scene.buckets.flatMap((group, i) => (i === 6 ? [] : group)))
      initial.set(live)
      fromRGB.set(rgb)
      pinned = -1
      changed = performance.now() - (first ? 1200 : 0)
      request()
    },
    pick(x: number, y: number) {
      px = (x / el.clientWidth) * 2 - 1
      py = (y / el.clientHeight) * 2 - 1
      pinned = nearest(live, el.clientWidth, el.clientHeight, x, y, 13, allowed)
      return people[pinned]
    },
    leave() {
      px = py = 0
      pinned = -1
    },
    dispose() {
      stopped = true
      observer.disconnect()
      intersection.disconnect()
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', request)
    },
  }
}
