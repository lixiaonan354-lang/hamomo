import { observeCanvas } from './motion'
import { seeded } from '@hamomo/shared'
import { Ink } from './ink'

// Filaments, sparks and drifting particles share one analytic pair of surfaces.
export function flow(canvas: HTMLCanvasElement, still: boolean) {
  if (!canvas.getContext('2d', { willReadFrequently: true })) return
  const rand = seeded(4231)
  const specks = Array.from({ length: 680 }, (_, index) => ({
    x: rand(),
    z: rand(),
    layer: index % 2,
    level: index % 77 === 0 ? 8 : Math.floor(rand() ** 3 * 6) + 2,
    dy: (rand() - 0.5) * rand() ** 1.6,
    phase: rand() * Math.PI * 2,
  }))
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
    field = 0,
    target = 0
  function paint(now: number) {
    if (!visible || !screen || !w || !h || document.hidden) return
    const dt = Math.max(0, Math.min(40, now - last)) * 0.001
    last = now
    if (!still) {
      clock += dt
      const ease = 1 - Math.exp(-dt * 6)
      tilt += (pointerX - tilt) * ease
      touch += (pointerY - touch) * ease
      field += (target - field) * ease
    }
    screen.clear()
    const swell = Math.sin(clock * 0.57) * 0.28 + (tilt - 0.5) * 0.57
    const roll = Math.cos(clock * 0.4) * 0.96
    const height = (t: number, z: number, k: number) => {
      const depth = z - 0.5
      const phase = t * 8.7 - 1.1 + k * 1.43 - 0.65 * roll + depth * (2.7 - k * 0.9) + swell
      const distance = (t - tilt) * 6
      const pull = (field * (touch - 0.5) * 0.28) / (1 + distance * distance)
      return (
        h *
        (0.53 +
          0.177 * Math.sin(phase) +
          depth * 0.29 +
          0.085 * Math.sin(t * 14.1 + z * 3.1 + k + swell * 2) -
          k * 0.035 +
          pull)
      )
    }
    const small = w < 430
    const columns = Math.ceil(w / (small ? 4.4 : 4.9))
    const rows = small ? 12 : 22
    const fade = small ? 0.8 : 1
    for (let k = 0; k < 2; k++) {
      for (let row = 0; row < rows; row++) {
        const z = row / (rows - 1),
          depth = z * z
        const shift = (clock * (1 + z * 0.44) * 2.6 + row * 0.27) % 1
        const front = ((clock * 0.16 + 0.14 * z + k * 0.48) % 1.45) - 0.22
        if (row % 4 === 0) {
          const step = 1.15 / screen.scale
          for (let x = 0; x < w; x += step) {
            const t = x / w
            screen.dot(x, height(t, z, k), 0, (k ? 0.083 : 0.11) * fade)
          }
        }
        for (let col = 0; col < columns; col++) {
          const t = (col + shift) / columns
          const x = t * w,
            y = height(t, z, k)
          const dist = (t - front) * 12
          const light = 1 / (1 + dist * dist)
          const level = Math.min(
            4,
            Math.floor(
              1.4 + depth * 2.2 + 0.9 * Math.sin(t * 11.1 + z * 1.7 - clock * 0.87 + k) + light * 0.78,
            ),
          )
          screen.dot(x, y, level, (0.37 + depth * 0.36 + light * 0.21) * fade)
        }
      }
    }
    for (let j = 0; j < specks.length; j++) {
      if (small && j % 3 === 0) continue
      const p = specks[j]!
      const t = (p.x + clock * 0.017 * (1 + p.z)) % 1
      const y = height(t, p.z, p.layer) + p.dy * h + Math.sin(clock * 0.7 + p.phase) * 3
      const alpha = 0.39 + 0.3 * Math.cos(p.phase + clock * 1.15)
      screen.dot(t * w, y, small && p.level > 5 ? p.level - 2 : p.level, alpha * fade)
    }
    for (let i = 0; i < (small ? 4 : 11); i++) {
      const z = (i * 0.618) % 1,
        k = i % 2
      for (let n = 0; n <= 7; n++) {
        const x = ((i * 0.372 + clock * (0.073 + 0.029 * z)) % 1) * w - n * 2.1
        if (x < 0) break
        screen.dot(x, height(x / w, z, k), n === 0 ? 6 : n < 3 ? 3 : 2, (1 - n / 8) * 0.65)
      }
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
