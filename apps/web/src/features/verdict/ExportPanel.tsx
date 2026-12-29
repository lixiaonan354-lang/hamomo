import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  Braces,
  Check,
  Clipboard,
  Download,
  FileText,
  Printer,
  Sparkles,
} from 'lucide-react'
import { axes, locales, type Locale } from '@hamomo/shared'
import { Dialog, FluidTabs } from '../../design/primitives'
import { shortNames } from '../../i18n'
import { copyFor, useVerdict } from './language'
import {
  createReport,
  downloadReport,
  patchPrompt,
  reportSections,
  type ExportOptions,
  type Report,
} from './exporter'
import './print.css'

export function CopyButton({ value, prompt = false }: { value: () => string; prompt?: boolean }) {
  const { t } = useVerdict()
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [text, setText] = useState('')
  const timer = useRef<number>(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy() {
    const v = value()
    clearTimeout(timer.current)
    try {
      await navigator.clipboard.writeText(v)
      setState('copied')
      timer.current = window.setTimeout(() => setState('idle'), 2000)
    } catch {
      setText(v)
      setState('failed')
    }
  }
  const Icon = state === 'copied' ? Check : prompt ? Sparkles : Clipboard
  return (
    <>
      <button className={prompt ? 'btn copy-prompt' : 'copy-control row'} onClick={() => void copy()}>
        <Icon size={16} />
        {t(state === 'copied' ? 'copied' : prompt ? 'patchPrompt' : 'copy')}
      </button>
      {state === 'failed' && (
        <Dialog title={t('copy')} onClose={() => setState('idle')}>
          <p>{t('copyFailed')}</p>
          <textarea
            aria-label={t('copy')}
            className="control"
            rows={10}
            readOnly
            value={text}
            onFocus={(e) => e.target.select()}
          />
        </Dialog>
      )}
    </>
  )
}

function PrintedTraces({ r }: { r: Report }) {
  const samples = r.load.recentSamples
  if (samples.length < 2) return null
  const t = copyFor(r.language)
  return (
    <div className="print-traces">
      {(['qps', 'p95Ms', 'throughputKBps', 'errorRate'] as const).map((key, i) => {
        const values = samples.map((s) => s[key])
        const limit = Math.max(...values) || 1
        const points = values
          .map((v, j) => [(148 * j) / (values.length - 1) + 1, 33 - (30 * v) / limit].join(','))
          .join(' ')
        return (
          <figure key={key} style={{ color: ['#00805d', '#6b46d7', '#196fc8', '#c5465b'][i] }}>
            <figcaption>{t(key)}</figcaption>
            <svg viewBox="0 0 150 35" aria-hidden>
              <polygon points={`1,34 ${points} 149,34`} fill="currentColor" opacity=".12" />
              <polyline
                points={points}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
            <small>
              {samples[0]?.second}s – {samples.at(-1)?.second}s
            </small>
          </figure>
        )
      })}
    </div>
  )
}

function PrintPage({ r, back }: { r: Report; back: () => void }) {
  const t = copyFor(r.language)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const position = window.scrollY
    heading.current?.focus()
    window.scrollTo(0, 0)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back()
    }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      window.scrollTo(0, position)
    }
  }, [back])
  return createPortal(
    <div className="print-page" lang={r.language}>
      <div className="print-actions row spread">
        <button className="btn" onClick={back}>
          <ArrowLeft size={16} />
          {t('back')}
        </button>
        <button className="btn primary" onClick={() => window.print()}>
          <Printer size={16} />
          {t('printPdf')}
        </button>
      </div>
      <article className="report-paper">
        <header>
          <div>
            <strong>Hamomo · 灰模</strong>
            <h1 ref={heading} tabIndex={-1}>
              {t('reportTitle')}
            </h1>
            <p>
              {r.mission.name} · {r.mission.type}
            </p>
          </div>
          <div className="print-score">
            <svg viewBox="0 0 104 104" aria-hidden>
              <circle cx="52" cy="52" r="47" stroke="#dbd7f6" />
              <circle
                cx="52"
                cy="52"
                r="47"
                pathLength="100"
                stroke="#6947e5"
                strokeDasharray={`${r.verdict.baseline.readiness ?? 0} 100`}
                strokeLinecap="round"
                transform="rotate(-90 52 52)"
              />
            </svg>
            <b>{r.verdict.baseline.status === 'insufficient' ? '—' : r.verdict.baseline.readiness}</b>
            <span>{t('baseline')}</span>
          </div>
        </header>
        {reportSections(r).map((sec) => (
          <section key={sec.id} className={'print-' + sec.id}>
            <h2>{sec.title}</h2>
            {sec.id === 'telemetry' && <PrintedTraces r={r} />}
            <dl>
              {sec.rows.map(([key, value], index) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>
                    {sec.id === 'expRadar' && index < axes.length && r.audience.scores && (
                      <span className="print-bar" aria-hidden>
                        <span style={{ width: r.audience.scores[axes[index]!] + '%' }} />
                      </span>
                    )}
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p>
          {r.verdict.coverage.scorable && (
            <>
              {t(r.mission.check ? 'rubric' : 'methodology')}{' '}
              {t(r.mission.check ? 'modeledOnly' : 'projectionHint')}
            </>
          )}{' '}
          {r.verdict.coverage.limited ? t('incomplete') : ''}{' '}
          {r.verdict.projection.applied ? t('forecastNote') : ''}
        </p>
        {r.fixes.length > 0 && (
          <>
            <h2 className="print-roadmap">{t('roadmap')}</h2>
            <p>{t('reviewPatch')}</p>
          </>
        )}
        {r.fixes.map((item, i) => {
          const b = r.findings.find((v) => v.id === item.bugId)
          return (
            <section key={item.id} className="print-fix">
              <h3>
                <span>{b?.id ?? (i + 1).toString().padStart(2, '0')}</span> {item.title}
                {item.selected ? ' ✓' : ''}
              </h3>
              <p>
                {item.severityLabel} · {item.priorityLabel} · {item.context}
              </p>
              {b && (
                <>
                  <pre>
                    {b.label} · {b.detail}
                  </pre>
                  <h4>{t('repro')}</h4>
                  <ol>
                    {b.steps.map((step, j) => (
                      <li key={j}>{step}</li>
                    ))}
                  </ol>
                </>
              )}
              <p>{item.check}</p>
              {item.quotes.slice(0, 1).map((q) => (
                <blockquote key={q.author}>
                  {q.author} · {q.text}
                </blockquote>
              ))}
              <pre>{item.code}</pre>
            </section>
          )
        })}
        {r.quotes.length > 0 && <h2>{t(r.mission.check ? 'forecastQuotes' : 'cohortQuotes')}</h2>}
        {r.quotes.map((q, i) => (
          <blockquote key={i}>
            {q.author} · {q.text}
          </blockquote>
        ))}
        <footer>{t('privacyNote')}</footer>
      </article>
    </div>,
    document.body,
  )
}
export function ExportPanel({
  options,
  close,
}: {
  options: Omit<ExportOptions, 'locale'>
  close: () => void
}) {
  const { locale: appLanguage, t } = useVerdict()
  const [locale, setLanguage] = useState<Locale>(appLanguage)
  const [print, setPrint] = useState<Report>()
  const report = () => createReport({ ...options, locale })
  if (print) return <PrintPage r={print} back={close} />
  return (
    <Dialog title={t('exportReport')} className="export-panel" onClose={close}>
      <div className="field">
        <span>{t('reportLanguage')}</span>
        <FluidTabs
          label={t('reportLanguage')}
          items={locales.map((value) => ({ value, label: shortNames[value] }))}
          value={locale}
          onChange={setLanguage}
        />
      </div>
      <div className="export-formats">
        <button className="btn" onClick={() => downloadReport(report(), 'md')}>
          <FileText size={17} />
          Markdown <Download size={15} />
        </button>
        <button className="btn" onClick={() => downloadReport(report(), 'json')}>
          <Braces size={17} />
          JSON <Download size={15} />
        </button>
        <button className="btn" onClick={() => setPrint(report())}>
          <Printer size={17} />
          {t('printPdf')}
        </button>
        <CopyButton prompt value={() => patchPrompt(report())} />
      </div>
      <small>{t('privacyNote')}</small>
    </Dialog>
  )
}
