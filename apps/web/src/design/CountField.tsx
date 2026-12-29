import { Minus, Plus, ZoomIn, ZoomOut } from 'lucide-react'
import { useId, useState, type CSSProperties } from 'react'
import { useCopy } from '../i18n'
import { fineBounds, portion, scaleTicks, thumbRadius, type Bounds } from './countScale'
import { useCountDrag } from './useCountDrag'
import './count.css'

export function parseCount(raw: string, max: number) {
  const text = raw.normalize('NFKC').trim()
  if (!/^(?:\d{1,5}|\d{1,2}(?:,\d{3}))$/.test(text)) return
  const count = Number(text.replace(',', ''))
  if (Number.isSafeInteger(count) && count >= 1 && count <= max) return count
}

type Props = {
  label: string
  value: number
  max: number
  onChange: (n: number) => void
  onValid: (valid: boolean) => void
  draftState?: readonly [string | undefined, (v: string | undefined) => void]
}

export function CountField({ label, value, max, onChange, onValid, draftState }: Props) {
  const { t, locale } = useCopy()
  const localDraft = useState<string>()
  const [draft, setDraft] = draftState ?? localDraft
  const [zoom, setZoom] = useState<Bounds>()
  const id = useId()
  const format = (n: number) => n.toLocaleString(locale)
  const canZoom = max > 101
  const fine = canZoom && !!zoom
  const bounds = fine
    ? value >= zoom.min && value <= zoom.max && zoom.max <= max
      ? zoom
      : fineBounds(value, max)
    : { min: 1, max }
  const ticks = scaleTicks(bounds)
  const percent = portion(value, ticks) * 100 + '%'
  const drag = useCountDrag(value, ticks, commit)
  const minText = format(bounds.min)
  const maxText = format(bounds.max)
  const invalid = draft !== undefined && parseCount(draft, max) === undefined
  const limit = format(max)
  function commit(n: number) {
    setDraft(undefined)
    onValid(true)
    const next = Math.max(1, Math.min(max, n))
    if (fine && (next < bounds.min || next > bounds.max)) setZoom(fineBounds(next, max))
    if (next !== value) onChange(next)
  }
  return (
    <div
      className="field count-field"
      data-fine={fine || undefined}
      data-scrubbing={drag.dragging || undefined}
      style={{ '--position': percent, '--thumb-radius': thumbRadius + 'px' } as CSSProperties}
    >
      <div className="count-heading">
        <div className="count-title">
          <label htmlFor={id}>{label}</label>
          {canZoom && (
            <button
              type="button"
              className="count-zoom"
              aria-controls={id + '-range'}
              aria-pressed={fine}
              onClick={() => setZoom(fine ? undefined : fineBounds(value, max))}
            >
              {fine ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
              {t(fine ? 'countWide' : 'countFine')}
            </button>
          )}
        </div>
        <div className="count-editor">
          <button
            type="button"
            aria-label={t('countMinus', { label })}
            disabled={max === 1 || (value <= 1 && !invalid)}
            onClick={() => commit(value - 1)}
          >
            <Minus size={18} />
          </button>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            disabled={max === 1}
            role="spinbutton"
            autoComplete="off"
            maxLength={16}
            aria-valuemin={1}
            aria-valuemax={max}
            aria-valuenow={value}
            aria-invalid={invalid}
            aria-describedby={invalid ? id + '-hint' : undefined}
            value={draft ?? format(value)}
            enterKeyHint="done"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const raw = e.target.value
              const n = parseCount(raw, max)
              setDraft(raw)
              onValid(n !== undefined)
              if (n !== undefined && n !== value) {
                if (fine) setZoom(fineBounds(n, max))
                onChange(n)
              }
            }}
            onBlur={() => {
              if (!invalid) setDraft(undefined)
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
              const next: Record<string, number> = {
                ArrowUp: value + 1,
                ArrowDown: value - 1,
                Home: 1,
                End: max,
                PageUp: value + 10,
                PageDown: value - 10,
              }
              if (e.key === 'Escape' || (e.key === 'Enter' && !invalid)) {
                e.preventDefault()
                e.stopPropagation()
                setDraft(undefined)
                onValid(true)
                e.currentTarget.blur()
              } else if (Number.isFinite(next[e.key])) {
                e.preventDefault()
                commit(next[e.key]!)
              }
            }}
          />
          <button
            type="button"
            aria-label={t('countPlus', { label })}
            disabled={max === 1 || (value >= max && !invalid)}
            onClick={() => commit(value + 1)}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>
      <div className="count-track" data-fixed={max === 1 || undefined} {...drag.handlers}>
        <input
          type="range"
          id={id + '-range'}
          min={bounds.min}
          max={bounds.max}
          step={1}
          value={value}
          aria-label={t('countSlider', { label })}
          aria-valuetext={format(value)}
          aria-describedby={id + '-bounds'}
          disabled={max === 1}
          {...drag.inputProps}
        />
        <span className="count-rail" aria-hidden="true">
          <span className="count-fill" />
          {canZoom &&
            ticks
              .slice(1, -1)
              .map(({ at }) => <i className="count-mark" key={at} style={{ left: at * 100 + '%' }} />)}
          <span className="count-thumb">
            <i />
            <i />
            <i />
          </span>
          {drag.dragging && <span className="count-float">{format(value)}</span>}
        </span>
      </div>
      <span className="sr-only" id={id + '-bounds'}>
        {t('countRange', { min: minText, max: maxText })}
      </span>
      {canZoom ? (
        <div role="group" className="count-presets" aria-label={t('countPresets', { label })}>
          {ticks.map(({ n, at }) => (
            <button
              type="button"
              key={n}
              style={{ left: at * 100 + '%' }}
              aria-pressed={!invalid && value === n}
              aria-label={t('countPreset', { label, n: format(n) })}
              onClick={() => commit(n)}
            >
              <span>{format(n)}</span>
            </button>
          ))}
        </div>
      ) : max > 1 ? (
        <div className="count-caption">
          <span>{minText}</span>
          <span>{maxText}</span>
        </div>
      ) : null}
      {invalid && (
        <div className="count-caption" id={id + '-hint'}>
          <span role="alert">{t('countInvalid', { limit })}</span>
          <button type="button" className="text-action" onClick={() => commit(value)}>
            {t('reset')}
          </button>
        </div>
      )}
    </div>
  )
}
