import { useEffect, useMemo, useState } from 'react'
import {
  Orbit,
  ChevronDown,
  LoaderCircle,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import { usePeople } from '../society/people'
import { goals } from '../society/PersonalityEditor'
import {
  citizensFor,
  audiences,
  describe,
  MAX_CITIZENS,
  rankAudience,
  type Profile,
} from '@hamomo/shared'
import { useCopy } from '../../i18n'
import type { Analysis } from './useDetection'
import './preview.css'

function Thumbnail({ file }: { file: File }) {
  const [src, setSrc] = useState<string>()
  useEffect(() => {
    const mime = /\.png$/i.test(file.name)
      ? 'image/png'
      : /\.webp$/i.test(file.name)
        ? 'image/webp'
        : 'image/jpeg'
    const url = URL.createObjectURL(file.slice(0, file.size, mime))
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  return src ? <img src={src} alt="" width={64} height={52} decoding="async" /> : null
}

export function MatchSummary({ profile }: { profile: Profile }) {
  const { t, locale } = useCopy()
  const { category, minAge, maxAge, roles, devices, aesthetic, cohortSize, adaptive } = profile
  const { edits } = usePeople()
  const priority = roles.length ? roles : audiences[category]
  // One prefix sum per target. Moving a count slider is a single lookup.
  const totals = useMemo(() => {
    if (!priority.length) return
    const ranked = rankAudience(
      { category, minAge, maxAge, roles, devices, aesthetic, adaptive },
      citizensFor({ category, adaptive }, edits),
    )
    const sums = new Uint16Array(ranked.length + 1)
    for (const [index, person] of ranked.entries())
      sums[index + 1] = sums[index]! + Number(priority.includes(person.role))
    return sums
  }, [priority, category, minAge, maxAge, roles, devices, aesthetic, adaptive, edits])
  const hits = totals?.[cohortSize] ?? 0
  return (
    <div className="match-summary" data-category={category}>
      <div className="row flex-wrap match-chips">
        {priority.length ? (
          priority.map((item) => <span key={item}>{describe(item, locale)}</span>)
        ) : (
          <span>{t('all')}</span>
        )}
        <small>
          {minAge}–{maxAge} ·{' '}
          {devices.length ? devices.map((v) => describe(v, locale)).join(' / ') : t('deviceAny')}
        </small>
      </div>
      {adaptive && category !== 'general' && (
        <small className="task-intent">
          <b>{t(goals[category])}</b> · {t('adaptiveHint')}
        </small>
      )}
      {Object.keys(edits).length > 0 && (
        <small>{t('adaptedCount', { n: Object.keys(edits).length })}</small>
      )}
      {totals && (
        <>
          <span className="match-rail" aria-hidden="true">
            <i style={{ width: (100 * hits) / cohortSize + '%' }} />
          </span>
          <small>
            {t('matching', { n: hits.toLocaleString(locale), size: cohortSize.toLocaleString(locale) })}
          </small>
          {cohortSize === MAX_CITIZENS && <small>{t('fullPool')}</small>}
        </>
      )}
    </div>
  )
}

type Props = {
  analysis: Analysis
  onMap: () => void
  auto: boolean
  onAuto: (v: boolean) => void
  edit: () => void
  description: string
  onDescribe: (v: string) => void
  readAllowed: boolean
  images: File[]
}

export function AudiencePreview({
  analysis: a,
  onMap,
  auto,
  onAuto,
  edit,
  description,
  onDescribe,
  readAllowed,
  images,
}: Props) {
  const { t, locale } = useCopy()
  const { suggestion: rec, pending } = a
  const source = a.origin ? t(a.origin, { n: a.endpoints ?? 0 }) : undefined
  const confidence =
    rec.confidence === 'clear'
      ? 'detectClear'
      : rec.confidence === 'possible'
        ? 'detectPossible'
        : 'detectUncertain'
  const show = a.provided || !auto
  return (
    <div className={'audience-preview' + (show ? ' is-active' : '')} aria-busy={pending}>
      <div className="row spread flex-wrap">
        <strong className="row">
          <Sparkles size={16} />
          {t('detectProduct')}
        </strong>
        <button
          type="button"
          className="auto-switch row"
          role="switch"
          aria-checked={auto}
          onClick={() => onAuto(!auto)}
        >
          {t('autoApply')}
          <span aria-hidden="true" />
        </button>
      </div>
      <div className="preview-description">
        <input
          className="control"
          aria-label={t('describeProduct')}
          maxLength={500}
          value={description}
          autoComplete="off"
          placeholder={t('detectHint')}
          onChange={(e) => onDescribe(e.target.value)}
        />
        {description ? (
          <button aria-label={t('clearDescription')} onClick={() => onDescribe('')}>
            <X size={15} />
          </button>
        ) : null}
      </div>
      <div className="row spread flex-wrap preview-meta">
        <small>
          {source ?? t('detectIdle')}
          {description.trim() && source && a.origin !== 'sourceDescription'
            ? ' · ' + t('sourceDescription')
            : ''}
        </small>
        {!a.provided && (
          <button
            className="text-action"
            onClick={() => {
              onDescribe(t('sampleDescription'))
              onAuto(true)
            }}
          >
            {t('detectExample')}
          </button>
        )}
        {readAllowed && (!auto || a.origin !== 'sourcePage' || a.pageError) && (
          <button className="text-action" disabled={pending} onClick={() => void a.readPage()}>
            <ScanLine size={15} />
            {t(a.pageError ? 'previewRetry' : 'analyzeUrl')}
          </button>
        )}
      </div>
      {readAllowed && <small>{t('previewPrivacy')}</small>}
      {!!images.length && (
        <div className="row flex-wrap input-thumbs">
          {images.map((image, index) => (
            <Thumbnail key={index} file={image} />
          ))}
        </div>
      )}
      <div role="status" aria-live="polite">
        {pending ? (
          <span className="row">
            <LoaderCircle className="spin" size={15} />
            {t('detecting')}
          </span>
        ) : a.error ? (
          <div className="row spread">
            <span className="error">{t(a.error)}</span>
            <button className="text-action" onClick={a.retry}>
              {t('previewRetry')}
            </button>
          </div>
        ) : (
          show && (
            <div className="preview-result">
              {a.pageError && <small className="error">{t(a.pageError)}</small>}
              <div className="row spread flex-wrap">
                <b>
                  {t(a.detected.category)} <em>{t(auto ? confidence : 'detectManual')}</em>
                </b>
                <button className="text-action" onClick={edit}>
                  <SlidersHorizontal size={14} />
                  {t('editAudience')}
                </button>
              </div>
              {!rec.category && auto && (
                <small>{t(a.detected.adaptive ? 'refineOnVisit' : 'detectUnknown')}</small>
              )}
              <MatchSummary profile={a.detected} />
              <button className="row text-action preview-sky" onClick={onMap}>
                <Orbit size={16} />
                {t('seeAligned')}
              </button>
              <details>
                <summary>
                  {t('matchedTerms')}
                  {rec.evidence.length ? ' · ' + rec.evidence.join(' / ') : ''}
                  <ChevronDown size={14} />
                </summary>
                <small>{t('analysisNote')}</small>
                {!auto && rec.category && (
                  <p>
                    {t('recommended')} · {t(rec.category)} ·{' '}
                    {rec.roles.map((r) => describe(r, locale)).join(' / ')}
                  </p>
                )}
              </details>
            </div>
          )
        )}
      </div>
    </div>
  )
}
