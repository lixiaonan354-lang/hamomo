import { useState, useEffect } from 'react'
import { Clock3, Radio } from 'lucide-react'
import { totalSeconds, type ReportSnapshot } from '@hamomo/shared'
import { GlassSurface } from '../../design/primitives'
import { useCopy } from '../../i18n'
import './observations.css'
function Remaining({ until }: { until: number }) {
  const { t } = useCopy()
  const [now, tick] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => tick(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const n = Math.ceil((until - now) / 1000)
  return (
    <small className="row">
      <Clock3 size={14} />
      {n > 0 ? t('waitingNext', { n }) : t('watchPending')}
    </small>
  )
}
export function Observations({ s }: { s: ReportSnapshot }) {
  const { t, locale } = useCopy()
  if (!s.config.observe || (!s.observations?.length && s.stage !== 'load_testing')) return null
  const samples = s.observations ?? []
  const start = samples[0]?.at
  const active = s.stage === 'load_testing'
  return (
    <GlassSurface className="panel watch-card">
      <div className="row spread flex-wrap">
        <h2 className="row">
          <Radio size={19} />
          {t('observePhase')} · {totalSeconds(s.config) / 60} min
        </h2>
        {active && !!start && samples.length < 3 && (
          <Remaining until={start + samples.length * totalSeconds(s.config) * 500} />
        )}
      </div>
      <div className="watch-samples">
        {t('sampleLabels')
          .split(' / ')
          .map((label, i) => {
            const sample = samples[i]
            return (
              <div key={i}>
                <small>{label}</small>
                {sample ? (
                  <>
                    <strong className={sample.status > 0 && sample.status < 400 ? 'good' : 'bad'}>
                      {sample.status ? 'HTTP ' + sample.status : t('noWebResponse')}
                    </strong>
                    <b>{sample.ms === undefined ? '—' : sample.ms + ' ms'}</b>
                    <small>{new Date(sample.at).toLocaleTimeString(locale, { hour12: false })}</small>
                  </>
                ) : (
                  <small>{active ? t('watchPending') : '—'}</small>
                )}
              </div>
            )
          })}
      </div>
      <small>{t('observeDetails')}</small>
    </GlassSurface>
  )
}
