import { ArrowLeft, ArrowRight, Check, Compass, LoaderCircle, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { ReportSnapshot } from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { useCalm } from '../../design/motion'
import './guide.css'

export type GuideStep = 1 | 2 | 3 | 4
const steps = {
  1: { title: 'tourMeet', body: 'tourMeetBody', next: 'tourDemo', target: '.society-grid .star-card' },
  2: { title: 'tourWatch', body: 'tourRunBody', next: 'viewPlaza', target: '.preview-stars' },
  3: { title: 'tourVoices', body: 'tourVoicesBody', next: 'tourReview', target: '.discussion .thread' },
  4: { title: 'tourImpact', body: 'tourImpactBody', next: 'tourFinish', target: '.simulator' },
} as const
function missionSpot(s?: ReportSnapshot) {
  if (s?.posts.length) return '.mission-post'
  if (s?.metrics.length) return '.telemetry'
  if (s?.stage === 'exploring_ui') return '.explorers'
  return steps[2].target
}

export default function Guide({
  step,
  s,
  played,
  busy,
  change,
  close,
}: {
  step: GuideStep
  s?: ReportSnapshot
  played: boolean
  busy: boolean
  change: (step: GuideStep) => void
  close: () => void
}) {
  const { t } = useCopy()
  const calm = useCalm()
  const box = useRef<HTMLDivElement>(null)
  const config = steps[step]
  const waiting = step === 2 && s?.stage !== 'completed'
  const selector = step === 2 ? missionSpot(s) : config.target
  useEffect(() => {
    box.current?.focus({ preventScroll: true })
  }, [step])
  useEffect(() => {
    let target: HTMLElement | null = null
    let raf = 0
    // Wait for the lazy route and fonts. The spotlight is part of the element,
    // so it follows scroll, tab changes and translations without a paint loop.
    const note = box.current
    const focus = (item: HTMLElement) => {
      if (item !== target || !note || document.querySelector('dialog[open]')) return
      // A panel can be mid-spring when the stage changes. Use its final layout
      // coordinates instead of the temporary transformed bounding rectangle.
      let top = 0
      for (
        let node: HTMLElement | null = item;
        node;
        node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
      ) {
        top += node.offsetTop
      }
      const gap = step === 2 && waiting ? 84 : 27
      const available = window.innerHeight - note.offsetHeight - gap - 46
      const offset = gap + Math.max(0, (available - item.offsetHeight) / 2)
      const delta = top - window.scrollY - offset
      if (Math.abs(delta) > 12) window.scrollBy({ top: delta, behavior: calm ? 'instant' : 'smooth' })
    }
    function update() {
      const el = document.querySelector<HTMLElement>(selector)
      if (el === target) return
      if (target) delete target.dataset.spotlight
      target = el
      cancelAnimationFrame(raf)
      if (!el) return
      el.dataset.spotlight = 'true'
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => focus(el))
      })
    }
    const observer = new MutationObserver(update)
    observer.observe(document.querySelector('main') ?? document.body, {
      childList: true,
      subtree: true,
    })
    update()
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      if (target) delete target.dataset.spotlight
    }
  }, [selector, calm, step, waiting])
  const label = step === 1 && played ? 'resumeMission' : config.next
  return (
    <div
      className="guide"
      role="region"
      aria-label={t('tour')}
      tabIndex={-1}
      ref={box}
      data-step={step}
    >
      <div className="guide-head row">
        <Compass size={19} />
        <span>{t('tour')}</span>
        <span className="guide-steps" aria-hidden>
          {[1, 2, 3, 4].map((n) => (
            <i key={n} className={step >= n ? 'filled' : ''} />
          ))}
        </span>
        <b>{step} / 4</b>
        <button
          className="icon-button"
          aria-label={t('tourClose')}
          title={t('tourClose')}
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="guide-body">
        <div aria-live="polite" key={step}>
          <h3>{t(config.title)}</h3>
          <p>{t(step === 2 && !waiting ? 'tourDoneBody' : config.body)}</p>
        </div>
        <div className="guide-controls row">
          {step > 1 && (
            <button
              onClick={() => change((step - 1) as GuideStep)}
              disabled={busy}
              className="icon-button"
              aria-label={t('back')}
            >
              <ArrowLeft />
            </button>
          )}
          <button
            className="btn primary guide-next"
            disabled={waiting || busy}
            onClick={() => (step === 4 ? close() : change((step + 1) as GuideStep))}
          >
            {waiting ? (
              <>
                <LoaderCircle size={16} className="spin" />
                {s?.progress ?? 0}%
              </>
            ) : (
              <>
                {t(label)}
                {step === 4 ? <Check size={16} /> : <ArrowRight size={16} />}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
