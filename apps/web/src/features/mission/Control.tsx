import { Observations } from './Observations'
import { Avatar, portraitIndex } from '../../design/Hero'
import { Telemetry } from './Chart'
import { Filmstrip, Findings } from './Evidence'
import { motion } from 'framer-motion'
import { useCalm } from '../../design/motion'
import { useMemo } from 'react'
import { ArrowRight, Check, CircleStop, LoaderCircle } from 'lucide-react'
import {
  alignTest,
  citizenById,
  displayName,
  isTerminal,
  stages,
  type ReportSnapshot,
} from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { GlassSurface } from '../../design/primitives'
import { Starfield } from '../society/Starfield'
import { CrowdFaces } from '../launchpad/Launchpad'
import { messageKey } from './useMissions'
import './mission.css'
function AlignmentPreview({ s }: { s: ReportSnapshot }) {
  const cohort = useMemo(() => alignTest(s.config).societyCohort, [s.config])
  return (
    <div className="star-card preview-stars">
      <Starfield
        mode={s.stage === 'aligning_crowd' && s.progress < 7 ? 'byStyle' : 'aligned'}
        selected={cohort}
      />
    </div>
  )
}
export default function MissionControl({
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
  const skipped = s.notices.some((code) => code === 'publicReadOnly' || code === 'loadSkipped')
  const naming = (key: typeof s.stage) =>
    key === 'load_testing' && s.config.observe ? t('observePhase') : t(key)
  const calm = useCalm()
  const arrival = Math.floor(Math.max(0, s.posts.length - 1) / 14) * 14
  const post = finished ? (s.posts.find((p) => p.bugId) ?? s.posts[0]) : s.posts[arrival]
  const transition = calm ? { duration: 0 } : { type: 'spring' as const, stiffness: 230, damping: 29 }
  const showPlot = s.metrics.length > 0
  const layoutKey = [showPlot, Boolean(post), finished].join('/')
  const author = post && citizenById(post.citizenId)
  return (
    <div className="stack mission-workspace">
      <GlassSurface className="panel mission-top">
        <div className="row spread flex-wrap">
          <div className="mission-identity">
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
            {s.pilotId && (
              <small role="status">
                {t('refinedAudience')} · {t(s.config.profile.category)}
              </small>
            )}
          </div>
          <div className="row">
            <CrowdFaces count={s.config.profile.cohortSize} />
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
        <div className="row spread mission-progress">
          <strong>{naming(s.stage)}</strong>
          <span>{s.progress}%</span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label={naming(s.stage)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={s.progress}
        >
          <span style={{ width: s.progress + '%' }} />
        </div>
        <ol className="stages">
          {stages.slice(1, 6).map((key, i) => {
            if (key === 'load_testing' && skipped && !s.config.observe)
              return (
                <li key={key}>
                  <span>—</span>
                  {t('phaseSkipped')}
                </li>
              )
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
                {naming(key)}
              </li>
            )
          })}
        </ol>
        {s.notices.map((code) => (
          <p
            role="status"
            className={
              [
                'publicReadOnly',
                'loadSkipped',
                'privateImages',
                'assetsPending',
                'assetsRestricted',
              ].includes(code)
                ? 'small'
                : 'error'
            }
            key={code}
          >
            {t(messageKey(code))}
          </p>
        ))}
      </GlassSurface>
      <Observations s={s} />
      {s.stage === 'queued' || s.stage === 'aligning_crowd' ? (
        <AlignmentPreview s={s} />
      ) : (
        <>
          {post && author && (
            <motion.button
              initial={calm ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={transition}
              className="mission-post row glass"
              onClick={plaza}
            >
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
            </motion.button>
          )}
          {(s.explorers.length > 0 || !finished) && (
            <motion.div
              layout={calm ? false : 'position'}
              layoutDependency={layoutKey}
              transition={transition}
              className="mission-film"
              style={{ order: showPlot ? 1 : 0 }}
            >
              <Filmstrip s={s} />
            </motion.div>
          )}
          <motion.div
            layout={calm ? false : 'position'}
            layoutDependency={layoutKey}
            transition={transition}
            className={showPlot || !finished ? 'engineering-grid' : ''}
          >
            {(s.metrics.length > 0 || !finished) && (
              <Telemetry metrics={s.metrics} brokenAt={s.peak.brokenAt} />
            )}
            <Findings s={s} review={s.stage === 'completed' ? review : undefined} />
          </motion.div>
        </>
      )}
    </div>
  )
}
