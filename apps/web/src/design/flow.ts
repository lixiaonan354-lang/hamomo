import { observeCanvas } from './motion'
import { seeded } from '@hamomo/shared'
import { Volume } from '../features/society/volume'
import { Currents } from '../features/society/currents'
import { armAngle, disc, projectPoint, twist } from '../features/society/orbit'
import { Ink } from './ink'

// A smaller independent preview. It uses the same logarithmic orbit as the
// interactive map, without loading the directory, controls or 10,000 profiles.
export function flow(canvas: HTMLCanvasElement, gas: HTMLCanvasElement, still: boolean) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  const trails = new Currents()
  const volume = new Volume(gas, () => {
    if (still) restart()
  })
  const spot = { x: 0, y: 0 }
  let gasFrame = -10
  const rand = seeded(4231)
  const field = Array.from({ length: 2700 }, (_, i) => {
    const r = rand() ** 0.72
    const a =
      armAngle(r, i % 6 < 4 ? i % 2 : (i % 2) + 2) + (rand() - 0.5) * (i % 5 === 0 ? 6.28 : 0.55)
    const power = rand()
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z: rand() - 0.5,
      drift: twist(r),
      level: power > 0.986 ? 8 : power > 0.945 ? 5 : power > 0.78 ? 2 : 0,
      light: 0.32 + power * 0.64,
    }
  })
  let screen: Ink | undefined
  let w = 0,
    h = 0,
    visible = false,
    handle = 0,
    last = 0,
    clock = 0
  let pointerX = 0.5,
    pointerY = 0.5,
    tilt = 0.5,
    touch = 0.5,
    target = 0,
    force = 0
  function paint(now: number) {
    if (!visible || !screen || !w || !h || document.hidden) return
    const dt = still ? 0 : Math.min(0.04, (now - last) * 0.001)
    last = now
    clock += dt
    const ease = 1 - Math.exp(-dt * 6)
    tilt += (pointerX - tilt) * ease
    touch += (pointerY - touch) * ease
    force += (target - force) * ease
    const small = w < 410
    const radius = small ? Math.min(w * 0.62, h * 0.94) : Math.min(w * 0.48, h * 1.76)
    const centerX = w * (small ? 0.626 : 0.565) + (tilt - 0.5) * 11
    const centerY = h * 0.49 + (touch - 0.5) * 10
    const pose = disc(
      radius,
      small ? -0.9 : -0.34,
      (small ? 0.5 : 0.53) + (touch - 0.5) * 0.14 + Math.sin(clock * 0.32) * 0.04,
      clock * 0.058 - 0.16 + (tilt - 0.5) * 0.32,
      Math.sin(clock * 0.31) * 0.42,
    )
    const map = { cx: centerX - w * 0.5, cy: centerY - h * 0.5, spanX: w * 5, spanY: h * 6, u: 0, v: 0 }
    if (clock - gasFrame > 0.066) {
      volume.render(pose, map, 1, 1)
      gasFrame = clock
    }
    const crop = volume.align(map, 1)
    if (crop)
      gas.style.transform = `translate(${crop.x}px,${crop.y}px) scale(${crop.width / w},${crop.height / h})`
    screen.clear()
    for (let i = 0; i < field.length; i++) {
      if (small && i >= 1690) break
      const star = field[i]!
      projectPoint(pose, star.x, star.y, star.z * 0.088, star.drift, spot)
      const px = centerX + spot.x + star.z * (tilt - 0.5) * force * 19
      const py = centerY + spot.y + star.z * (touch - 0.5) * force * 19
      const sparkle = star.level >= 2 ? Math.sin(clock * 2.1 + i * 17.38) * 0.24 : 0
      screen.dot(px, py, star.level, star.light + sparkle)
    }
    screen.flush()
    ctx!.setTransform(screen.scale, 0, 0, screen.scale, 0, 0)
    trails.draw(ctx!, pose, map, w, h, 1, clock, 0.89)
    if (!still) handle = requestAnimationFrame(paint)
  }
  function restart() {
    cancelAnimationFrame(handle)
    if (visible && !document.hidden) handle = requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(
      2,
      window.devicePixelRatio || 1,
      Math.sqrt((still ? 1_000_000 : 530_000) / (w * h)),
    )
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    screen = new Ink(canvas, dpr)
    volume.resize(w, h, 38600)
    gasFrame = -10
    restart()
  })
  const disconnect = observeCanvas(canvas, (active) => {
    visible = active
    restart()
  })
  const hero = canvas.closest<HTMLElement>('.hero')
  function move(event: PointerEvent) {
    if (still) return
    const box = canvas.getBoundingClientRect()
    pointerX = Math.min(1, Math.max(0, (event.clientX - box.x) / box.width))
    pointerY = Math.min(1, Math.max(0, (event.clientY - box.y) / box.height))
    target = event.clientX >= box.x ? 1 : 0
  }
  function release() {
    pointerX = pointerY = 0.5
    target = 0
  }
  hero?.addEventListener('pointermove', move, { passive: true })
  hero?.addEventListener('pointerleave', release)
  resize.observe(canvas)
  return () => {
    volume.dispose()
    resize.disconnect()
    disconnect()
    cancelAnimationFrame(handle)
    hero?.removeEventListener('pointermove', move)
    hero?.removeEventListener('pointerleave', release)
  }
}
