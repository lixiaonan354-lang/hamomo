import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
export function Select<T extends string>({
  label,
  values,
  value,
  onChange,
  format,
  icon,
  disabled = false,
}: {
  label: string
  values: readonly T[]
  value: T
  onChange: (v: T) => void
  format: (v: T) => string
  icon?: ReactNode
  disabled?: boolean
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <span className={'select-wrap ' + (icon ? 'with-icon' : '')}>
        {icon}
        <select
          className="control"
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
        >
          {values.map((item) => (
            <option key={item} value={item}>
              {format(item)}
            </option>
          ))}
        </select>
        <ChevronDown size={16} />
      </span>
    </label>
  )
}
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  display?: ReactNode
  onChange: (value: number) => void
}) {
  return (
    <label className="field range">
      <span className="row spread">
        {label}
        <b>{display ?? value}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
        style={{
          backgroundImage:
            'linear-gradient(90deg, var(--accent) ' +
            (100 * (value - min)) / Math.max(1, max - min) +
            '%,var(--line) 0)',
        }}
      />
    </label>
  )
}
