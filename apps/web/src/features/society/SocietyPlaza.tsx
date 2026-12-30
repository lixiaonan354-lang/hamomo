import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Bug,
  Check,
  ChevronDown,
  Languages,
  MessageCircle,
  MessagesSquare,
  SlidersHorizontal,
  ThumbsUp,
} from 'lucide-react'
import {
  aesthetics,
  axes,
  citizenById,
  reportCitizen,
  describe,
  devices,
  displayName,
  locales,
  scorePerson,
  sentiments,
  signals,
  traits,
  type BugFinding,
  type CitizenPersona,
  type Locale,
  type ReportSnapshot,
  type SocietyPost,
} from '@hamomo/shared'
import { useCopy, shortNames } from '../../i18n'
import { Dialog, FluidTabs, GlassSurface } from '../../design/primitives'
import { Select } from '../../design/fields'
import { Avatar, portraitIndex } from '../../design/Hero'
import { Evidence, actionKey } from '../mission/Evidence'
import { Dossier } from './Dossier'
import { Insights } from './Insights'
import './plaza.css'

export function Journey({ s, person }: { s: ReportSnapshot; person: CitizenPersona }) {
  const { t, locale } = useCopy()
  const steps = s.explorers.filter((step) => step.citizenId === person.id)
  const scores = scorePerson(person, signals(s))
  return (
    <section>
      <h3>{t('forecastJourney')}</h3>
      <div className="personal-metrics">
        {axes.map((axis) => (
          <div key={axis}>
            <small>{t(axis)}</small>
            <strong>{scores[axis]}</strong>
          </div>
        ))}
      </div>
      {steps.length ? (
        <>
          <h3>{t('journey')}</h3>
          <div className="journey">
            {steps.map((step, i) => (
              <div key={i} className="row">
                <small>{(step.at / 1000).toFixed(2)}s</small>
                <span>
                  {t(actionKey(step))} {step.detail}
                </span>
                {step.timing && <small>{step.timing.load} ms</small>}
              </div>
            ))}
          </div>
        </>
      ) : (
        <p>{t('noJourney')}</p>
      )}
      {s.posts
        .filter((post) => post.citizenId === person.id)
        .map((post) => (
          <p key={post.id} className="citizen-quote">
            {post.message[locale]}
          </p>
        ))}
    </section>
  )
}
const colors = { delighted: 'green', constructive: '', frustrated: 'amber', alert: 'red' }
function Post({
  config,
  post,
  language,
  open,
  showIssue,
}: {
  config: ReportSnapshot['config']
  post: SocietyPost
  language: Locale
  open: (p: CitizenPersona) => void
  showIssue: (id: string) => void
}) {
  const { t, locale } = useCopy()
  const p = reportCitizen(post.citizenId, config)
  if (!p) return null
  const hue = (p.surnameIndex * 97 + p.nameIndex * 8) % 360
  const strongest = traits.reduce((max, key) => (p.big5[max] >= p.big5[key] ? max : key))
  return (
    <div id={'voice-' + post.id} tabIndex={-1} className={'post' + (post.parentId ? ' reply' : '')}>
      <div className="row post-head">
        <button className="row post-author" onClick={() => open(p)}>
          {post.parentId ? (
            <span
              aria-hidden
              className="monogram"
              style={{
                background:
                  'linear-gradient(140deg,hsl(' + hue + ' 56% 53%),hsl(' + (hue + 38) + ' 64% 34%))',
              }}
            >
              {displayName(p, locale).slice(0, 1)}
            </span>
          ) : (
            <Avatar size={41} index={portraitIndex(p)} />
          )}
          <span>
            <strong>{displayName(p, locale)}</strong>
            <small>
              {describe(p.role, locale)} · {describe(p.device, locale)} ·{' '}
              {describe(p.networkTier, locale)}
            </small>
          </span>
        </button>
        <span className={'pill ' + colors[post.sentiment]}>{t(post.sentiment)}</span>
      </div>
      <p lang={language}>{post.message[language]}</p>
      <div className="row post-foot flex-wrap">
        {post.bugId && (
          <button
            className="text-action issue-link"
            aria-label={t('inspectIssue', { id: post.bugId })}
            onClick={() => showIssue(post.bugId!)}
          >
            <Bug size={13} />
            {post.bugId}
            <ArrowUpRight size={13} />
          </button>
        )}
        {!post.parentId && (
          <>
            <span>{describe(p.aestheticPreference, locale)}</span>
            <span>{p.outlier ? t('outlier') : describe(strongest, locale)}</span>
          </>
        )}
        <small className="row">
          <ThumbsUp size={14} />
          {t('agrees', { n: post.agrees })}
        </small>
      </div>
    </div>
  )
}
type Sentiment = (typeof sentiments)[number] | 'all'
type Style = (typeof aesthetics)[number] | 'all'
type Device = (typeof devices)[number] | 'all'
const allMoods = ['all', ...sentiments] as const
export default function SocietyPlaza({
  s,
  review,
  focusPost,
}: {
  focusPost?: string
  s: ReportSnapshot
  review?: (id: string) => void
}) {
  const { t, locale } = useCopy()
  const [person, setPerson] = useState<CitizenPersona>()
  const [bug, setBug] = useState<BugFinding>()
  const [language, translate] = useState<Locale>()
  const [mood, setMood] = useState<Sentiment>('all')
  const [style, setStyle] = useState<Style>('all')
  const [device, setDevice] = useState<Device>('all')
  const [filter, setFilter] = useState(false)
  const [limit, more] = useState(() => {
    const hit = s.posts.find((p) => p.id === focusPost)
    if (!hit) return 6
    const index = s.posts.filter((p) => !p.parentId).findIndex((p) => p.id === (hit.parentId ?? hit.id))
    return Math.max(6, index + 1)
  })
  useEffect(() => {
    if (!focusPost) return
    const frame = requestAnimationFrame(() => {
      const post = document.getElementById('voice-' + focusPost)
      post?.focus({ preventScroll: true })
      post?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [focusPost])
  const [view, switchTo] = useState<'voices' | 'insights'>('voices')
  const matches = (post: SocietyPost) => {
    const p = citizenById(post.citizenId)
    return (
      (mood === 'all' || post.sentiment === mood) &&
      (device === 'all' || p?.device === device) &&
      (style === 'all' || style === p?.aestheticPreference)
    )
  }
  const threads = s.posts
    .filter((p) => !p.parentId)
    .flatMap((parent) => {
      const replies = s.posts.filter((r) => r.parentId === parent.id)
      if (matches(parent)) return [[parent, ...replies.filter((r) => matches(r))]]
      return replies.filter(matches).map((r) => [r])
    })
  const showIssue = (id: string) =>
    s.stage === 'completed' && review ? review(id) : setBug(s.bugs.find((b) => b.id === id))
  const filtered = style !== 'all' || device !== 'all'
  const reset = () => {
    setMood('all')
    setStyle('all')
    setDevice('all')
    more(6)
  }
  if (!s.experience) return null
  return (
    <div className="plaza">
      <div className="row spread run-context flex-wrap">
        <div className="row flex-wrap">
          <span className="pill">{t('projections')}</span>
          <strong>
            {s.config.scenario
              ? t(s.config.scenario)
              : s.config.mode === 'static'
                ? t('static')
                : s.config.target}
          </strong>
        </div>
        <small>{t('projectionHint')}</small>
      </div>
      <FluidTabs
        className="plaza-choice"
        label={t('plaza')}
        items={(['voices', 'insights'] as const).map((value) => ({ value, label: t(value) }))}
        value={view}
        onChange={switchTo}
      />
      <div className={'plaza-layout focus-' + view}>
        <div className="stack discussion">
          <GlassSurface className="panel discussion-head">
            <div className="row spread flex-wrap">
              <h2 className="row">
                <MessagesSquare size={20} />
                {t('voices')} <span className="pill">{s.posts.length}</span>
              </h2>
              <div className="row">
                <label className="translate row">
                  <Languages size={16} />
                  {t('translateFeed')} · {shortNames[language ?? locale]}
                  <ChevronDown size={14} />
                  <select
                    aria-label={t('translateFeed')}
                    value={language ?? locale}
                    onChange={(e) => translate(e.currentTarget.value as Locale)}
                  >
                    {locales.map((l) => (
                      <option key={l} value={l}>
                        {shortNames[l]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className={'icon-button ' + (filtered ? 'is-filtered' : '')}
                  aria-label={t('filter')}
                  title={t('filter')}
                  aria-expanded={filter}
                  onClick={() => setFilter(!filter)}
                >
                  <SlidersHorizontal size={17} />
                </button>
              </div>
            </div>
            <div className="row flex-wrap mood-row" role="group" aria-label={t('sentiment')}>
              {allMoods.map((key) => (
                <button
                  key={key}
                  aria-pressed={key === mood}
                  className={'mood ' + (key === 'all' ? '' : colors[key])}
                  onClick={() => {
                    setMood(key)
                    more(6)
                  }}
                >
                  {key === mood ? <Check size={13} /> : <i />}
                  {t(key)}
                </button>
              ))}
            </div>
            {filter && (
              <div className="post-filters">
                <Select
                  label={t('style')}
                  value={style}
                  values={['all', ...aesthetics] as const}
                  format={(key) => (key === 'all' ? t(key) : describe(key, locale))}
                  onChange={setStyle}
                />
                <Select
                  label={t('device')}
                  value={device}
                  values={['all', ...devices] as const}
                  format={(key) => (key === 'all' ? t(key) : describe(key, locale))}
                  onChange={setDevice}
                />
                <button className="text-action" onClick={reset}>
                  {t('reset')}
                </button>
              </div>
            )}
          </GlassSurface>
          {!threads.length &&
            (s.posts.length ? (
              <GlassSurface className="empty">
                <MessageCircle size={25} />
                <p>{t('noPosts')}</p>
                {!filter && (
                  <button className="text-action" onClick={reset}>
                    {t('reset')}
                  </button>
                )}
              </GlassSurface>
            ) : (
              <div className="skeleton" />
            ))}
          {threads.slice(0, limit).map((thread) => (
            <article className="glass thread" key={thread[0]!.id}>
              {thread.map((post) => (
                <Post
                  config={s.config}
                  key={post.id}
                  post={post}
                  language={language ?? locale}
                  open={setPerson}
                  showIssue={showIssue}
                />
              ))}
            </article>
          ))}
          {threads.length > limit && (
            <button className="btn" onClick={() => more(limit + 6)}>
              {t('morePosts')} <ChevronDown size={15} />
            </button>
          )}
        </div>
        <Insights experience={s.experience} config={s.config} />
      </div>
      {person && (
        <Dossier person={person} onClose={() => setPerson(undefined)}>
          <Journey s={s} person={person} />
        </Dossier>
      )}
      {bug && (
        <Dialog title={bug.id + ' · ' + t(bug.kind)} onClose={() => setBug(undefined)}>
          <Evidence bug={bug} />
        </Dialog>
      )}
    </div>
  )
}
