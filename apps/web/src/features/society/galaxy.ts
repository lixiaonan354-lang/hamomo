import { observeCanvas } from '../../design/motion'
import { getCitizens, seeded } from '@hamomo/shared'
import { layout, nearest, progress, sectors, type Mode } from './layout'
import { Starlight, hardwareAvailable } from './starlight'
import { Radiance } from './raster'

export function createGalaxy(
  el: HTMLCanvasElement,
  reduced: boolean,
  local: boolean,
  onFallback: () => void,
) {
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
  let gpu: Starlight | undefined
  if (!local && hardwareAvailable()) {
    try {
      gpu = new Starlight(el, people.length)
      el.addEventListener('webglcontextlost', onFallback, { once: true })
    } catch {
      onFallback()
      return
    }
  }
  let screen: Radiance | Starlight | undefined
  let allowed: Set<number> | undefined
  const bloom = new Uint8Array(people.length)
  const times = new Float32Array(16)
  let stopped = false,
    visible = false,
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
  let pixels = gpu ? 3_500_000 : 765_000
  let slow = 0,
    frames = 0
  let marker: HTMLElement | null = null
  function paint(now: number) {
    if (!scene || !screen || !visible || stopped || document.hidden) return
    const step = Math.max(0, Math.min(45, now - last)) * 0.001
    last = now
    for (let i = 0; i < times.length; i++) times[i] = reduced ? 1 : progress(now - changed - i * 6)
    if (!reduced) elapsed += step
    if (!reduced && step > 0 && pixels > 420_000) {
      // Fall back to a smaller backing store only after sustained missed frames.
      if (step > 0.023) slow++
      if (++frames >= 75) {
        if (slow >= 9) {
          pixels *= 0.78
          resize()
        }
        frames = slow = 0
      }
    }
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
      const f = times[i & 15]!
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
      const arc = f * (1 - f) * (0.57 + z * 0.65)
      live[j] = initial[j]! * (1 - f) + x * f - (y - initial[j + 1]!) * arc * 0.54
      live[j + 1] = initial[j + 1]! * (1 - f) + y * f + (x - initial[j]!) * arc
      rgb[k] = fromRGB[k]! * (1 - f) + lights[k]! * f
      rgb[k + 1] = fromRGB[k + 1]! * (1 - f) + lights[k + 1]! * f
      rgb[k + 2] = fromRGB[k + 2]! * (1 - f) + lights[k + 2]! * f
      const intensity = bloom[i] ? 3 : kind[i]!
      const pulse = intensity >= 1 ? Math.sin(elapsed * (1.35 + z) + i * 7.31) * 0.18 : 0
      const brightness =
        (pinned === i || bloom[i] ? 1.55 : strength[i]! + pulse + (intensity > 0 ? arc * 0.47 : 0)) *
        gain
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
    if (marker && pinned >= 0) {
      marker.style.left = live[pinned * 2]! * 100 + '%'
      marker.style.top = live[pinned * 2 + 1]! * 100 + '%'
    }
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
    const dpr = Math.min(
      gpu ? 2.5 : 2,
      window.devicePixelRatio || 1,
      Math.sqrt((reduced ? 2_400_000 : pixels) / (w * h)),
    )
    const scale = Math.max(0.76, Math.min(1.15, Math.sqrt((w * h) / 280000)))
    gain = Math.max(0.53, Math.min(1, Math.sqrt((w * h) / 245000)))
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr)
    const radius = scale * Math.max(gpu ? 0.8 : 0.86, dpr)
    if (gpu) gpu.resize(width, height, radius)
    screen = gpu ?? new Radiance(el, width, height, radius)
    el.dataset.renderer = gpu ? 'webgl2' : 'canvas2d'
    request()
  }
  const observer = new ResizeObserver(resize)
  const disconnect = observeCanvas(el, (active) => {
    visible = active
    last = 0
    request()
  })
  observer.observe(el)
  return {
    set(mode: Mode, selected: ReadonlySet<string>) {
      const first = !scene
      scene = layout(people, mode, selected)
      clustered = sectors(mode).length !== 0
      allowed = scene.buckets[6]!.length ? new Set() : undefined
      bloom.fill(0)
      if (allowed)
        for (let i = 0; i < scene.buckets.length; i++) {
          if (i === 6) continue
          for (const index of scene.buckets[i]!) {
            allowed.add(index)
            if (selected.size <= 30) bloom[index] = 1
          }
        }
      initial.set(live)
      fromRGB.set(rgb)
      pinned = -1
      marker = null
      changed = performance.now() - (first ? 1200 : 0)
      request()
    },
    pick(x: number, y: number, ring: HTMLElement | null) {
      marker = ring
      px = (x / el.clientWidth) * 2 - 1
      py = (y / el.clientHeight) * 2 - 1
      pinned = nearest(live, el.clientWidth, el.clientHeight, x, y, 13, allowed)
      if (reduced) request()
      return people[pinned]
    },
    leave() {
      px = py = 0
      if (reduced) request()
      marker = null
      pinned = -1
    },
    dispose() {
      stopped = true
      observer.disconnect()
      el.removeEventListener('webglcontextlost', onFallback)
      gpu?.dispose()
      disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
