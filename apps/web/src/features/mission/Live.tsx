import { Bug, ChevronRight, CircleStop, History, Users } from 'lucide-react'
import type { ReportSnapshot } from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { Dialog, DynamicStatusPill } from '../../design/primitives'
import type { MissionRow, MissionState } from './useMissions'
import './live.css'
function MissionTitle({ row }: { row: MissionRow }) {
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
