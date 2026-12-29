import { useCalm } from './motion'
import { motion } from 'framer-motion'
import { useId } from 'react'
export function Radar({ labels, values }: { labels: string[]; values: number[] }) {
  const id = useId()
  const calm = useCalm()
  const transition = calm ? { duration: 0 } : { duration: 0.54, ease: [0.2, 0.75, 0.27, 1] as const }
  const axis = (i: number, v: number) => {
    const a = (i * 2 * Math.PI) / values.length
    return [120 + Math.sin(a) * v, 112 - Math.cos(a) * v] as const
  }
  const points = (scores: number[]) => scores.map((v, i) => axis(i, 0.95 * v).join(',')).join(' ')
  return (
    <div className="radar">
      <svg
        viewBox="0 0 240 224"
        role="img"
        aria-label={labels.map((x, i) => x + ' ' + values[i]).join(', ')}
      >
        <defs>
          <linearGradient id={id} x1={0} x2={1} y1={0} y2={1}>
            <stop stopColor="#8262fa" stopOpacity=".56" />
            <stop offset="1" stopColor="#57c6fe" stopOpacity=".16" />
          </linearGradient>
        </defs>
        {[25, 50, 75, 100].map((n) => (
          <polygon key={n} points={points(values.map(() => n))} stroke="var(--line)" fill="none" />
        ))}
        {values.map((_, i) => (
          <line
            key={i}
            x1={120}
            y1={112}
            x2={axis(i, 95)[0]}
            y2={axis(i, 95)[1]}
            stroke="var(--line)"
          />
        ))}
        <motion.polygon
          initial={calm ? false : { points: points(values.map(() => 0)) }}
          animate={{ points: points(values) }}
          transition={transition}
          stroke="var(--accent-ink)"
          fill={'url(#' + id + ')'}
          strokeLinejoin="round"
          strokeWidth={2.5}
        />
        {values.map((v, i) => (
          <motion.circle
            key={i}
            initial={calm ? false : { cx: 120, cy: 112 }}
            animate={{ cx: axis(i, v * 0.95)[0], cy: axis(i, v * 0.95)[1] }}
            transition={transition}
            r={4}
            fill="var(--paper)"
            stroke="var(--accent-ink)"
            strokeWidth={2}
          />
        ))}
      </svg>
      <div className="radar-values">
        {labels.map((label, i) => (
          <div key={label} className="row spread">
            <span>{label}</span>
            <b>{values[i]}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
