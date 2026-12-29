import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useCopy } from '../i18n'

export function Avatar({ index, size = 40 }: { index: number; size?: number }) {
  return (
    <span
      className="avatar"
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundPosition: (index % 3) * 50 + '% ' + Math.floor((index % 9) / 3) * 50 + '%',
      }}
    />
  )
}

// Draw the static ribbons at device resolution, then animate the portrait layer on the compositor.
function drawWave(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const { width, height } = canvas.getBoundingClientRect()
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = width * ratio
  canvas.height = height * ratio
  ctx.scale(ratio, ratio)
  let seed = 6849
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let layer = 0; layer < 3; layer++) {
    const gradient = ctx.createLinearGradient(0, 0, width, 0)
    const colors = [
      ['#9e8dff', '#5731fe', '#9760f6', '#ff927e'],
      ['#7ec0fd', '#497dfe', '#8b4fff', '#e694ff'],
      ['#eed0ff', '#a35add', '#ec75be', '#ffa652'],
    ][layer]!
    gradient.addColorStop(0, colors[0]!)
    gradient.addColorStop(0.4, colors[1]!)
    gradient.addColorStop(0.69, colors[2]!)
    gradient.addColorStop(1, colors[3]!)
    ctx.fillStyle = gradient
    ctx.strokeStyle = gradient
    const path = (t: number, z: number) => {
      const x = t * width
      const a = Math.sin(t * 8.4 + layer * 0.96 + z * 1.8 - 0.38)
      const y =
        height *
        (0.58 + 0.19 * a + 0.07 * Math.sin(t * 16 + z * 4 + layer * 2) + 0.16 * z - 0.06 * layer)
      return { x, y }
    }
    for (let i = 0; i < 14; i++) {
      const z = i / 13
      ctx.globalAlpha = 0.13
      ctx.lineWidth = i % 4 === 0 ? 0.92 : 0.48
      ctx.beginPath()
      for (let j = 0; j <= 180; j++) {
        const { x, y } = path(j / 180, z)
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    for (let i = 0; i < 4300; i++) {
      const t = random(),
        z = random()
      const { x, y } = path(t, z)
      const spread = Math.pow(random(), 4) * (random() - 0.5) * height
      const r = 0.24 + Math.pow(random(), 3) * (i % 21 ? 1 : 2.75)
      ctx.globalAlpha = 0.17 + random() * 0.58
      ctx.beginPath()
      ctx.arc(x, y + spread + random() * 16 - 8, r, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
}
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !window.ResizeObserver) return
    const watch = new ResizeObserver(() => drawWave(canvas))
    watch.observe(canvas)
    return () => watch.disconnect()
  }, [])
  return <canvas ref={ref} className="wave" aria-hidden />
}

const portraits = [
  [4, 22, 55, 46],
  [0, 41, 31, 68],
  [6, 56, 66, 44],
  [3, 72, 39, 57],
  [1, 88, 62, 39],
] as const
export function Hero({
  onExplore,
  portrait,
}: {
  onExplore: () => void
  portrait?: (i: number, child: ReactNode) => ReactNode
}) {
  const { t } = useCopy()
  return (
    <section className="hero">
      <div className="hero-art">
        <Wave />
        {portraits.map(([index, x, y, size], i) => (
          <span
            key={index}
            className="portrait"
            style={{ left: x + '%', top: y + '%', animationDelay: -i * 1.3 + 's' }}
          >
            {portrait?.(index, <Avatar index={index} size={size} />) ?? (
              <Avatar index={index} size={size} />
            )}
          </span>
        ))}
      </div>
      <div className="hero-content">
        <h1>{t('launch')}</h1>
        <p>{t('tagline')}</p>
        <button className="text-action" onClick={onExplore}>
          {t('explore')} <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  )
}
