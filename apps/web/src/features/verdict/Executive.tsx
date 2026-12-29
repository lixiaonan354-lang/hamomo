import { useCalm } from '../../design/motion'
import { useLayoutEffect, useId, useRef, type ReactNode } from 'react'
import { animate, motion, useMotionValue } from 'framer-motion'
import { Activity, ArrowDown, ArrowUp, FlaskConical, UsersRound, Zap } from 'lucide-react'
import { bestStyle, coverage, describe, type Projection, type ReportSnapshot } from '@hamomo/shared'
import { GlassSurface } from '../../design/primitives'
import { useVerdict } from './language'

function Tally({ value }: { value: number }) {
  const calm = useCalm()
  const current = useMotionValue(value)
  const text = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const write = (n: number) => {
      if (text.current) text.current.textContent = String(Math.round(n))
    }
    if (calm) {
      current.set(value)
      write(value)
      return
    }
    const from = current.get()
    write(from)
    const stop = animate(current, value, {
      duration: 0.52,
      ease: [0.15, 0.76, 0.3, 1],
      onUpdate: write,
    })
    return () => stop.stop()
  }, [calm, current, value])
  return <span ref={text}>{value}</span>
}

const ticks = Array.from({ length: 61 }, (_, i) => i)
function Gauge({ projection: p, baseline: b }: { projection: Projection; baseline: Projection }) {
  const id = useId()
  const { t } = useVerdict()
  const calm = useCalm()
  return (
    <div className="gauge-card">
      <div className="gauge-arc">
        <svg aria-hidden viewBox="0 0 260 210">
          <defs>
            <linearGradient id={id} x1={0} y1={1} x2={1} y2={1}>
              <stop stopColor="#47e2f2" />
              <stop offset=".48" stopColor="#ae91ff" />
              <stop offset="1" stopColor="#ffacd6" />
            </linearGradient>
            <filter id={id + 'g'} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>
          <g stroke="#f9f8ff" opacity=".48" strokeWidth="1.25">
            {ticks.map((i) => (
              <path
                key={i}
                transform={'rotate(' + (-120 + i * 4) + ' 130 123)'}
                d={i % 5 === 0 ? 'M130 7V17' : 'M130 10V15'}
              />
            ))}
          </g>
          <g fill="none" strokeLinecap="round" strokeWidth="11">
            <path d="M48.6 170A94 94 0 1 1 211.4 170" stroke="#ffffff20" />
            {[true, false].map((glow) => (
              <motion.path
                key={String(glow)}
                d="M48.6 170A94 94 0 1 1 211.4 170"
                stroke={'url(#' + id + ')'}
                filter={glow ? 'url(#' + id + 'g)' : undefined}
                initial={calm ? false : { pathLength: 0 }}
                animate={{ pathLength: p.readiness / 100 }}
                transition={{ duration: calm ? 0 : 0.68, ease: [0.22, 0.8, 0.25, 1] }}
              />
            ))}
          </g>
        </svg>
        <div className="gauge-reading">
          <span>{t('launchReadiness')}</span>
          <strong aria-label={t('launchReadiness') + ' ' + p.readiness}>
            <Tally value={p.readiness} />
          </strong>
          <span className={'launch-state ' + p.status}>{t(p.status)}</span>
        </div>
      </div>
      <span className="gauge-delta">
        {p.applied
          ? t('baseline') + ' ' + b.readiness + ' · +' + (p.readiness - b.readiness) + ' ' + t('points')
          : t('balance')}
      </span>
    </div>
  )
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="row spread">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function Executive({
  s,
  projection: p,
  baseline: b,
}: {
  s: ReportSnapshot
  projection: Projection
  baseline: Projection
}) {
  const { t, locale } = useVerdict()
  const style = bestStyle(s)
  const c = coverage(s)
  const nps = s.experience?.overall.nps
  const format = (n: number, unit = '') => (c.hasTraffic ? n.toLocaleString(locale) + unit : '—')
  return (
    <div className="executive">
      <GlassSurface className="panel split-score engineering-health">
        <div className="row spread">
          <h2 className="row">
            <Activity size={20} />
            {t('engineeringHealth')}
          </h2>
          <span>50%</span>
        </div>
        <div className="row score-number">
          <strong>
            <Tally value={p.engineering} />
          </strong>
          <small>/ 100</small>
          {p.applied > 0 && <span className="pill green">+{p.engineering - b.engineering}</span>}
        </div>
        <dl>
          <Stat label={t(c.http ? 'passRate' : 'squadPass')}>
            {c.passRate === undefined ? '—' : c.passRate + '%'}
          </Stat>
          <Stat label={t('findings')}>{s.bugs.length}</Stat>
          <Stat label={t('peakP95')}>{format(s.peak.p95Ms, ' ms')}</Stat>
          <Stat label={t('peakQps')}>{format(s.peak.qps)}</Stat>
          <Stat label={t('peakBytes')}>{format(s.peak.throughputKBps, ' KB/s')}</Stat>
        </dl>
      </GlassSurface>
      <Gauge baseline={b} projection={p} />
      <GlassSurface className="panel split-score human-health">
        <div className="row spread">
          <h2 className="row">
            <UsersRound size={20} />
            {t(c.uxChecks ? 'observedExperience' : 'crowdVerdict')}
          </h2>
          <span>50%</span>
        </div>
        <div className="row score-number">
          <strong>
            <Tally value={p.crowd} />
          </strong>
          <small>/ 100</small>
          {p.applied > 0 && <span className="pill green">+{p.crowd - b.crowd}</span>}
        </div>
        {c.uxChecks ? (
          <dl>
            <Stat label={t('checkSpeed')}>
              {c.uxChecks.timely}/{c.completed}
            </Stat>
            <Stat label={t('checkStable')}>
              {c.uxChecks.stable}/{c.completed}
            </Stat>
            <Stat label={t('checkTask')}>
              {c.uxChecks.responsive}/{c.completed}
            </Stat>
            <Stat label={t('checkClear')}>
              {c.uxChecks.clear}/{c.completed}
            </Stat>
            <Stat label={t('changedUI')}>
              {c.changes}/{c.completed}
            </Stat>
          </dl>
        ) : (
          <dl>
            <Stat label={t('retention')}>{p.scores.retention}%</Stat>
            <Stat label={t('modeledNps')}>{nps === undefined ? '—' : (nps > 0 ? '+' : '') + nps}</Stat>
            <Stat label={t('smoothness')}>{p.scores.smoothness}</Stat>
            <Stat label={t('aesthetics')}>{p.scores.aesthetics}</Stat>
            <Stat label={t('topStyle')}>{style ? describe(style, locale) : '—'}</Stat>
          </dl>
        )}
      </GlassSurface>
    </div>
  )
}

export function Simulator({
  measured,
  projection: p,
  quick,
  reset,
  remaining,
}: {
  projection: Projection
  measured: boolean
  quick: () => void
  reset: () => void
  remaining: number
}) {
  const { t } = useVerdict()
  return (
    <GlassSurface className="simulator panel">
      <div className="row spread flex-wrap">
        <h2 className="row">
          <FlaskConical size={20} />
          {t('simulator')}{' '}
          <span className="pill">
            {t('simulatedCount')} · {p.applied}
          </span>
        </h2>
        <div className="row flex-wrap">
          <button className="btn" onClick={reset} disabled={!p.applied}>
            {t('reset')}
          </button>
          <button className="btn primary quick-wins" onClick={quick} disabled={!remaining}>
            <Zap size={16} />
            {t('simulateQuick')}
          </button>
        </div>
      </div>
      <dl className="impact-list">
        {(
          [
            ['retentionLift', p.retentionLift, t('percentagePoints')],
            ['smoothness', p.smoothnessLift, t('points')],
            ['aesthetics', p.aestheticsLift, t('points')],
            ['faster', p.savedMs, 'ms'],
          ] as const
        ).map(([key, n, unit]) => {
          const Arrow = key === 'faster' ? ArrowDown : ArrowUp
          return (
            <div key={key}>
              <dt>{t(key)}</dt>
              <dd className={'row ' + (n ? 'positive' : '')}>
                <Arrow size={17} />
                <Tally value={n} />
                <small>{unit}</small>
              </dd>
            </div>
          )
        })}
      </dl>
      <div className="row spread model-note">
        <small>{t('forecastNote')}</small>
        <details>
          <summary>{t('assumptions')}</summary>
          <p>{t(measured ? 'rubric' : 'methodology')}</p>
          <small>
            {t('betaReady')} ≥ {p.cutoffs.beta} · {t('launchReady')} ≥ {p.cutoffs.launch}
          </small>
        </details>
      </div>
    </GlassSurface>
  )
}
