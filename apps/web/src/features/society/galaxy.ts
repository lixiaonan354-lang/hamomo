import { observeCanvas } from '../../design/motion'
import { connections, getCitizens, seeded, type CitizenPersona } from '@hamomo/shared'
import { layout, nearest, progress, sectors, selectionMask, type Mode } from './layout'
import { Starlight, hardwareAvailable } from './starlight'
import { Radiance } from './raster'
import { Camera, clamp, farLimit, projection, separateContacts } from './camera'
import { Effects, type Secret } from './effects'

type Setup = {
  el: HTMLCanvasElement
  lens: HTMLCanvasElement
  nebula: HTMLImageElement
  veil: HTMLImageElement | null
  reduced: boolean
  local: boolean
  onFallback: () => void
  onScale: (value: number) => void
  onSecret: (secret: Secret) => void
}
const numberOf = (id: string) => Number(id.slice(3)) - 1
export function createGalaxy({
  el,
  lens,
  nebula,
  veil,
  reduced,
  local,
  onFallback,
  onScale,
  onSecret,
}: Setup) {
  const people = getCitizens()
  const live = new Float32Array(people.length * 2)
  const initial = live.slice(),
    world = live.slice()
  const depth = new Float32Array(people.length)
  const strength = new Float32Array(people.length)
  const kind = new Uint8Array(people.length)
  const visibleMask = new Uint8Array(people.length)
  const mask = selectionMask(people)
  const rand = seeded(64887)
  for (let i = 0; i < people.length; i++) {
    const light = rand()
    kind[i] = light > 0.995 ? 3 : light > 0.973 ? 2 : light > 0.808 ? 1 : 0
    strength[i] = kind[i] === 3 ? 1.57 : kind[i] === 2 ? 1.12 : 0.21 + light * 0.6
    depth[i] = (rand() + rand() + rand() - 1.5) * 0.72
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
  const camera = new Camera()
  const effects = new Effects(lens, request)
  let screen: Radiance | Starlight | undefined
  let w = 0,
    h = 0,
    view = projection(1, 1, false)
  let labels: HTMLElement[] = []
  let count = 0,
    clustered = false
  let visible = false,
    stopped = false,
    paused = reduced,
    held = false
  let frame = 0,
    last = 0,
    elapsed = 0,
    changed = 0,
    angle = 0,
    lastMove = -3000
  let gain = 1,
    pixels = gpu ? 3_500_000 : window.innerWidth < 760 ? 570_000 : 865_000,
    slow = 0,
    frames = 0
  let hover = -1,
    ring: HTMLElement | null = null,
    selected = -1,
    peers: number[] = []
  let since = 0,
    fit: 'network' | 'one' | undefined
  let scaleText = 0,
    lastReadout = 0,
    gotFar = false,
    settled = false
  let rescale = false
  let surprise: { egg: Secret; at: number } | undefined
  const easing = new Float32Array(16)
  function inspectorArea() {
    const root = el.closest('.observatory')
    const card = root?.querySelector<HTMLElement>('.star-panel')
    const controls = root?.querySelector<HTMLElement>('.sky-controls')
    const bar = root?.querySelector<HTMLElement>('.sky-bar')
    if (!card || !controls || !bar) return
    // Read only on focus or rotation. offsetTop ignores entrance animations
    // and includes safe-area insets and language-dependent panel height.
    const bottom = controls.offsetTop < h / 2
    const x0 = bar.offsetLeft + 28,
      x1 = (bottom ? w - bar.offsetLeft : card.offsetLeft) - 28
    const y0 = bottom
      ? controls.offsetTop + controls.offsetHeight + 37
      : bar.offsetTop + bar.offsetHeight + 30
    const y1 = (bottom ? card : controls).offsetTop - 38
    return x1 > x0 && y1 > y0 ? { x0, x1, y0, y1 } : undefined
  }
  function frameSelection() {
    if (selected < 0 || !fit) return
    const stars = fit === 'one' ? [selected] : [selected, ...peers]
    camera.frame(
      stars.map((i) => ({ x: world[2 * i]!, y: world[2 * i + 1]! })),
      fit === 'one',
      inspectorArea(),
    )
    fit = undefined
  }
  function project(now: number, dt: number) {
    if (!scene) return
    const blend = !paused && now - changed < 1200
    if (blend) for (let i = 0; i < 16; i++) easing[i] = progress(now - changed - i * 5)
    if (
      !paused &&
      selected < 0 &&
      hover < 0 &&
      !held &&
      camera.view.zoom < 1.65 &&
      now - lastMove > 1600
    )
      angle += dt * (clustered ? 0.018 : 0.021)
    const co = Math.cos(angle),
      si = Math.sin(angle)
    const { diameter, squash, c, s } = view
    const { points, centers } = scene
    for (let i = 0; i < people.length; i++) {
      const j = i * 2
      const ox = centers[j]!,
        oy = centers[j + 1]!
      const u = points[j]! - ox,
        v = points[j + 1]! - oy
      const dx = u * co - v * si
      const dy = (u * si + v * co) * squash + (clustered ? 0 : depth[i]! * 0.027)
      const halo = i % 7 === 0 ? 1.24 + depth[i]! * 0.46 : 1
      let x = clustered ? (ox - 0.5 + dx) * w : (c * dx - s * dy) * diameter * halo
      let y = clustered ? (oy - 0.5 + dy) * h : (s * dx + c * dy) * diameter * halo
      if (blend) {
        const f = easing[i & 15]!
        const arc = (1 - f) * f * (0.38 + depth[i]! * 0.16)
        const a = x - initial[j]!,
          b = y - initial[j + 1]!
        x = initial[j]! + a * f - b * arc
        y = initial[j + 1]! + b * f + a * arc
      }
      world[j] = x
      world[j + 1] = y
    }
    if (fit && !blend) frameSelection()
  }
  function paint(now: number) {
    frame = 0
    if (!scene || !screen || stopped || !visible || document.hidden) return
    if (rescale) {
      rescale = false
      resize(true)
    }
    const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 1 / 60
    last = now
    if (!paused) elapsed += dt
    effects.clear()
    if (!settled) {
      project(now, dt)
      const moving = camera.step(dt, paused)
      const { x, y, zoom } = camera.view
      const centerX = 0.5 * w + x,
        centerY = 0.5 * h + y
      if (veil) {
        const presence = clustered ? 0 : clamp((zoom - 3) / 11, 0, 1)
        veil.style.opacity = String(presence * (selected < 0 ? 0.76 : 0.53))
        if (presence > 0) {
          // The distant clouds move at a fraction of the speed of nearby faces.
          const tx = 0.135 * w * Math.tanh(x / (w * zoom * 0.47))
          const ty = 0.135 * h * Math.tanh(y / (h * zoom * 0.47))
          veil.style.transform = `translate3d(${tx}px,${ty}px,0) scale(${1 + 0.044 * Math.log(zoom)})`
        }
      }
      const close = clamp((zoom - 8) / 11, 0, 1)
      const size = clamp(Math.sqrt(zoom) * 5.8, 17, 64)
      const px = screen.width / w,
        py = screen.height / h
      // Keep the core from clipping to white as more emitters share each pixel.
      const exposure = count > 400 ? Math.min(1, Math.pow(zoom / 0.78, 1.25)) : 1
      const factor = gain * (selected < 0 ? 1 : 0.49) * Math.min(1.62, 1 + 0.22 * Math.log(zoom))
      const sparse = count <= 36
      const { lights } = scene
      const opacity = clamp(1 - (zoom - 1) * 0.087, 0, 1) * (selected >= 0 ? 0.68 : 1)
      if (!clustered && gpu) {
        const scale = (view.diameter * zoom) / 1024
        nebula.style.opacity = String(opacity)
        if (opacity > 0)
          nebula.style.transform = `translate3d(${centerX - 512}px,${centerY - 512}px,0) rotate(${view.angle}rad) scale(${scale},${scale * view.squash}) rotate(${angle}rad)`
      } else {
        nebula.style.opacity = '0'
        for (const label of labels) {
          label.style.left = centerX + (Number(label.dataset.cx) - 0.5) * w * zoom + 'px'
          label.style.top = centerY + (Number(label.dataset.cy) - 0.5) * h * zoom + 'px'
        }
      }
      screen.clear()
      if (close > 0) effects.beginCloseup()
      for (let i = 0; i < people.length; i++) {
        const j = 2 * i,
          k = 3 * i
        const sx = centerX + world[j]! * zoom,
          sy = centerY + world[j + 1]! * zoom
        live[j] = sx
        live[j + 1] = sy
        if (!visibleMask[i] || sx < -35 || sx > w + 35 || sy < -35 || sy > h + 35) continue
        const emphasis = hover === i || sparse || i === selected
        const level = emphasis ? 3 : Math.min(3, kind[i]! + (zoom > 4 ? 1 : 0) + (zoom > 9 ? 1 : 0))
        const twinkle = level > 0 ? Math.sin(elapsed * (1.43 + depth[i]!) + i * 7.31) * 0.18 : 0
        const brightness = (emphasis ? 1.85 : (strength[i]! + twinkle) * exposure) * factor
        screen.star(
          sx * px,
          sy * py,
          lights[k]! * brightness,
          lights[k + 1]! * brightness,
          lights[k + 2]! * brightness,
          level,
        )
        if (close > 0 && i !== selected && !peers.includes(i))
          effects.place(i, sx, sy, size * close, live)
      }
      screen.flush()
      if (!clustered && screen instanceof Radiance)
        screen.gas(
          nebula,
          centerX * px,
          centerY * py,
          view.angle,
          view.diameter * zoom * px,
          view.squash,
          angle,
          opacity,
        )
      if (selected >= 0)
        separateContacts(live, selected, peers, paused ? 1 : clamp((elapsed - since) * 2.4, 0, 1))
      if (ring && hover >= 0) {
        ring.style.left = live[hover * 2] + 'px'
        ring.style.top = live[hover * 2 + 1] + 'px'
      }
      if ((now - lastReadout > 75 || (!moving && !held)) && scaleText !== zoom) {
        scaleText = zoom
        lastReadout = now
        onScale(zoom)
      }
      if (selected < 0 && zoom <= farLimit + 0.005 && !gotFar) {
        gotFar = true
        onSecret('meteor')
      }
      if (zoom > farLimit + 0.13) gotFar = false
      // Once an orbit is framed, its background no longer moves. Only the
      // transparent beam layer and the selection pulse need repainting.
      settled =
        (selected >= 0 || zoom > 18) &&
        !moving &&
        !held &&
        !fit &&
        elapsed - since > 0.85 &&
        now - changed > 1200
      if (!paused && pixels > 465_000) {
        if (dt > 0.023) slow++
        if (++frames >= 90) {
          if (slow >= 13) {
            pixels *= 0.76
            rescale = true
          }
          frames = slow = 0
        }
      }
    }
    if (camera.view.zoom > 8) effects.closeups(live, camera.view.zoom, elapsed)
    if (surprise) {
      const t = paused ? 1.84 : elapsed - surprise.at
      if (t < 7) effects.secret(surprise.egg, t)
      else surprise = undefined
    }
    if (selected >= 0) effects.network(live, selected, peers, elapsed, elapsed - since, paused)
    if (!paused) schedule()
  }
  function request() {
    settled = false
    schedule()
  }
  function schedule() {
    if (!frame && visible && !stopped && !document.hidden) frame = requestAnimationFrame(paint)
  }
  function resize(force = false) {
    const width = el.clientWidth,
      height = el.clientHeight
    if (!width || !height || (!force && w === width && h === height)) return
    w = width
    h = height
    const dpr = Math.min(
      gpu ? 2.5 : 2,
      window.devicePixelRatio || 1,
      Math.sqrt((paused ? 2_400_000 : pixels) / (w * h)),
    )
    const scale = clamp(Math.sqrt((w * h) / 395000), 0.68, 1.1)
    gain = clamp(Math.sqrt((w * h) / 225000), 0.56, 1.05)
    const radius = scale * Math.max(0.83, dpr)
    const cssWidth = Math.round(w * dpr),
      cssHeight = Math.round(h * dpr)
    if (gpu) gpu.resize(cssWidth, cssHeight, radius)
    screen = gpu ?? new Radiance(el, cssWidth, cssHeight, radius)
    effects.resize(w, h)
    view = projection(w, h, clustered)
    camera.resize(w, h, view.extentX, view.extentY)
    if (!force && selected >= 0) fit = 'network'
    el.dataset.renderer = gpu ? 'webgl2' : 'canvas2d'
    // Changing canvas dimensions clears both buffers. Complete that frame
    // inside ResizeObserver, including when reduced motion has stopped RAF.
    if (force) return
    settled = false
    cancelAnimationFrame(frame)
    paint(performance.now())
  }
  function relight() {
    visibleMask.set(mask.active)
    if (selected >= 0) visibleMask[selected] = 1
    for (const index of peers) visibleMask[index] = 1
  }
  const observer = new ResizeObserver(() => resize())
  const disconnect = observeCanvas(el, (active) => {
    visible = active
    last = 0
    request()
  })
  observer.observe(el)
  nebula.addEventListener('load', request)
  function movement() {
    fit = undefined
    lastMove = performance.now()
    request()
  }
  function hit(x: number, y: number, touch: boolean) {
    if (selected >= 0) {
      const radius = touch ? 23 : 16
      let best = Math.hypot(live[2 * selected]! - x, live[2 * selected + 1]! - y) < 25 ? selected : -1
      let min = best < 0 ? radius : Math.hypot(live[2 * best]! - x, live[2 * best + 1]! - y)
      for (const i of peers) {
        const distance = Math.hypot(live[2 * i]! - x, live[2 * i + 1]! - y)
        if (distance < min) {
          best = i
          min = distance
        }
      }
      if (best >= 0) return best
    }
    const threshold =
      camera.view.zoom > 10 ? clamp(Math.sqrt(camera.view.zoom) * 3.2, 16, 30) : touch ? 24 : 13
    return nearest(live, 1, 1, x, y, threshold, visibleMask)
  }
  return {
    set(mode: Mode, picked: readonly CitizenPersona[]) {
      const next = layout(people, mode)
      if (scene !== next) {
        initial.set(world)
        changed = performance.now() - (scene ? 0 : 1400)
        scene = next
        clustered = sectors(mode).length !== 0
        view = projection(w, h, clustered)
        camera.resize(w, h, view.extentX, view.extentY)
        camera.reset()
        labels = Array.from(el.parentElement?.querySelectorAll<HTMLElement>('.star-label') ?? [])
      }
      mask.update(picked)
      count = picked.length
      relight()
      hover = -1
      ring = null
      request()
    },
    select(id?: string, focus: 'network' | 'one' = 'network') {
      selected = id ? numberOf(id) : -1
      since = elapsed
      peers = id ? connections(id).map((p) => numberOf(p.id)) : []
      fit = id ? focus : undefined
      relight()
      request()
    },
    hit(x: number, y: number, touch = false) {
      return people[hit(x, y, touch)]
    },
    hover(x: number, y: number, marker: HTMLElement | null) {
      hover = hit(x, y, false)
      ring = marker
      request()
      return people[hover]
    },
    leave() {
      hover = -1
      ring = null
      request()
    },
    pause(v: boolean) {
      paused = v
      last = 0
      request()
    },
    hold(v: boolean) {
      held = v
      if (v) camera.stop()
      movement()
    },
    pan(dx: number, dy: number, direct = false) {
      camera.pan(dx, dy, direct)
      movement()
    },
    fling(vx: number, vy: number) {
      if (!paused) camera.coast(vx, vy)
      movement()
    },
    zoom(factor: number, x?: number, y?: number, direct = false) {
      camera.zoomBy(factor, x, y, direct)
      movement()
    },
    home() {
      camera.reset()
      movement()
    },
    secret(egg?: Secret) {
      surprise = egg ? { egg, at: elapsed } : undefined
      request()
    },
    dispose() {
      stopped = true
      observer.disconnect()
      nebula.removeEventListener('load', request)
      el.removeEventListener('webglcontextlost', onFallback)
      gpu?.dispose()
      effects.dispose()
      disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
export type Galaxy = NonNullable<ReturnType<typeof createGalaxy>>
