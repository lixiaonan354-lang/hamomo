import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { ArrowUp, ArrowUpRight, Check, Download, ListChecks, SlidersHorizontal } from 'lucide-react'
import {
  coverage,
  generatePlans,
  priorities,
  sensitivities,
  severities,
  simulate,
  type Sensitivity,
  type Priority,
  type Severity,
  type ReportSnapshot,
} from '@hamomo/shared'
import { FluidTabs } from '../../design/primitives'
import { Select } from '../../design/fields'
import { supportedPlans } from './evidence'
import { Coverage } from './Coverage'
import { Executive, Simulator } from './Executive'
import { ExportPanel } from './ExportPanel'
import { FixCard, severityColor } from './FixCard'
import { planText, useVerdict } from './language'
import './verdict.css'

const move = (el: HTMLElement | null) => {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el?.scrollIntoView?.({ block: 'start', behavior: calm ? 'instant' : 'smooth' })
}
import { Observations } from '../mission/Observations'
export default function Verdict({
  s,
  focusIssue,
  selection,
  showPost,
}: {
  s: ReportSnapshot
  focusIssue?: string
  selection?: RefObject<{ id: string; selected: Set<string> } | undefined>
  showPost?: (id: string) => void
}) {
  const { locale, t } = useVerdict()
  const c = coverage(s)
  const plans = useMemo(
    () => supportedPlans(s, s.plans ?? generatePlans(s), c.scorable),
    [s, c.scorable],
  )
  const first = focusIssue ? plans.find((p) => p.bugId === focusIssue) : undefined
  const [mode, setMode] = useState<Sensitivity>(s.config.sensitivity)
  const [selected, setSelected] = useState<Set<string>>(() =>
    selection?.current?.id === s.id ? selection.current.selected : new Set(),
  )
  useEffect(() => {
    if (selection) selection.current = { id: s.id, selected }
  }, [s.id, selected, selection])
  const [expanded, setExpanded] = useState<string | undefined>(first?.id ?? plans[0]?.id)
  const [priority, setPriority] = useState<Priority | 'all'>('all')
  const [area, setArea] = useState<'all' | 'engineering' | 'experience'>('all')
  const [severity, setSeverity] = useState<Severity | 'all'>('all')
  const [filters, showFilters] = useState(false)
  const [exports, showExports] = useState(false)
  const [floating, showFloating] = useState(false)
  const hero = useRef<HTMLDivElement>(null)
  const baseline = useMemo(() => simulate(s, plans, new Set(), mode), [s, plans, mode])
  const projection = simulate(s, plans, selected, mode)
  const quick = plans.filter((p) => p.priority === 'quickWin' && !selected.has(p.id))
  const shown = plans.filter(
    (p) =>
      (priority === 'all' || priority === p.priority) &&
      (severity === 'all' || severity === p.severity) &&
      (area === 'all' || area === p.area),
  )
  function toggle(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }
  function clear() {
    setPriority('all')
    setSeverity('all')
    setArea('all')
  }
  function locate(id: string) {
    clear()
    setExpanded(id)
    requestAnimationFrame(() => {
      const el = document.getElementById(id)
      el?.querySelector('button')?.focus({ preventScroll: true })
      move(el)
    })
  }
  useEffect(() => {
    if (!first) return
    const id = requestAnimationFrame(() => {
      const el = document.getElementById(first.id)
      el?.querySelector('button')?.focus({ preventScroll: true })
      move(el)
    })
    return () => cancelAnimationFrame(id)
  }, [first])
  useEffect(() => {
    if (!window.IntersectionObserver || !hero.current) return
    const observer = new IntersectionObserver(([entry]) =>
      showFloating(!!entry && entry.boundingClientRect.bottom < 0),
    )
    observer.observe(hero.current)
    return () => observer.disconnect()
  }, [])
  const top = plans.slice(0, 3)
  return (
    <div className="stack verdict-workspace">
      <div className="verdict-toolbar row spread">
        <div className="row run-title">
          <span className={'pill ' + (s.config.duration === 'demo' ? '' : 'green')}>
            {t(s.config.duration === 'demo' ? 'simulated' : 'measured')}
          </span>
          <strong>
            {s.config.scenario
              ? t(s.config.scenario)
              : s.config.mode === 'static'
                ? t('static')
                : s.config.target}
          </strong>
          <small>{new Date(s.createdAt).toLocaleDateString(locale)}</small>
        </div>
        <div className="row verdict-actions">
          {c.scorable && (
            <FluidTabs
              label={t('audit')}
              items={sensitivities.map((value) => ({ value, label: t(value) }))}
              value={mode}
              onChange={setMode}
            />
          )}
          <button className="btn export-trigger" onClick={() => showExports(true)}>
            <Download size={16} />
            {t('exportReport')}
          </button>
        </div>
      </div>
      <Observations s={s} />
      {s.pilotId && (
        <small>
          {t('refinedAudience')} · {t(s.config.profile.category)}
        </small>
      )}
      {s.config.duration !== 'demo' && <Coverage s={s} baseline={baseline} />}
      {c.scorable && (
        <div className="stack verdict-hero" ref={hero}>
          <Executive s={s} projection={projection} baseline={baseline} />
          <Simulator
            measured={s.config.duration !== 'demo'}
            projection={projection}
            remaining={quick.length}
            reset={() => setSelected(new Set())}
            quick={() => setSelected(new Set([...selected, ...quick.map((p) => p.id)]))}
          />
        </div>
      )}
      {top.length > 0 && (
        <section className="top-three">
          <div className="row spread flex-wrap">
            <h2 className="row">
              <ListChecks size={20} />
              {t('topThree')}
            </h2>
            <span className={'pill ' + (projection.blockers ? 'red' : 'green')}>
              {t('openBlockers')} · {projection.blockers}
            </span>
          </div>
          <div className="priority-list">
            {top.map((p, i) => (
              <button className="glass" key={p.id} onClick={() => locate(p.id)}>
                <span className={'rank ' + (selected.has(p.id) ? 'green' : severityColor[p.severity])}>
                  {selected.has(p.id) ? <Check size={18} /> : String(i + 1).padStart(2, '0')}
                </span>
                <span>
                  <strong>{planText(p.kind, locale).title}</strong>
                  <small>
                    {t(p.severity)} · {t(p.priority)}
                  </small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        </section>
      )}
      {(plans.length > 0 || c.scorable) && (
        <section className="roadmap">
          <div className="row spread flex-wrap">
            <h2 className="row">
              {t('roadmap')}
              <span className="pill">{shown.length}</span>
            </h2>
            <div className="row filter-options">
              <FluidTabs
                label={t('roadmap')}
                items={[
                  { value: 'all', label: t('all') },
                  { value: 'engineering', label: t('technical') },
                  { value: 'experience', label: t('experienceArea') },
                ]}
                value={area}
                onChange={setArea}
              />
              <button
                className="icon-button"
                onClick={() => showFilters(!filters)}
                aria-expanded={filters}
                aria-label={t('filter')}
              >
                <SlidersHorizontal size={17} />
              </button>
            </div>
          </div>
          {filters && (
            <div className="road-filters">
              <Select
                label={t('severity')}
                value={severity}
                values={['all', ...severities] as const}
                format={t}
                onChange={setSeverity}
              />
              <Select
                label={t('priority')}
                value={priority}
                values={['all', ...priorities] as const}
                format={t}
                onChange={setPriority}
              />
              <button className="btn" onClick={clear}>
                {t('reset')}
              </button>
            </div>
          )}
          {shown.length ? (
            shown.map((p) => (
              <FixCard
                key={p.id}
                s={s}
                plan={p}
                scorable={c.scorable}
                showPost={showPost}
                selected={selected.has(p.id)}
                expanded={expanded === p.id}
                toggle={() => toggle(p.id)}
                expand={() => setExpanded(expanded === p.id ? undefined : p.id)}
              />
            ))
          ) : (
            <div className="glass empty">
              <p>{t('noFixes')}</p>
              {plans.length > 0 && (
                <button className="text-action" onClick={clear}>
                  {t('reset')}
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {floating && c.scorable && (
        <button className="projection-float row" onClick={() => move(hero.current)}>
          <strong>{projection.readiness}</strong>
          <span>{t(projection.status)}</span>
          <span>
            +{projection.retentionLift} {t('percentagePoints')}
          </span>
          <ArrowUp size={15} />
        </button>
      )}
      {exports && (
        <ExportPanel options={{ s, plans, selected, mode }} close={() => showExports(false)} />
      )}
    </div>
  )
}
