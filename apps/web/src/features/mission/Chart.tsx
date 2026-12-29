import { memo, useId, useState } from 'react'
import { Activity, TriangleAlert } from 'lucide-react'
import type { LoadMetrics } from '@hamomo/shared'
import { useCopy } from '../../i18n'

const series = ['qps', 'p95Ms', 'throughputKBps', 'errorRate'] as const
type Key = (typeof series)[number]
const colors = { qps: '#53dab7', p95Ms: '#b89dff', throughputKBps: '#67bfff', errorRate: '#ff858e' }
const units = { qps: 'QPS', p95Ms: 'ms', throughputKBps: 'KB/s', errorRate: '%' }
const toDisplay = (m: LoadMetrics, key: Key) =>
  key === 'errorRate' ? Number((m[key] * 100).toFixed(1)) : m[key]
export const Telemetry = memo(function Telemetry({
  metrics,
  brokenAt,
}: {
  metrics: LoadMetrics[]
  brokenAt?: number
}) {
  const { t } = useCopy()
  const id = useId()
  const [hover, setHover] = useState<number>()
  const [hidden, setHidden] = useState<Key[]>([])
  const disabled = new Set(hidden)
  const n = metrics.length
  const position = Math.max(0, Math.min(hover ?? n - 1, n - 1))
  const tick = metrics[position]
  const length = Math.max(n - 1, 8)
  const x = (i: number) => (600 * i) / length
  function toggle(key: Key) {
    setHidden(
      hidden.includes(key)
        ? hidden.filter((k) => k !== key)
        : hidden.length === 3
          ? []
          : [...hidden, key],
    )
  }
  return (
    <section className="telemetry panel">
      <div className="row spread flex-wrap">
        <h2 className="row">
          <Activity size={20} />
          {t('telemetry')}
        </h2>
        {tick && (
          <span>
            {tick.phase && t(tick.phase)} · {tick.second}s
          </span>
        )}
      </div>
      <div className="series">
        {series.map((key) => (
          <button key={key} aria-pressed={!disabled.has(key)} onClick={() => toggle(key)}>
            <span>
              <i style={{ background: colors[key] }} />
              {t(key)}
            </span>
            <b>
              {tick ? toDisplay(tick, key) : '—'} <small>{units[key]}</small>
            </b>
          </button>
        ))}
      </div>
      {tick ? (
        <div className="plot">
          <svg viewBox="0 0 600 180" aria-hidden preserveAspectRatio="none">
            {[0, 1, 2, 3, 4].map((i) => (
              <line
                key={i}
                x1={0}
                x2={600}
                y1={10 + i * 40}
                y2={10 + i * 40}
                stroke="#ffffff1a"
                strokeDasharray="3 4"
              />
            ))}
            {series
              .filter((k) => !disabled.has(k))
              .map((key) => {
                const max = Math.max(key === 'errorRate' ? 0.1 : 1, ...metrics.map((m) => m[key]))
                const y = (m: LoadMetrics) => 170 - (m[key] / max) * 148
                const path = metrics
                  .map((m, i) => {
                    if (!i) return 'M0 ' + y(m)
                    const middle = x(i - 0.5)
                    return (
                      'C' +
                      middle +
                      ' ' +
                      y(metrics[i - 1]!) +
                      ' ' +
                      middle +
                      ' ' +
                      y(m) +
                      ' ' +
                      x(i) +
                      ' ' +
                      y(m)
                    )
                  })
                  .join(' ')
                return (
                  <g key={key}>
                    <defs>
                      <linearGradient id={id + key} x1="0" y1="0" x2="0" y2="1">
                        <stop stopColor={colors[key]} stopOpacity=".20" />
                        <stop offset="1" stopColor={colors[key]} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={path + ' L' + x(n - 1) + ' 170 H0 Z'} fill={'url(#' + id + key + ')'} />
                    <path
                      d={path}
                      fill="none"
                      stroke={colors[key]}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                    />
                    <circle
                      cx={x(position)}
                      cy={y(tick)}
                      r="3.5"
                      fill={colors[key]}
                      stroke="#211e36"
                      strokeWidth="1.5"
                    />
                  </g>
                )
              })}
            <line
              x1={x(position)}
              x2={x(position)}
              y1={4}
              y2={173}
              stroke="#ffffff66"
              strokeDasharray="4 3"
            />
          </svg>
          <input
            type="range"
            min="0"
            max={Math.max(0, n - 1)}
            value={position}
            aria-label={t('telemetry')}
            aria-valuetext={tick.second + 's'}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              setHover(Math.round(((e.clientX - rect.x) / rect.width) * length))
            }}
            onChange={(e) => setHover(e.target.valueAsNumber)}
            onPointerLeave={() => setHover(undefined)}
            onBlur={() => setHover(undefined)}
          />
          <div className="row spread">
            <span>{metrics[0]!.second}s</span>
            <span>{t('seconds', { n: tick.second })}</span>
            <span>{metrics.at(-1)!.second}s</span>
          </div>
        </div>
      ) : (
        <div className="telemetry-wait">{t('waiting')}</div>
      )}
      <small>{t('scaleNote')}</small>
      {tick && (
        <div className="telemetry-more">
          <span>
            {t('usersModeled')} <b>{tick.activeVUs}</b>
          </span>
          {tick.workers !== undefined && (
            <span>
              {t('workers')} <b>{tick.workers}</b>
            </span>
          )}
          <span>
            P50 <b>{tick.p50Ms} ms</b>
          </span>
          <span>
            P99 <b>{tick.p99Ms} ms</b>
          </span>
          <span>
            {t('saturation')} <b>{tick.bandwidthUtilizationPct}%</b>
          </span>
          {tick.modeledP95Ms !== undefined && (
            <span>
              {t('modeledP95')} <b>{tick.modeledP95Ms} ms</b>
            </span>
          )}
        </div>
      )}
      {brokenAt !== undefined && (
        <div className="row threshold">
          <TriangleAlert size={15} />
          {t('breaking', { n: brokenAt })}
        </div>
      )}
    </section>
  )
})
