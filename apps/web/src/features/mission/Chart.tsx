import { memo, useEffect, useRef, useState } from 'react'
import { Activity, TriangleAlert } from 'lucide-react'
import type { LoadMetrics } from '@hamomo/shared'
import { useCopy } from '../../i18n'

import { useCalm } from '../../design/motion'
import { colors, series, scope, type Series as Key } from './scope'

function Waveform({
  metrics,
  position,
  hidden,
}: {
  metrics: LoadMetrics[]
  position: number
  hidden: Key[]
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof scope>>(undefined)
  const calm = useCalm()
  useEffect(() => {
    if (!ref.current || !window.ResizeObserver) return
    const chart = scope(ref.current, calm)
    engine.current = chart
    return () => {
      chart.dispose()
      engine.current = undefined
    }
  }, [calm])
  useEffect(() => {
    engine.current?.update(metrics, position, hidden)
  }, [metrics, position, hidden, calm])
  return <canvas ref={ref} aria-hidden />
}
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
  const [hover, setHover] = useState<number>()
  const [hidden, setHidden] = useState<Key[]>([])
  const disabled = new Set(hidden)
  const n = metrics.length
  const position = Math.max(0, Math.min(hover ?? n - 1, n - 1))
  const tick = metrics[position]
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
              <i style={{ background: colors[key], color: colors[key] }} />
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
          <Waveform metrics={metrics} position={position} hidden={hidden} />
          <input
            type="range"
            min="0"
            max={Math.max(0, n - 1)}
            value={position}
            aria-label={t('telemetry')}
            aria-valuetext={tick.second + 's'}
            onPointerMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect()
              setHover(Math.round(((e.clientX - rect.x - 10) / (rect.width - 20)) * (n - 1)))
            }}
            onChange={(e) => setHover(e.target.valueAsNumber)}
            onPointerLeave={() => setHover(undefined)}
            onBlur={() => setHover(undefined)}
          />
          <div className="row spread">
            <span>{metrics[0]!.second}s</span>
            <span>{hover !== undefined ? t('seconds', { n: tick.second }) : ''}</span>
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
