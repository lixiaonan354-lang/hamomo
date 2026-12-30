import './hero.css'
import { useCalm } from './motion'
import { flow } from './flow'
import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useCopy } from '../i18n'

export { portraitIndex } from './portraits'
export function Avatar({ index, size = 40 }: { index: number; size?: number }) {
  const columns = index >= 9 ? 6 : 3
  const tile = index >= 9 ? index - 9 : index
  const step = 100 / (columns - 1)
  return (
    <span
      className={index >= 9 ? 'avatar community-face' : 'avatar'}
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundPosition: (tile % columns) * step + '% ' + Math.floor(tile / columns) * step + '%',
      }}
    />
  )
}

export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  const gas = useRef<HTMLCanvasElement>(null)
  const still = useCalm()
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !gas.current || !window.ResizeObserver) return
    return flow(canvas, gas.current, Boolean(still))
  }, [still])
  return (
    <>
      <canvas className="portal-nebula" ref={gas} aria-hidden />
      <canvas ref={ref} className="wave" aria-hidden />
    </>
  )
}
const portraits = [
  [4, 20, 64, 39],
  [0, 37, 35, 55],
  [6, 62, 78, 38],
  [3, 77, 27, 48],
  [1, 90, 54, 35],
] as const
export function Hero({
  count,
  onExplore,
  portrait,
}: {
  count: number
  onExplore: () => void
  portrait?: (i: number, child: ReactNode) => ReactNode
}) {
  const { locale, t } = useCopy()
  const n = count.toLocaleString(locale)
  return (
    <section className="hero portal-hero">
      <div className="hero-art">
        <button type="button" className="hero-entry" aria-label={t('mapTitle')} onClick={onExplore}>
          <span className="hero-clip">
            <Wave />
          </span>
        </button>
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
        <p>
          {t('taglineLead', { n })}
          <span>{t(count === 1 ? 'taglineEndOne' : 'taglineEnd', { n })}</span>
        </p>
        <button className="text-action" onClick={onExplore}>
          {t('viewUniverse')} <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  )
}
