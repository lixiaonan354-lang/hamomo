import { dustCount, scatter } from './dust'
import { observeCanvas } from '../../design/motion'
import { connections, getCitizens, seeded, type CitizenPersona } from '@hamomo/shared'
import { layout, nearest, progress, sectors, selectionMask, type Mode } from './layout'
import { Starlight, hardwareAvailable } from './starlight'
import { Radiance } from './raster'
import { Camera, chart, clamp, farLimit, projection, separateContacts, wrap } from './camera'
import { bankStrength, horizon, orbitPose, projectPoint, turnHome, twist, type Disc } from './orbit'
import { Volume } from './volume'
import { PixelBudget } from './quality'
import { Effects } from './effects'
import { encounter, evolve, type Encounter, type Secret } from './phenomena'
import { refract } from './gravity'

type Setup = {
  el: HTMLCanvasElement
  lens: HTMLCanvasElement
  clouds: HTMLCanvasElement
  reduced: boolean
  local: boolean
  onFallback: () => void
  onScale: (value: number) => void
  onDrift: () => void
  onSecret: (secret: Secret) => void
}
const numberOf = (id: string) => Number(id.slice(3)) - 1
export function createGalaxy({
  el,
  lens,
  clouds,
  reduced,
  local,
  onFallback,
  onScale,
  onDrift,
  onSecret,
}: Setup) {
  const people = getCitizens()
  const live = new Float32Array(people.length * 2)
  const initial = live.slice(),
    world = live.slice()
  const entered = new Float32Array(people.length).fill(-10)
  const orbit = new Float32Array(people.length)
  const far = new Float32Array(live.length)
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
    far[i * 2] = rand()
    far[i * 2 + 1] = rand()
    depth[i] = (rand() + rand() + rand() - 1.5) * 0.72
  }
  let scene: ReturnType<typeof layout> | undefined
  let gpu: Starlight | undefined
  if (!local && hardwareAvailable()) {
    try {
      gpu = new Starlight(el, people.length + dustCount)
      el.addEventListener('webglcontextlost', onFallback, { once: true })
    } catch {
      onFallback()
      return
    }
  }
  const camera = new Camera()
  const volume = new Volume(clouds, () => {
    if (paused || settled) request()
  })
  const lean = { x: 0, y: 0 },
    push = { x: 0, y: 0 }
  const projected = { x: 0, y: 0 }
  const bearing = { u: 0, v: 0 }
  const cursor = { x: 0, y: 0, at: 0 }
  let returning: { from: Disc; at: number } | undefined
  let map = chart(camera.view, 1, 1)
  let pose = orbitPose(1, 0, 0.6, 0, map, lean)
  let gasFrame = -10,
    orbitClock = 0,
    fullGain = 1
  let movingCamera = false
  const movingSky = (now: number) => held || now - lastMove < 380 || movingCamera
  const effects = new Effects(lens, request, !!gpu)
  let screen: Radiance | Starlight | undefined
  let w = 0,
    h = 0,
    view = projection(1, 1, false)
  let labels: HTMLElement[] = []
  let lastLabelFrame: { x: number; y: number; zoom: number } | undefined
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
  // Regrouping the compact preview moves every citizen at once. A
  // high-DPI desktop window can still contain a very small canvas.
  const immersive = !!el.closest('.observatory')
  const budget = new PixelBudget(!!gpu, immersive, window.innerWidth < 760)
  let gain = 1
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
  let surprise: Encounter | undefined
  let stillTimer: number | undefined
  function show(e?: Encounter) {
    window.clearTimeout(stillTimer)
    if (e !== surprise || paused) effects.show.reset()
    surprise = e
    if (e) {
      el.dataset.phenomenon = e.key
      if (paused && !e.held) stillTimer = window.setTimeout(() => show(), 7900)
    } else delete el.dataset.phenomenon
    request()
  }
  const approach = new Map<number, { x: number; y: number }>()
  const easing = new Float32Array(16)
  const entering = new Float32Array(3 * 21)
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
    if (x1 <= x0 || y1 <= y0) return
    if (surprise?.key === 'origin' && fit === 'network') {
      const margin = Math.min((x1 - x0) * 0.14, (y1 - y0) * 0.145, 130)
      return { x0: x0 + margin, x1: x1 - margin, y0: y0 + margin, y1: y1 - margin }
    }
    return { x0, x1, y0, y1 }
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
    const zoom = camera.view.zoom
    const ease = 1 - Math.exp(-dt * 7 * bankStrength(zoom))
    if (!paused && selected < 0 && zoom < 4 && !held && (hover < 0 || elapsed - cursor.at > 0.46)) {
      orbitClock += dt * clamp((4 - zoom) / 2.9, 0, 1) * (hover < 0 ? 1 : 0.49)
      angle += dt * 0.017
    }
    if (!paused && selected < 0) {
      lean.x += (push.x - lean.x) * ease
      lean.y += (push.y - lean.y) * ease
    }
    push.x *= Math.exp(-dt * 9)
    push.y *= Math.exp(-dt * 9)
    const co = Math.cos(angle),
      si = Math.sin(angle)
    const { diameter, squash } = view
    if (selected < 0 || fit || blend) {
      pose = orbitPose(diameter, view.angle, squash, orbitClock, bearing, lean)
      if (returning) {
        const phase = (elapsed - returning.at) / 0.66
        if (paused || phase >= 1 || fit) returning = undefined
        else pose = turnHome(returning.from, pose, phase)
      }
    }
    const { points, centers } = scene
    for (let i = 0; i < people.length; i++) {
      const j = i * 2
      const ox = centers[j]!,
        oy = centers[j + 1]!
      const u = points[j]! - ox,
        v = points[j + 1]! - oy
      let x: number, y: number
      if (clustered) {
        x = (ox - 0.5 + u * co - v * si) * w
        y = (oy - 0.5 + u * si + v * co) * h
      } else {
        const z = depth[i]! * (i % 13 === 0 ? 0.23 : 0.067)
        projectPoint(pose, 2 * u, 2 * v, z, orbit[i]!, projected)
        x = projected.x
        y = projected.y
      }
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
    if (surprise && !evolve(surprise, elapsed, dt, w, h, paused)) show()
    if (surprise && !paused) effects.show.prepare(surprise, w, h)
    const well = surprise?.well
    // On the software renderer the common case needs only one full-frame
    // surface. Keep an independent overlay for inspector content and stills.
    const direct = !paused && screen instanceof Radiance && selected < 0 && camera.view.zoom <= 8
    let highlights: CanvasRenderingContext2D | undefined
    if (!settled || well) {
      map = chart(camera.view, w, h)
      project(now, dt)
      const moving = camera.step(dt, paused)
      map = chart(camera.view, w, h)
      movingCamera = moving
      const { zoom } = camera.view
      fullGain = (selected >= 0 ? 0.47 : 1) * clamp((5.3 - zoom) / 2.65, 0, 1)
      const refresh = volume.threaded ? (movingSky(now) ? 0.03 : 0.049) : 0.1
      if (!clustered && (paused || elapsed - gasFrame >= refresh)) {
        volume.render(
          pose,
          map,
          zoom,
          fullGain,
          gpu ? 1 : Math.min(0.76, Math.max(0.51, budget.pixels / 1010000)),
        )
        gasFrame = elapsed
      }
      const crop = !clustered ? volume.align(map, zoom) : undefined
      if (gpu) {
        clouds.hidden = !crop
        if (crop)
          clouds.style.transform = `translate3d(${crop.x}px,${crop.y}px,0) scale(${crop.width / w},${crop.height / h})`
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
      if (
        clustered &&
        (lastLabelFrame?.x !== map.cx || lastLabelFrame.y !== map.cy || lastLabelFrame.zoom !== zoom)
      ) {
        lastLabelFrame = { x: map.cx, y: map.cy, zoom }
        for (const label of labels) {
          label.style.left =
            w * 0.5 + wrap(map.cx + (Number(label.dataset.cx) - 0.5) * w * zoom, map.spanX) + 'px'
          label.style.top =
            h * 0.5 + wrap(map.cy + (Number(label.dataset.cy) - 0.5) * h * zoom, map.spanY) + 'px'
        }
      }
      let flares = 0
      const revealEdge = !paused && movingSky(now)
      const rim = Math.min(168, Math.min(w, h) * 0.255)
      const ax = push.x * 44,
        ay = push.y * 44
      screen.clear()
      if (!clustered)
        scatter(
          screen,
          pose,
          map,
          zoom,
          w,
          h,
          fullGain,
          Math.floor(dustCount * Math.min(1, budget.pixels / 1010000)),
        )
      if (close > 0) effects.beginCloseup()
      for (let i = 0; i < people.length; i++) {
        const j = 2 * i,
          k = 3 * i
        if (!visibleMask[i]) continue
        const horizonStar = !clustered && !sparse && i % 8 === 3 && i !== selected && !peers.includes(i)
        let sx: number, sy: number
        if (horizonStar) {
          horizon(i, far[j]!, far[j + 1]!, w, h, orbitClock, map, projected)
          sx = w * 0.5 + projected.x
          sy = h * 0.5 + projected.y
        } else {
          const x = map.cx + world[j]! * zoom,
            y = map.cy + world[j + 1]! * zoom
          sx = w * 0.5 + wrap(x, map.spanX)
          sy = h * 0.5 + wrap(y, map.spanY)
        }
        const oldX = live[j]!,
          oldY = live[j + 1]!
        if (approach.size && (i === selected || peers.includes(i))) {
          const source = approach.get(i)
          if (source) {
            const mix = paused ? 0 : Math.max(0, 1 - (elapsed - since) * 2.3) ** 2
            sx += (source.x - sx) * mix
            sy += (source.y - sy) * mix
            if (!mix) approach.delete(i)
          }
        }
        if (well) {
          refract(well, sx, sy, projected)
          sx = projected.x
          sy = projected.y
        }
        live[j] = sx
        live[j + 1] = sy
        const edge = Math.min(sx, w - sx, sy, h - sy)
        if (edge < -32) continue
        if (revealEdge && edge >= 0 && (oldX <= 0 || oldY <= 0 || oldX > w || oldY > h))
          entered[i] = elapsed
        const age = elapsed - entered[i]!
        // Stagger the first scintillation. In a dense core thousands of
        // points can enter together. Keep their bloom close to the rim.
        let appear = 0
        if (age < 0.8 && edge >= 0) {
          const phase = age * (1.28 + (i % 31) * 0.036)
          const light = clamp(1 - edge / rim, 0, 1)
          if (phase < 1) appear = Math.sin(phase * Math.PI) * (0.16 + 0.84 * light) * (1 - phase * 0.6)
        }
        const emphasis = hover === i || sparse || i === selected
        const type = kind[i]!
        const level = emphasis
          ? 3
          : Math.min(
              3,
              type +
                (!horizonStar && zoom > 4 ? 1 : 0) +
                (!horizonStar && zoom > 9 ? 1 : 0) +
                (appear > 0.225 && (type > 1 || i % 8 === 5) ? 1 : 0),
            )
        const twinkle = level > 0 ? Math.sin(elapsed * (2.13 + depth[i]!) + i * 7.31) * 0.24 : 0
        const pulse = appear * (1.38 + (i % 5) * 0.26) + 1
        const fade = clamp((edge + 3) / 18, 0, 1)
        const energy = (strength[i]! + twinkle) * (horizonStar ? 0.82 : exposure)
        const brightness = (emphasis ? 1.85 : energy) * factor * pulse * fade
        if (appear > 0.075 && edge < rim && flares < 21 && (type > 1 || i % 24 === 1)) {
          entering[flares * 3] = sx
          entering[flares * 3 + 1] = sy
          entering[flares * 3 + 2] = Math.min(1, appear * 1.85)
          flares++
        }
        screen.star(
          sx * px,
          sy * py,
          lights[k]! * brightness,
          lights[k + 1]! * brightness,
          lights[k + 2]! * brightness,
          level,
        )
        if (!horizonStar && close > 0 && i !== selected && !peers.includes(i))
          effects.place(i, sx, sy, size * close, live)
      }
      screen.flush()
      if (crop && screen instanceof Radiance)
        screen.volume(clouds, crop.x * px, crop.y * py, crop.width * px, crop.height * py)
      if (direct && screen instanceof Radiance) highlights = screen.surface(w, h)
      for (let i = 0; i < 3 * flares; i += 3)
        effects.glint(entering[i]!, entering[i + 1]!, entering[i + 2]!, ax, ay, highlights)
      if (selected >= 0)
        separateContacts(live, selected, peers, paused ? 1 : clamp((elapsed - since) * 2.4, 0, 1))
      if (ring && hover >= 0) {
        const x = live[hover * 2]!,
          y = live[hover * 2 + 1]!
        ring.style.left = x + 'px'
        ring.style.top = y + 'px'
        if (Math.hypot(x - cursor.x, y - cursor.y) > (zoom > 10 ? 29 : 14)) {
          hover = -1
          ring = null
          onDrift()
        }
      }
      if ((now - lastReadout > 75 || (!moving && !held)) && scaleText !== zoom) {
        scaleText = zoom
        lastReadout = now
        onScale(zoom)
      }
      if (selected < 0 && zoom <= farLimit + 0.005 && !gotFar) {
        gotFar = true
        if (!surprise?.held) {
          show(encounter('meteor', elapsed))
          onSecret('meteor')
        }
      }
      if (zoom > farLimit + 0.13) gotFar = false
      // Once an orbit is framed, its background no longer moves. Only the
      // transparent beam layer and the selection pulse need repainting.
      settled =
        !well &&
        (selected >= 0 || zoom > 18) &&
        !moving &&
        !held &&
        !fit &&
        elapsed - since > 0.85 &&
        now - changed > 1200
      if (!paused && budget.sample(dt, !movingSky(now) && !surprise)) rescale = true
    }
    if (!clustered && fullGain > 0)
      effects.currents(pose, map, camera.view.zoom, elapsed, fullGain, highlights)
    if (camera.view.zoom > 8) effects.closeups(live, camera.view.zoom, elapsed)
    if (surprise) effects.secret(surprise, live, selected, paused, highlights)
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
    lastLabelFrame = undefined
    const dpr = Math.min(
      gpu ? 2.5 : 2,
      window.devicePixelRatio || 1,
      Math.sqrt((paused ? 2_400_000 : budget.pixels) / (w * h)),
    )
    const scale = clamp(Math.sqrt((w * h) / 395000), 0.68, 1.1)
    gain = clamp(Math.sqrt((w * h) / 225000), 0.56, 1.05)
    const radius = scale * Math.max(0.83, dpr)
    const cssWidth = Math.round(w * dpr),
      cssHeight = Math.round(h * dpr)
    if (gpu) gpu.resize(cssWidth, cssHeight, radius)
    screen = gpu ?? new Radiance(el, cssWidth, cssHeight, radius)
    effects.resize(w, h, !!gpu)
    volume.resize(w, h, gpu ? 144000 : clamp(budget.pixels * 0.16, 75800, 110000))
    gasFrame = -10
    view = projection(w, h, clustered)
    camera.resize(w, h, view.extentX, view.extentY)
    if (!force && selected >= 0) fit = 'network'
    el.dataset.renderer = gpu ? 'webgl2' : 'canvas2d'
    // Changing canvas dimensions clears both buffers. Complete that frame
    // inside ResizeObserver, including when reduced motion has stopped RAF.
    settled = false
    if (force) return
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
        bearing.u = bearing.v = 0
        returning = undefined
        gasFrame = -10
        for (let i = 0; i < people.length; i++)
          orbit[i] = twist(2 * Math.hypot(next.points[i * 2]! - 0.5, next.points[i * 2 + 1]! - 0.5))
        clustered = sectors(mode).length !== 0
        view = projection(w, h, clustered)
        camera.resize(w, h, view.extentX, view.extentY)
        camera.reset()
        lastLabelFrame = undefined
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
      gasFrame = -10
      peers = id ? connections(id).map((p) => numberOf(p.id)) : []
      approach.clear()
      if (id && !paused && !clustered && count > 36) {
        for (const i of [selected, ...peers]) {
          if (i % 8 !== 3) continue
          const x = live[2 * i]!,
            y = live[2 * i + 1]!
          if (x > 0 && y > 0 && x < w && y < h) approach.set(i, { x, y })
        }
      }
      fit = id ? focus : undefined
      relight()
      request()
    },
    hit(x: number, y: number, touch = false) {
      return people[hit(x, y, touch)]
    },
    hover(x: number, y: number, marker: HTMLElement | null) {
      cursor.x = x
      cursor.y = y
      cursor.at = elapsed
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
      if (paused !== v) rescale = true
      paused = v
      if (surprise) show(surprise)
      last = 0
      request()
    },
    hold(v: boolean) {
      held = v
      if (v) camera.stop()
      movement()
    },
    pan(dx: number, dy: number, direct = false) {
      if (!paused && selected < 0 && !clustered) {
        const k = bankStrength(camera.view.zoom)
        bearing.u -= (dx / map.spanX) * k
        bearing.v -= (dy / map.spanY) * k
      }
      if (!paused) {
        push.x = clamp(push.x * 0.51 + dx * 0.022, -1, 1)
        push.y = clamp(push.y * 0.51 + dy * 0.022, -1, 1)
      }
      if (surprise && !surprise.held && surprise.key !== 'origin') {
        const p = surprise.target
        p.x = clamp(p.x + dx / w, 0.125, 0.875)
        p.y = clamp(p.y + dy / h, 0.125, 0.875)
      }
      if (!el.dataset.travel) el.dataset.travel = 'active'
      camera.pan(dx, dy, direct)
      movement()
    },
    fling(vx: number, vy: number) {
      if (!paused) camera.coast(vx, vy)
      movement()
    },
    zoom(factor: number, x?: number, y?: number, direct = false) {
      if (!el.dataset.travel) el.dataset.travel = 'active'
      camera.zoomBy(factor, x, y, direct)
      movement()
    },
    home() {
      delete el.dataset.travel
      show()
      gotFar = false
      if (bearing.u || bearing.v) {
        returning = { from: pose, at: elapsed }
        bearing.u = bearing.v = 0
      }
      camera.reset()
      movement()
    },
    lens(x: number, y: number) {
      const u = clamp(x / w, 0, 1),
        v = clamp(y / h, 0, 1)
      if (!surprise?.held) {
        show(encounter('gravity', elapsed, u, v, true))
        onSecret('gravity')
      } else {
        surprise.target.x = u
        surprise.target.y = v
        request()
      }
    },
    releaseLens() {
      if (surprise?.held) {
        surprise.held = false
        surprise.release = elapsed
        request()
      }
    },
    secret(key?: Secret) {
      show(key ? encounter(key, elapsed) : undefined)
    },
    dispose() {
      stopped = true
      delete el.dataset.travel
      window.clearTimeout(stillTimer)
      delete el.dataset.phenomenon
      observer.disconnect()
      el.removeEventListener('webglcontextlost', onFallback)
      gpu?.dispose()
      effects.dispose()
      volume.dispose()
      disconnect()
      cancelAnimationFrame(frame)
    },
  }
}
export type Galaxy = NonNullable<ReturnType<typeof createGalaxy>>
