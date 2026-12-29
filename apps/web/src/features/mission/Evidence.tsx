import { useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Bug,
  ChevronDown,
  FileCode2,
  Globe2,
  Monitor,
  ShoppingBag,
  BookOpen,
  Smartphone,
} from 'lucide-react'
import {
  citizenById,
  describe,
  displayName,
  isTerminal,
  type BugFinding,
  type ExplorerStep,
  type ReportSnapshot,
  type CitizenPersona,
} from '@hamomo/shared'
import { apiBase } from '../../api'
import { Avatar, portraitIndex } from '../../design/Hero'
import { Dialog, GlassSurface } from '../../design/primitives'
import { useCopy } from '../../i18n'
import { Dossier } from '../society/Dossier'

export function Screenshot({ source }: { source: string }) {
  const { t } = useCopy()
  if (!/^\/api\/missions\/[a-f0-9-]+\/artifacts\/[a-f0-9-]+$/.test(source)) return null
  return <img src={apiBase + source.slice(4)} alt={t('screens')} loading="lazy" />
}

export function Evidence({ bug }: { bug: BugFinding }) {
  const { t, locale } = useCopy()
  const citizen = citizenById(bug.citizenId)
  return (
    <div className="evidence">
      <div className="mono-url">{bug.url}</div>
      {citizen && (
        <div className="row">
          <Avatar index={portraitIndex(citizen)} size={23} />
          <small>
            {displayName(citizen, locale)} · {describe(citizen.device, locale)} ·{' '}
            {describe(citizen.networkTier, locale)}
          </small>
        </div>
      )}
      {bug.screenshot && <Screenshot source={bug.screenshot} />}
      <pre>{bug.detail}</pre>
      {bug.selector && <code>{bug.selector}</code>}
      <h4>{t('repro')}</h4>
      <ol>
        {bug.steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

export function Findings({ s, review }: { s: ReportSnapshot; review?: (id: string) => void }) {
  const { t } = useCopy()
  return (
    <GlassSurface className="panel findings">
      <div className="row spread">
        <h2 className="row">
          <Bug size={19} />
          {t('findings')}
        </h2>
        <span className={'pill ' + (s.bugs.length ? 'red' : '')}>{s.bugs.length}</span>
      </div>
      {!s.bugs.length && (
        <p className="empty small">{t(isTerminal(s.stage) ? 'noFindings' : 'waiting')}</p>
      )}
      {s.bugs.map((bug) => (
        <details key={bug.id}>
          <summary className="row">
            <AlertCircle size={18} />
            <span>
              <strong>{t(bug.kind)}</strong>
              <small>
                {bug.id}
                {bug.status ? ' · HTTP ' + bug.status : ''}
              </small>
            </span>
            <ChevronDown size={16} />
          </summary>
          <Evidence bug={bug} />
          {review && (
            <button className="text-action" onClick={() => review(bug.id)}>
              {t('viewVerdict')} <ArrowUpRight size={14} />
            </button>
          )}
        </details>
      ))}
    </GlassSurface>
  )
}

function Preview({ s, step }: { s: ReportSnapshot; step: ExplorerStep }) {
  const { t } = useCopy()
  if (s.config.duration === 'demo') {
    const shop = s.config.scenario === 'checkout' || s.config.profile.category === 'shop'
    return (
      <div className={'mini-demo ' + (shop ? 'store' : 'study')} aria-label={t('simulated')}>
        <div className="mini-nav">
          <i />
          <i />
          <i />
        </div>
        <div className="mini-content">
          <div>
            <strong>{t(shop ? 'checkout' : 'campus')}</strong>
            <span />
            <span />
            <i />
          </div>
          {shop ? <ShoppingBag size={27} /> : <BookOpen size={27} />}
        </div>
        <div className="mini-grid">
          <i />
          <i />
          <i />
        </div>
      </div>
    )
  }
  if (step.screenshot) return <Screenshot source={step.screenshot} />
  if (step.action === 'api')
    return (
      <div className="no-shot">
        <FileCode2 size={26} />
        <code>{step.detail}</code>
      </div>
    )
  return (
    <div className="no-shot">
      <Globe2 size={23} />
      <small>{t('noScreen')}</small>
    </div>
  )
}
function observation(p: CitizenPersona, step: ExplorerStep) {
  if (step.ux?.contrast) return 'noteContrast'
  if (step.ux?.unlabelled) return 'noteLabel'
  if ((step.timing?.load ?? 0) > p.patienceSeconds * 1000) return 'noteSlow'
  if ((step.ux?.density ?? 0) > 120 + p.clutterTolerance * 55) return 'noteDense'
  return 'noteClear'
}
export function actionKey(step: ExplorerStep) {
  return step.action === 'audit' ? 'auditPage' : step.action === 'inspect' ? 'inspectPage' : step.action
}
export function Filmstrip({ s }: { s: ReportSnapshot }) {
  const { locale, t } = useCopy()
  const [selected, setSelected] = useState<CitizenPersona>()
  const [dossier, showDossier] = useState(false)
  const rail = useRef<HTMLDivElement>(null)
  const scroll = (dir: number) => {
    const node = rail.current
    if (node)
      node.scrollBy({
        left: Math.round(node.clientWidth * 0.85) * dir,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
  }
  const latest = new Map<string, ExplorerStep>()
  for (const step of s.explorers) {
    const old = latest.get(step.citizenId)
    latest.set(step.citizenId, { ...step, screenshot: step.screenshot ?? old?.screenshot })
  }
  const step = selected && latest.get(selected.id)
  return (
    <GlassSurface className="panel explorers">
      <div className="row spread">
        <h2 className="row">
          <Monitor size={19} />
          {t(s.config.mode === 'api' ? 'apiChecks' : 'squadLive')}
        </h2>
        <div className="row">
          <span className="small">
            {latest.size} / {s.config.profile.squadSize}
          </span>
          <button className="icon-button" aria-label={t('previous')} onClick={() => scroll(-1)}>
            <ChevronLeft />
          </button>
          <button className="icon-button" aria-label={t('next')} onClick={() => scroll(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="filmstrip" ref={rail}>
        {Array.from(latest.values()).map((step) => {
          const p = citizenById(step.citizenId)
          if (!p) return null
          const bugs = s.bugs.filter((b) => b.citizenId === p.id).length
          const Device = ['ios', 'android'].includes(p.device) ? Smartphone : Monitor
          return (
            <button className="explorer" key={p.id} onClick={() => setSelected(p)}>
              <div className="preview">
                <Preview s={s} step={step} />
                {bugs > 0 && (
                  <span className="pill red">
                    <Bug size={12} />
                    {bugs}
                  </span>
                )}
              </div>
              <div className="row">
                <Avatar index={portraitIndex(p)} size={28} />
                <div>
                  <strong>{displayName(p, locale)}</strong>
                  <small>
                    {t(actionKey(step))} ·{' '}
                    {step.timing?.load ? step.timing.load + ' ms' : describe(p.networkTier, locale)}
                  </small>
                </div>
                <Device size={15} />
              </div>
            </button>
          )
        })}
        {latest.size === 0 && <div className="skeleton" />}
      </div>
      {selected && step && !dossier && (
        <Dialog title={displayName(selected, locale)} onClose={() => setSelected(undefined)}>
          <div className="screen-full">
            <Preview s={s} step={step} />
          </div>
          <div className="row spread flex-wrap">
            <span className="small">
              {describe(selected.device, locale)} · {describe(selected.networkTier, locale)}
            </span>
            <button className="text-action" onClick={() => showDossier(true)}>
              {t('openCitizen')}
              <ArrowUpRight size={14} />
            </button>
          </div>
          {step.timing && (
            <div className="timing-grid">
              <span>
                TTFB <b>{step.timing.ttfb} ms</b>
              </span>
              <span>
                {t('loadTime')} <b>{step.timing.load} ms</b>
              </span>
              <span>
                DOM <b>{step.timing.dom} ms</b>
              </span>
              <span>
                ≈ LCP <b>{step.timing.lcp} ms</b>
              </span>
              <span>
                {t('transfer')} <b>{(step.timing.bytes / 1024).toFixed(1)} KB</b>
              </span>
            </div>
          )}
          {step.action !== 'api' && (
            <section>
              <h3>{t('uxObservation')}</h3>
              <p>{step.ux?.impression || t(observation(selected, step))}</p>
            </section>
          )}
          <div className="journey">
            {s.explorers
              .filter((item) => item.citizenId === selected.id)
              .map((item, i) => (
                <div key={i} className="row">
                  <small>{(item.at / 1000).toFixed(2)}s</small>
                  <span>
                    {t(actionKey(item))} {item.detail}
                  </span>
                </div>
              ))}
          </div>
        </Dialog>
      )}
      {selected && dossier && (
        <Dossier
          person={selected}
          onClose={() => {
            setSelected(undefined)
            showDossier(false)
          }}
        />
      )}
    </GlassSurface>
  )
}
