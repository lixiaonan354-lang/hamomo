import { ScanEye, ShieldQuestion } from 'lucide-react'
import { coverage, type ReportSnapshot, type Projection } from '@hamomo/shared'
import { GlassSurface } from '../../design/primitives'
import { useVerdict, type VerdictKey } from './language'
import { VisitCapture } from './VisitCapture'
import { browserRuns, browserRows, scopeMessage } from './evidence'

export function Coverage({ s, baseline }: { s: ReportSnapshot; baseline: Projection }) {
  const { t, locale } = useVerdict()
  const c = coverage(s)
  const api = s.config.mode === 'api'
  const checks = c.uxChecks
  const runs = browserRuns(s)
  const rows = browserRows(runs, locale)
  const peak = Math.max(1, ...runs.map((r) => r.loadMs ?? 0))
  const n = (x: number) => x.toLocaleString(locale)
  const signed = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 1 })
  const details: [VerdictKey, string][] = [
    [api ? 'apiCoverage' : 'browserCoverage', n(c.completed) + ' / ' + n(c.attempts)],
    ...(!api && c.planned !== c.attempts && c.planned !== undefined
      ? [['squad', n(c.planned)] as [VerdictKey, string]]
      : []),
    ['observedSteps', n(c.steps)],
    ...(api
      ? []
      : ([
          ['clickCount', n(c.clicks)],
          ['changedUI', c.clicks ? n(c.changes) : '—'],
        ] as [VerdictKey, string][])),
    [
      'loadRange',
      c.minLoad === undefined || c.maxLoad === undefined
        ? '—'
        : n(c.minLoad) + '–' + n(c.maxLoad) + ' ms',
    ],
    ['issueList', n(s.bugs.length)],
  ]
  if (c.medianLoad !== undefined) details.push(['medianLoad', n(c.medianLoad) + ' ms'])
  if (c.longestTaskMs !== undefined) details.push(['longest', n(c.longestTaskMs) + ' ms'])
  if (c.maxLayoutShift !== undefined)
    details.push(['maxShift', c.maxLayoutShift.toLocaleString(locale, { maximumFractionDigits: 3 })])
  const ratios: [VerdictKey, number][] = checks
    ? [
        ['checkSpeed', checks.timely],
        ['checkStable', checks.stable],
        ['checkTask', checks.responsive],
        ['checkClear', checks.clear],
        ['changedUI', checks.changed],
      ]
    : []
  return (
    <GlassSurface className="panel evidence-coverage">
      <div className="row spread flex-wrap">
        <h2 className="row">
          <ScanEye size={19} />
          {t('evidenceScope')}
        </h2>
        {!c.scorable && (
          <strong className="pill row">
            <ShieldQuestion size={15} />
            {t('noScore')}
          </strong>
        )}
      </div>
      <dl>
        {details.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        {t(scopeMessage(s.config.mode, c))} {!c.hasTraffic && t('noLoadRun')}
      </p>
      {c.available && !s.bugs.length && !c.scorable && <small>{t('noMeasuredFindings')}</small>}
      {rows.length > 0 && (
        <details className="visit-log" open={!c.scorable && rows.length <= 10}>
          <summary>{t('browserLog')}</summary>
          <dl>
            {rows.map(([label, value], i) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {runs[i]?.loadMs !== undefined && (
                    <span className="visit-scale" aria-hidden="true">
                      <span style={{ width: (100 * runs[i]!.loadMs!) / peak + '%' }} />
                    </span>
                  )}
                  <span className="visit-detail">
                    {value}
                    <VisitCapture report={s} id={runs[i]!.id} />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {checks && <small>{t('measuredLimit')}</small>}
      {checks ? (
        <details>
          <summary>{t('assumptions')}</summary>
          <ul>
            {ratios.map(([key, value]) => (
              <li key={key}>
                {t(key)} · {n(value)} / {n(c.completed)}
              </li>
            ))}
          </ul>
          <p>
            {t('observedPenalty')} · {Object.values(baseline.deductions).map(signed).join(' / ')}
          </p>
        </details>
      ) : (
        c.available && !c.clicks && <small>{t('incomplete')}</small>
      )}
      {c.available && <small>{t('modeledOnly')}</small>}
    </GlassSurface>
  )
}
