import { useCalm } from './motion'
import type { CitizenPersona } from '@hamomo/shared'
import { flow } from './flow'
import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useCopy } from '../i18n'

export function portraitIndex(person: CitizenPersona) {
  if (person.age >= 63) return 6
  const i = (person.nameIndex + person.surnameIndex * 5) % 8
  return i >= 6 ? i + 1 : i
}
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

export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null)
  const still = useCalm()
  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !window.ResizeObserver) return
    return flow(canvas, Boolean(still))
  }, [still])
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
        <p>
          {t('taglineLead', { n })}
          <span>{t(count === 1 ? 'taglineEndOne' : 'taglineEnd', { n })}</span>
        </p>
        <button className="text-action" onClick={onExplore}>
          {t('explore')} <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  )
}
