import { observeCanvas } from './motion'
import { seeded } from '@hamomo/shared'
import { Ink } from './ink'

// A smaller independent preview. It uses the same logarithmic orbit as the
// interactive map, without loading the directory, controls or 10,000 profiles.
export function flow(canvas: HTMLCanvasElement, gas: HTMLImageElement, still: boolean) {
  if (!canvas.getContext('2d', { willReadFrequently: true })) return
  const rand = seeded(4231)
  const field = Array.from({ length: 2700 }, (_, i) => {
    const r = rand() ** 0.72
    const a =
      ((i % 3) * 2 * Math.PI) / 3 +
      4.65 * Math.log(1 + 3 * r) +
      (rand() - 0.5) * (i % 5 === 0 ? 6.28 : 0.55)
    const power = rand()
    return {
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      z: rand() - 0.5,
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
    const turn = clock * 0.043,
      angle = small ? -0.82 : -0.32
    const co = Math.cos(turn),
      si = Math.sin(turn),
      c = Math.cos(angle),
      s = Math.sin(angle)
    const stretch = (small ? 0.57 : 0.55) + (touch - 0.5) * 0.08
    const scale = (radius * 2) / 512
    gas.style.transform = `translate3d(${centerX - 256}px,${centerY - 256}px,0) rotate(${angle}rad) scale(${scale},${scale * stretch}) rotate(${turn}rad)`
    screen.clear()
    for (let i = 0; i < field.length; i++) {
      if (small && i % 2 === 1) continue
      const star = field[i]!
      const x = (star.x * co - star.y * si) * radius
      const y = (star.y * co + star.x * si) * radius * stretch + star.z * 18
      const px = centerX + c * x - s * y + star.z * (tilt - 0.5) * force * 19
      const py = centerY + s * x + c * y + star.z * (touch - 0.5) * force * 19
      const sparkle = star.level >= 2 ? Math.sin(clock * 2.1 + i * 17.38) * 0.24 : 0
      screen.dot(px, py, star.level, star.light + sparkle)
    }
    screen.flush()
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
    resize.disconnect()
    disconnect()
    cancelAnimationFrame(handle)
    hero?.removeEventListener('pointermove', move)
    hero?.removeEventListener('pointerleave', release)
  }
}
