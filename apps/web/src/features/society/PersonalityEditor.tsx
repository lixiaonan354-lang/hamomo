import { serviceFetch } from '../../session'
import { useState } from 'react'
import { Check, RefreshCw, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react'
import {
  audiences,
  citizenById,
  perspectiveOf,
  bounds,
  describe,
  dimensions,
  interpretPersonality,
  InterpretationSchema,
  personalityOf,
  setTrait,
  valueOfTrait,
  type CitizenPersona,
  type Dimension,
  type Personality,
  type Profile,
} from '@hamomo/shared'
import { useCopy, type MessageKey } from '../../i18n'
import { apiBase } from '../../api'
import { Slider } from '../../design/fields'
import { usePeople } from './people'
import './editor.css'

export const goals = {
  general: 'goalGeneral',
  saas: 'goalSaas',
  shop: 'goalShop',
  education: 'goalEducation',
  community: 'goalCommunity',
  ai: 'goalAi',
  portfolio: 'goalPortfolio',
} as const
export function audienceRole(person: CitizenPersona, profile: Profile) {
  const roles = profile.roles.length ? profile.roles : audiences[profile.category]
  return !roles.length || roles.includes(person.role) ? 'priorityRole' : 'contrastRole'
}

const countLabels = {
  patienceSeconds: 'patience',
  bugSensitivity: 'sensitivity',
  clutterTolerance: 'clutter',
  motionTolerance: 'motion',
} as const

export function PersonalityEditor({
  person,
  initial = false,
}: {
  person: CitizenPersona
  initial?: boolean
}) {
  const { t, locale } = useCopy()
  const { connection, edits, profile, status, retry, save } = usePeople()
  const [draft, edit] = useState<Personality | undefined>(() =>
    initial ? personalityOf(person) : undefined,
  )
  const [text, describeMind] = useState('')
  const [analyzed, remember] = useState('')
  const [signals, highlight] = useState<Dimension[]>([])
  const [busy, working] = useState(false)
  const [feedback, say] = useState<MessageKey>()
  const original = citizenById(person.id)!
  const manual = !!edits[person.id]
  const adaptive = profile.adaptive && profile.category !== 'general'
  const unavailable = (connection !== 'ready' && connection !== 'showcase') || status === 'error'
  const disabled = busy || unavailable || status !== 'ready'
  const error = feedback === 'mindUnavailable' || feedback === 'storageError'
  function reset() {
    say(undefined)
    highlight([])
    describeMind('')
    remember('')
  }
  async function analyze() {
    if (!draft || disabled || !text.trim()) return
    working(true)
    try {
      let result
      if (connection === 'showcase') result = interpretPersonality(draft, text)
      else {
        const response = await serviceFetch(apiBase + '/personas/' + person.id + '/analyze', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text, base: draft }),
          signal: AbortSignal.timeout(10000),
        })
        if (!response.ok) throw Error()
        result = InterpretationSchema.parse(await response.json())
      }
      edit(result.values)
      remember(text.trim())
      highlight(result.signals)
      say(result.signals.length ? 'mindOutput' : 'noMindCue')
    } catch {
      say('mindUnavailable')
    } finally {
      working(false)
    }
  }
  async function apply(values?: Personality) {
    working(true)
    try {
      await save(person.id, values)
      edit(undefined)
      reset()
      say(values ? 'mindSaved' : 'mindReset')
    } catch {
      say(connection === 'showcase' ? 'storageError' : 'mindUnavailable')
    } finally {
      working(false)
    }
  }
  return (
    <div className="mind-editor">
      <div className="row spread flex-wrap mind-meta">
        <span className="pill">{t(manual ? 'mindManual' : adaptive ? 'mindTask' : 'mindDefault')}</span>
        {!draft && (
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => {
              reset()
              edit(personalityOf(person))
            }}
          >
            <SlidersHorizontal size={16} />
            {t('editMind')}
          </button>
        )}
      </div>
      {profile.category !== 'general' && (
        <small>
          {t(audienceRole(person, profile))} · {t(profile.category)} · {t(goals[profile.category])}
        </small>
      )}
      <div className="profile-intent">
        <small>{t('watchFocus')}</small>
        <b>{t(perspectiveOf(person))}</b>
      </div>
      {manual ? (
        <small>{t('manualWins')}</small>
      ) : (
        adaptive &&
        !draft && (
          <details className="mind-deltas">
            <summary>{t('adaptedView')}</summary>
            {dimensions.map((key) => {
              const from = valueOfTrait(original, key),
                to = valueOfTrait(person, key)
              if (from === to) return null
              const label =
                key === 'patienceSeconds' ||
                key === 'bugSensitivity' ||
                key === 'motionTolerance' ||
                key === 'clutterTolerance'
                  ? t(countLabels[key])
                  : describe(key, locale)
              return (
                <div key={key} className="row spread">
                  <span>{label}</span>
                  <b>
                    {from} → {to}
                  </b>
                </div>
              )
            })}
          </details>
        )
      )}
      {unavailable && (
        <div className="row spread" role="alert">
          <small>{t('mindUnavailable')}</small>
          {connection === 'ready' && (
            <button type="button" className="text-action" onClick={retry}>
              <RefreshCw size={14} />
              {t('reconnect')}
            </button>
          )}
        </div>
      )}
      {draft && (
        <>
          <label className="field">
            <strong>{t('mindText')}</strong>
            <textarea
              className="control"
              rows={3}
              autoComplete="off"
              maxLength={500}
              disabled={busy}
              placeholder={t('mindExample')}
              value={text}
              onChange={(e) => {
                describeMind(e.target.value)
                highlight([])
                say(undefined)
              }}
            />
          </label>
          <div className="row spread">
            <small>{text.length} / 500</small>
            <button
              type="button"
              className="btn analyze-mind"
              onClick={() => void analyze()}
              disabled={disabled || !text.trim()}
            >
              <Sparkles size={16} />
              {t('mindAnalyze')}
            </button>
          </div>
          <small>{t(connection === 'showcase' ? 'mindOffline' : 'mindPrivacy')}</small>
          {text.trim() && text.trim() !== analyzed && <small>{t('pendingMind')}</small>}
        </>
      )}
      {feedback && (
        <p role="status" className={error ? 'error' : 'mind-feedback'}>
          {t(feedback, { n: signals.length })}
        </p>
      )}
      {draft && (
        <fieldset disabled={disabled} className="mind-sliders">
          {dimensions.map((key) => {
            const [min, max] = bounds(key)
            const value = valueOfTrait(draft, key)
            const label =
              key === 'patienceSeconds' ||
              key === 'bugSensitivity' ||
              key === 'motionTolerance' ||
              key === 'clutterTolerance'
                ? t(countLabels[key])
                : describe(key, locale)
            return (
              <div key={key} className={signals.includes(key) ? 'tuned' : ''}>
                <Slider
                  label={label}
                  min={min}
                  max={max}
                  value={value}
                  display={key === 'patienceSeconds' ? t('seconds', { n: value }) : value + ' / ' + max}
                  onChange={(n) => {
                    const next = personalityOf(draft)
                    setTrait(next, key, n)
                    edit(next)
                  }}
                />
              </div>
            )
          })}
        </fieldset>
      )}
      {draft && (
        <div className="mind-actions row spread">
          {manual && (
            <button
              type="button"
              className="btn restore-mind"
              aria-label={t('mindRevert')}
              title={t('mindRevert')}
              disabled={disabled}
              onClick={() => void apply()}
            >
              <RotateCcw size={17} />
              {t('mindRevert')}
            </button>
          )}
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => {
              edit(undefined)
              reset()
            }}
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={disabled || !!(text.trim() && analyzed !== text.trim())}
            onClick={() => void apply(draft)}
          >
            <Check size={16} />
            {t('applyMind')}
          </button>
        </div>
      )}
    </div>
  )
}
