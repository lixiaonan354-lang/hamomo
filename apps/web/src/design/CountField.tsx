import { Minus, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { useCopy } from '../i18n'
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
}

export function CountField({ label, value, max, onChange, onValid }: Props) {
  const { t, locale } = useCopy()
  const [draft, setDraft] = useState<string>()
  const id = useId()
  const invalid = draft !== undefined && parseCount(draft, max) === undefined
  const limit = max.toLocaleString(locale)
  function commit(n: number) {
    setDraft(undefined)
    onValid(true)
    onChange(Math.max(1, Math.min(max, n)))
  }
  return (
    <div className="field count-field">
      <div className="count-heading">
        <label htmlFor={id}>{label}</label>
        <div className="count-editor">
          <button
            type="button"
            aria-label={t('countMinus', { label })}
            disabled={value <= 1 && !invalid}
            onClick={() => commit(value - 1)}
          >
            <Minus size={16} />
          </button>
          <input
            id={id}
            type="text"
            inputMode="numeric"
            role="spinbutton"
            autoComplete="off"
            maxLength={16}
            aria-valuemin={1}
            aria-valuemax={max}
            aria-valuenow={invalid ? undefined : value}
            aria-invalid={invalid}
            aria-describedby={id + '-hint'}
            value={draft ?? value.toLocaleString(locale)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => {
              const raw = e.target.value
              const n = parseCount(raw, max)
              setDraft(raw)
              onValid(n !== undefined)
              if (n !== undefined && n !== value) onChange(n)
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
            disabled={value >= max && !invalid}
            onClick={() => commit(value + 1)}
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <input
        type="range"
        min={1}
        max={max}
        step={1}
        value={value}
        aria-label={t('countSlider', { label })}
        disabled={max === 1}
        onChange={(e) => commit(e.target.valueAsNumber)}
        style={{
          background:
            'linear-gradient(90deg, var(--accent) ' +
            (max === 1 ? 100 : (100 * (value - 1)) / (max - 1)) +
            '%,var(--line) 0)',
        }}
      />
      <div className="count-caption" id={id + '-hint'}>
        {invalid ? (
          <>
            <span role="alert">{t('countInvalid', { limit })}</span>
            <button type="button" className="text-action" onClick={() => commit(value)}>
              {t('reset')}
            </button>
          </>
        ) : (
          <>
            <span>1</span>
            <span>{limit}</span>
          </>
        )}
      </div>
    </div>
  )
}
