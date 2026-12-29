import { seeded } from '@hamomo/shared'

// A pair of sampled wave surfaces with drifting tracers. Each row follows the
// same analytic surface as its particles, so the filaments never detach.
export function flow(canvas: HTMLCanvasElement, still: boolean) {
  const context = canvas.getContext('2d')
  if (!context) return
  const ctx = context
  const rand = seeded(4231)
  const specks = Array.from({ length: 730 }, () => ({
    x: rand(),
    z: rand(),
    layer: rand() > 0.5 ? 1 : 0,
    r: rand() ** 3 * 2.6 + 0.55,
    dy: (rand() - 0.5) * rand() ** 1.6,
    phase: rand() * Math.PI * 2,
  }))
  let w = 0,
    h = 0,
    visible = true,
    handle = 0,
    last = 0,
    clock = 0
  let pointer = 0.5,
    tilt = 0.5
  const gradients: CanvasGradient[] = []
  function paint(now: number) {
    if (!visible || !w || !h || document.hidden) return
    const dt = Math.max(0, Math.min(40, now - last)) * 0.001
    last = now
    if (!still) {
      clock += dt
      tilt += (pointer - tilt) * (1 - Math.exp(-dt * 5))
    }
    ctx.clearRect(0, 0, w, h)
    const swell = Math.sin(clock * 0.57) * 0.28 + (tilt - 0.5) * 0.53
    const roll = Math.cos(clock * 0.35) * 0.92
    function height(t: number, z: number, k: number) {
      const depth = z - 0.5
      const phase = t * 8.7 - 1.1 + k * 1.43 - 0.65 * roll + depth * (2.7 - k * 0.9) + swell
      return (
        h *
        (0.54 +
          0.174 * Math.sin(phase) +
          depth * 0.29 +
          0.085 * Math.sin(t * 14.1 + z * 3.1 + k + swell * 2) -
          k * 0.035)
      )
    }
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = ctx.strokeStyle = gradients[k]!
      const cols = Math.ceil(w / 5),
        rows = w < 440 ? 14 : 23
      for (let row = 0; row < rows; row++) {
        const z = row / (rows - 1),
          depth = Math.pow(z, 2)
        if (row % 3 === 0) {
          ctx.beginPath()
          for (let i = 0; i <= 100; i++) ctx.lineTo((i * w) / 100, height(i / 100, z, k))
          ctx.globalAlpha = k ? 0.14 : 0.19
          ctx.lineWidth = 0.84
          ctx.stroke()
        }
        const shift = (clock * (1 + z * 0.44) * 2.2 + row * 0.27) % 1
        ctx.globalAlpha = 0.35 + depth * 0.38
        ctx.beginPath()
        for (let col = 0; col < cols; col++) {
          const t = (col + shift) / cols
          const x = t * w,
            y = height(t, z, k)
          const r = 0.54 + 0.54 * depth + 0.28 * Math.sin(t * 11.1 + z * 1.7 - clock * 0.87 + k)
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, 6.284)
        }
        ctx.fill()
      }
      for (const p of specks) {
        if (p.layer !== k) continue
        const t = (p.x + clock * 0.017 * (1 + p.z)) % 1
        const y = height(t, p.z, k) + p.dy * h + Math.sin(clock * 0.7 + p.phase) * 3
        const x = t * w
        ctx.globalAlpha = 0.38 + 0.28 * Math.cos(p.phase + clock * 1.15)
        ctx.beginPath()
        ctx.arc(x, y, p.r, 0, 6.284)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
    if (!still) handle = requestAnimationFrame(paint)
  }
  function restart() {
    cancelAnimationFrame(handle)
    if (visible && !document.hidden) handle = requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    gradients.length = 0
    for (const colors of [
      ['#82bfff', '#4568f7', '#9365fa', '#f975b4', '#ffa267'],
      ['#bd9bff', '#8851fc', '#6d55fa', '#c56af5', '#ff9664'],
    ]) {
      const gradient = ctx.createLinearGradient(0, 0, w, 0)
      colors.forEach((v, i) => gradient.addColorStop(i / 4, v))
      gradients.push(gradient)
    }
    restart()
  })
  const intersection = new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false
    restart()
  })
  function move(event: PointerEvent) {
    pointer = event.clientX / window.innerWidth
  }
  window.addEventListener('pointermove', move, { passive: true })
  document.addEventListener('visibilitychange', restart)
  resize.observe(canvas)
  intersection.observe(canvas)
  return () => {
    resize.disconnect()
    intersection.disconnect()
    cancelAnimationFrame(handle)
    window.removeEventListener('pointermove', move)
    document.removeEventListener('visibilitychange', restart)
  }
}
