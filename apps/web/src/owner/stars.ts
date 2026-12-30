// Decorative sky only. The directory of 10,000 people is loaded after sign-in.
function glint(color: string) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const ink = sprite.getContext('2d')!
  const bloom = ink.createRadialGradient(32, 32, 0, 32, 32, 32)
  bloom.addColorStop(0, 'white')
  bloom.addColorStop(0.06, '#fff')
  bloom.addColorStop(0.1, color)
  bloom.addColorStop(0.19, color + '58')
  bloom.addColorStop(0.45, color + '14')
  bloom.addColorStop(1, color + '00')
  ink.fillStyle = bloom
  ink.fillRect(0, 0, 64, 64)
  ink.fillStyle = color + '72'
  ink.fillRect(31, 10, 1.5, 44)
  ink.fillRect(10, 31, 44, 1.5)
  return sprite
}
export function galaxy(canvas: HTMLCanvasElement, dust: HTMLImageElement, still: boolean) {
  const ink = canvas.getContext('2d')
  if (!ink || typeof ResizeObserver === 'undefined') return
  const sky = canvas.parentElement!
  let seed = 72
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const colors = ['#a4ccff', '#ab99ff', '#ffb58c', '#ddd9ff'].map(glint)
  const fixed = Array.from({ length: 650 }, () => [random(), random(), random()] as const)
  const field = Array.from({ length: 1700 }, (_, i) => {
    const r = random() ** 0.72
    const t = (i % 3) * 2.094 + 4.65 * Math.log(1 + 3 * r) + (random() - 0.5) * (i % 6 ? 0.48 : 6.28)
    const power = random()
    return {
      x: Math.cos(t) * r,
      y: Math.sin(t) * r,
      z: random() - 0.5,
      power,
      sprite: colors[power > 0.975 ? i % 4 : i % 2]!,
    }
  })
  let elapsed = 0,
    tick = 0,
    last = 0,
    active = !still
  let w = 0,
    h = 0,
    cx = 0,
    cy = 0,
    r = 0,
    mobile = false
  const slope = -0.6,
    squash = 0.58
  const cos = Math.cos(slope),
    sin = Math.sin(slope)
  function draw(now: number) {
    if (!ink || !w || !h || document.hidden) return
    if (active) elapsed += Math.min((now - last) / 1000, 0.05)
    last = now
    const angle = elapsed * 0.025
    const co = Math.cos(angle),
      si = Math.sin(angle)
    const d = r / 500
    dust.style.transform = `translate3d(${cx - 500}px,${cy - 500}px,0) rotate(${slope}rad) scale(${d},${d * squash}) rotate(${angle}rad)`
    ink.clearRect(0, 0, w, h)
    ink.fillStyle = '#ced7ff'
    for (let i = 0; i < (mobile ? 220 : fixed.length); i++) {
      const [x, y, p] = fixed[i]!
      if (mobile ? y * h > cy + r * 0.77 : x * w < cx - r * 0.84) continue
      ink.globalAlpha = 0.1 + 0.56 * p
      ink.fillRect(x * w, y * h, 0.5 + p, 0.5 + p)
    }
    ink.globalCompositeOperation = 'lighter'
    for (let i = 0; i < (mobile ? 860 : field.length); i++) {
      const star = field[i]!
      const sx = (star.x * co - star.y * si) * r
      const sy = (star.y * co + star.x * si) * r * squash + star.z * r * 0.125
      const x = cx + sx * cos - sy * sin
      const y = cy + sx * sin + sy * cos
      const power = star.power
      if (power < 0.7) {
        ink.globalAlpha = 0.3 + 0.83 * power
        ink.fillRect(x, y, 1 + power, 1 + power)
      } else {
        const size = Math.min(1, r / 410 + 0.22) * (6 + 29 * power ** 34)
        ink.globalAlpha = 0.73 + Math.sin(i + elapsed * 1.35) * 0.24
        ink.drawImage(star.sprite, x - size * 0.5, y - size * 0.5, size, size)
      }
    }
    ink.globalCompositeOperation = 'source-over'
    ink.globalAlpha = 1
    if (active) tick = requestAnimationFrame(draw)
  }
  function refresh() {
    cancelAnimationFrame(tick)
    if (!document.hidden) tick = requestAnimationFrame(draw)
  }
  function resize() {
    w = sky.clientWidth
    h = sky.clientHeight
    const section = document.querySelector('section')!.getBoundingClientRect()
    const top = section.top - sky.getBoundingClientRect().top
    mobile = top > 130 && Math.abs(section.x + section.width / 2 - w / 2) < 3
    const header = document.querySelector('header')!.offsetHeight
    const space = w - section.right
    r = Math.max(
      0,
      mobile ? Math.min(w * 0.65, (top - header) * 0.679) : Math.min(space * 0.63, h * 0.7),
    )
    cx = mobile ? w * 0.5 : w - space * 0.435
    cy = mobile ? header + (top - header) * 0.45 : h * 0.486
    // Keep the whole orbit and its largest glints, leaving the form outside
    // the backing store. Observe the parent so cropping never triggers a resize loop.
    const left = mobile ? 0 : Math.max(0, Math.floor(cx - r * 0.94 - 20))
    const width = Math.max(1, w - left)
    const height = Math.max(1, mobile ? Math.min(h, Math.ceil(cy + r * 0.81 + 20)) : h)
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(1550000 / (width * height)))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.style.left = left + 'px'
    canvas.style.width = width + 'px'
    canvas.style.height = height + 'px'
    ink?.setTransform(scale, 0, 0, scale, -left * scale, 0)
    refresh()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(sky)
  observer.observe(document.querySelector('section')!)
  document.addEventListener('visibilitychange', refresh)
  return {
    get paused() {
      return !active
    },
    setPaused(value: boolean) {
      active = !value
      refresh()
    },
  }
}
