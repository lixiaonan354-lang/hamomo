import { Avatar, portraitIndex } from '../../design/Hero'
import { Telemetry } from './Chart'
import { Filmstrip, Findings } from './Evidence'
import { useMemo } from 'react'
import {
  ArrowRight,
  Bug,
  Check,
  ChevronRight,
  CircleStop,
  History,
  LoaderCircle,
  Users,
} from 'lucide-react'
import {
  align,
  citizenById,
  displayName,
  isTerminal,
  stages,
  type ReportSnapshot,
} from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { Dialog, DynamicStatusPill, GlassSurface } from '../../design/primitives'
import { Starfield } from '../society/Starfield'
import { CrowdFaces } from '../launchpad/Launchpad'
import { messageKey, type MissionRow, type MissionState } from './useMissions'
import './mission.css'
export function MissionTitle({ row }: { row: MissionRow }) {
  const { t } = useCopy()
  return <>{row.scenario ? t(row.scenario) : row.target === 'prototype' ? t('static') : row.target}</>
}
export function HistoryDrawer({
  missions,
  onClose,
  inspect,
}: {
  missions: MissionState
  onClose: () => void
  inspect: () => void
}) {
  const { t, locale } = useCopy()
  return (
    <Dialog drawer title={t('history')} onClose={onClose}>
      {!missions.history.length && (
        <div className="empty">
          <History size={30} />
          <p>{t('noHistory')}</p>
        </div>
      )}
      {missions.history.map((row) => (
        <button
          key={row.id}
          className="history-row row spread"
          disabled={missions.active && missions.snapshot?.id !== row.id}
          onClick={async () => {
            if (await missions.open(row.id)) {
              onClose()
              inspect()
            }
          }}
        >
          <span>
            <strong>
              <MissionTitle row={row} />
            </strong>
            <small>
              {new Date(row.createdAt).toLocaleString(locale)} ·{' '}
              {t(row.id === missions.snapshot?.id ? missions.snapshot.stage : row.stage)}
            </small>
          </span>
          <ChevronRight size={16} />
        </button>
      ))}
      {missions.alert && <p className="error">{t(missions.alert)}</p>}
    </Dialog>
  )
}
export function LivePill({
  s,
  inspect,
  stop,
}: {
  s: ReportSnapshot
  inspect: () => void
  stop: () => void
}) {
  const { t } = useCopy()
  const last = s.metrics.at(-1)
  const testers =
    s.stage === 'aligning_crowd' || s.stage === 'simulating_society'
      ? s.config.profile.cohortSize
      : (last?.activeVUs ?? s.config.profile.squadSize)
  const samples = s.metrics.slice(-20)
  return (
    <div className="live-position">
      <DynamicStatusPill active>
        <button className="row" onClick={inspect} aria-label={t('inspect')}>
          <span>{t(s.stage)}</span>
          <span className="row">
            <Users size={14} />
            {testers}
          </span>
          <span className="row">
            <Bug size={14} />
            {s.bugs.length}
          </span>
          {samples.length > 1 ? (
            <svg width="54" height="25" viewBox="0 0 54 25" aria-hidden>
              <polyline
                fill="none"
                stroke="#90eca6"
                strokeWidth="2"
                strokeLinejoin="round"
                points={samples
                  .map(
                    (v, i) =>
                      (i * 52) / (samples.length - 1) + ',' + (23 - v.bandwidthUtilizationPct * 0.2),
                  )
                  .join(' ')}
              />
            </svg>
          ) : (
            <span>{s.progress}%</span>
          )}
        </button>
        <button className="pill-stop" onClick={stop} title={t('stop')} aria-label={t('stop')}>
          <CircleStop size={19} />
        </button>
      </DynamicStatusPill>
    </div>
  )
}
export function AlignmentPreview({ s }: { s: ReportSnapshot }) {
  const ids = useMemo(
    () => new Set(align(s.config.profile).societyCohort.map((p) => p.id)),
    [s.config.profile],
  )
  return (
    <div className="star-card preview-stars">
      <Starfield
        mode={s.stage === 'aligning_crowd' && s.progress < 7 ? 'byStyle' : 'aligned'}
        selected={ids}
      />
    </div>
  )
}
export function MissionControl({
  s,
  stop,
  review,
  plaza,
}: {
  s: ReportSnapshot
  stop: () => void
  review: (id?: string) => void
  plaza: () => void
}) {
  const { t, locale } = useCopy()
  const finished = isTerminal(s.stage)
  const post = finished ? (s.posts.find((p) => p.bugId) ?? s.posts[0]) : s.posts.at(-1)
  const author = post && citizenById(post.citizenId)
  return (
    <div className="stack">
      <GlassSurface className="panel mission-top">
        <div className="row spread flex-wrap">
          <div>
            <div className="row">
              <span className={'pill ' + (s.config.duration === 'demo' ? '' : 'green')}>
                {t(s.config.duration === 'demo' ? 'simulated' : 'measured')}
              </span>
              <small>{new Date(s.createdAt).toLocaleTimeString(locale)}</small>
            </div>
            <h2>
              {s.config.scenario
                ? t(s.config.scenario)
                : s.config.mode === 'static'
                  ? t('static')
                  : s.config.target}
            </h2>
          </div>
          <div className="row">
            <CrowdFaces />
            <strong>{s.config.profile.cohortSize.toLocaleString(locale)}</strong>
          </div>
          {finished ? (
            s.stage === 'completed' && (
              <button className="btn primary" onClick={() => review()}>
                {t('viewVerdict')}
                <ArrowRight size={16} />
              </button>
            )
          ) : (
            <button className="btn" onClick={stop}>
              <CircleStop size={16} />
              {t('stop')}
            </button>
          )}
        </div>
        <div className="row spread">
          <strong>{t(s.stage)}</strong>
          <span>{s.progress}%</span>
        </div>
        <div className="progress-track">
          <span style={{ width: s.progress + '%' }} />
        </div>
        <ol className="stages">
          {stages.slice(1, 6).map((key, i) => {
            const complete = stages.indexOf(s.stage) > i + 1 && (!finished || s.stage === 'completed')
            return (
              <li key={key} className={complete ? 'done' : s.stage === key ? 'now' : ''}>
                {complete ? (
                  <Check size={15} />
                ) : s.stage === key ? (
                  <LoaderCircle className="spin" size={15} />
                ) : (
                  <span>{i + 1}</span>
                )}
                {t(key)}
              </li>
            )
          })}
        </ol>
        {s.notices.map((code) => (
          <p role="status" className="error" key={code}>
            {t(messageKey(code))}
          </p>
        ))}
      </GlassSurface>
      {s.stage === 'queued' || s.stage === 'aligning_crowd' ? (
        <AlignmentPreview s={s} />
      ) : (
        <>
          {post && author && (
            <button className="mission-post row glass" onClick={plaza}>
              <Avatar index={portraitIndex(author)} size={42} />
              <span>
                <span className="row flex-wrap">
                  <strong>{displayName(author, locale)}</strong>
                  <span className="pill">
                    {t('projections')} · {s.posts.length}
                  </span>
                </span>
                <span className="mission-quote" key={post.id}>
                  {post.message[locale]}
                </span>
              </span>
              <span className="text-action">
                {t('viewPlaza')}
                <ArrowRight size={16} />
              </span>
            </button>
          )}
          {(s.explorers.length > 0 || !finished) && <Filmstrip s={s} />}
          <div className={s.metrics.length || !finished ? 'engineering-grid' : ''}>
            {(s.metrics.length > 0 || !finished) && (
              <Telemetry metrics={s.metrics} brokenAt={s.peak.brokenAt} />
            )}
            <Findings s={s} review={s.stage === 'completed' ? review : undefined} />
          </div>
        </>
      )}
    </div>
  )
}
