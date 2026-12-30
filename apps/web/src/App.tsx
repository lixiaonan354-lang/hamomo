import { useMissions } from './features/mission/useMissions'
import { HistoryDrawer, LivePill } from './features/mission/Live'
import { Launchpad, type StudioDraft } from './features/launchpad/Launchpad'
import { AISettings } from './features/launchpad/Options'
import { OwnerControls } from './features/OwnerControls'
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useCalm } from './design/motion'
import { MotionConfig } from 'framer-motion'
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Globe2,
  Moon,
  Orbit,
  Rocket,
  Settings,
  History,
  Sun,
  Compass,
  Keyboard,
  Play,
} from 'lucide-react'
import {
  ProfileSchema,
  scenarioConfig,
  type Advisor,
  locales,
  displayName,
  generateCitizens,
  type CitizenPersona,
  type Locale,
} from '@hamomo/shared'
import { Dialog, DynamicStatusPill, FluidTabs, GlassSurface } from './design/primitives'
import { Hero, portraitIndex } from './design/Hero'
import { languageNames, preference, setLocale, shortNames, useCopy } from './i18n'

import { Dossier } from './features/society/Dossier'
import './features/society/society.css'
import type { GuideStep } from './features/showcase/Guide'
const Guide = lazy(() => import('./features/showcase/Guide'))
const MissionControl = lazy(() => import('./features/mission/Control'))
const Verdict = lazy(() => import('./features/verdict/Verdict'))
const SocietyPlaza = lazy(() => import('./features/society/SocietyPlaza'))
const Observatory = lazy(() => import('./features/society/Observatory'))
const Society = lazy(() => import('./features/society/Society'))
export const pages = ['launch', 'society', 'mission', 'verdict'] as const
export type Page = (typeof pages)[number]
// A deterministic prefix paints the five interactive portraits without allocating the full society.
const starters = generateCitizens(undefined, 128)
const mark =
  document.querySelector<HTMLLinkElement>('link[rel=icon]')?.href ??
  import.meta.env.BASE_URL + 'mark.svg'
const icons = { launch: Rocket, society: Orbit, mission: Activity, verdict: ClipboardCheck }
function guidePage(step: GuideStep): Page {
  return step === 4 ? 'verdict' : step === 2 ? 'mission' : 'society'
}
function currentPage(): Page {
  return pages.find((page) => '#' + page === location.hash) ?? 'launch'
}
function LanguagePicker() {
  const { locale, t } = useCopy()
  return (
    <label className="language row">
      <Globe2 size={17} />
      <span>{shortNames[locale]}</span>
      <ChevronDown size={13} />
      <select
        aria-label={t('language')}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
      >
        {locales.map((l) => (
          <option key={l} value={l}>
            {languageNames[l]}
          </option>
        ))}
      </select>
    </label>
  )
}
function Loading() {
  const { t } = useCopy()
  return (
    <div className="loading-page" aria-busy="true" role="status">
      <span className="sr-only">{t('loading')}</span>
      <div />
      <div />
      <div />
    </div>
  )
}
const commands = [
  ['1', 'launch'],
  ['2', 'society'],
  ['3', 'mission'],
  ['4', 'verdict'],
  ['/', 'search'],
  ['H', 'history'],
  ['T', 'cycleTheme'],
  ['?', 'shortcuts'],
  ['Esc', 'closeLayer'],
] as const
function Shortcuts({ close }: { close: () => void }) {
  const { t } = useCopy()
  return (
    <Dialog title={t('shortcuts')} onClose={close}>
      <dl className="keyboard-list">
        {commands.map(([key, name]) => (
          <div className="row spread" key={key}>
            <dt>{t(name)}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  )
}
function Empty({
  page,
  navigate,
  missions,
  cohortSize,
}: {
  cohortSize: number
  page: Page
  navigate: (page: Page) => void
  missions: ReturnType<typeof useMissions>
}) {
  const { t } = useCopy()
  const Icon = icons[page]
  const title = {
    launch: 'newMission',
    society: 'society',
    mission: 'noMissions',
    verdict: 'noReport',
  } as const
  return (
    <GlassSurface className="empty">
      <span className="empty-icon">
        <Icon size={28} />
      </span>
      <h2>{t(title[page])}</h2>
      <p>{t(`${page}Info`)}</p>
      <button
        className="btn primary"
        disabled={missions.sending}
        onClick={async () => {
          if (!missions.active && missions.connection !== 'showcase') return navigate('launch')
          if (
            missions.active ||
            (await missions.launch({ config: scenarioConfig('campus', cohortSize) }))
          )
            navigate('mission')
        }}
      >
        <Play size={15} fill="currentColor" />
        {t(
          missions.active
            ? 'resumeMission'
            : missions.connection === 'showcase'
              ? 'demoQuick'
              : 'newMission',
        )}
      </button>
      {missions.alert && (
        <p role="alert" className="error">
          {t(missions.alert)}
        </p>
      )}
      {page !== 'launch' && (
        <button className="text-action" onClick={() => navigate('launch')}>
          {t('backLaunch')}
          <ArrowRight size={16} />
        </button>
      )}
    </GlassSurface>
  )
}
import { Access } from './features/launchpad/Access'
import { PeopleContext } from './features/society/people'
export function App() {
  const { t, locale } = useCopy()
  const [profile, setProfile] = useState(() => ProfileSchema.parse({ category: 'general' }))
  const draft = useRef<StudioDraft | undefined>(undefined)
  const [advisor, setAdvisor] = useState<Advisor>({ provider: 'zero' })
  const [history, setHistory] = useState(false)
  const [sky, showSky] = useState<'allPool' | 'aligned' | undefined>(() =>
    location.hash === '#sky' ? 'allPool' : undefined,
  )
  const missions = useMissions()
  const inspect = () => navigate('mission')
  const [person, setPerson] = useState<CitizenPersona>()
  const [issue, setIssue] = useState<string>()
  const [thread, setThread] = useState<string>()
  const [searchRequest, requestSearch] = useState(0)
  const selection = useRef<{ id: string; selected: Set<string> } | undefined>(undefined)
  const [page, setPage] = useState(currentPage)
  const [plaza, setPlaza] = useState<'plaza' | 'universe'>('plaza')
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [settings, setSettings] = useState(false)
  const [keys, showKeys] = useState(false)
  const [guide, setGuide] = useState<{ step: GuideStep; played: boolean }>()
  const stage = missions.snapshot?.stage
  useEffect(() => {
    if (stage === 'cancelled' || stage === 'failed')
      setGuide((item) => (item?.played ? undefined : item))
  }, [stage])
  useEffect(() => {
    const change = () => {
      showSky(location.hash === '#sky' ? 'allPool' : undefined)
      setPage(currentPage())
      setGuide((item) => (item && guidePage(item.step) === currentPage() ? item : undefined))
      window.scrollTo?.({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  function dismissSky() {
    if (location.hash === '#sky') window.history.replaceState(window.history.state, '', '#launch')
    showSky(undefined)
  }
  function review(id?: string) {
    navigate('verdict')
    setIssue(id)
  }
  function navigate(next: Page) {
    setGuide(undefined)
    setIssue(undefined)
    setThread(undefined)
    if (next !== 'society') requestSearch(0)
    if (next === 'society') setPlaza('plaza')
    location.hash = next
    setPage(next)
  }
  function theme(isDark: boolean) {
    const name = isDark ? 'dark' : 'light'
    document.documentElement.dataset.theme = name
    preference('theme', name)
    setDark(isDark)
  }
  const changeStep = async (step: GuideStep) => {
    const played = guide?.played ?? false
    if (step === 2 && !played) {
      if (!(await missions.launch({ config: scenarioConfig('campus', profile.cohortSize) }))) {
        navigate('launch')
        return
      }
    }
    navigate(guidePage(step))
    if (step === 1) setPlaza('universe')
    setGuide({ step, played: played || step === 2 })
  }
  const keyPress = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.repeat ||
      event.isComposing ||
      event.defaultPrevented ||
      document.querySelector('dialog[open],.print-page')
    )
      return
    if (event.key === 'Escape') {
      setGuide(undefined)
      return
    }
    if (
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.closest('input,select,textarea,[role=textbox]'))
    )
      return
    const command = event.key.toLowerCase()
    const to = pages[Number(command) - 1]
    if (to) navigate(to)
    else if (command === '/') {
      navigate('society')
      setPlaza('universe')
      requestSearch((value) => value + 1)
    } else if (command === '?') showKeys(true)
    else if (command === 'h') setHistory(true)
    else if (command === 't') theme(!dark)
    else return
    event.preventDefault()
  })
  useEffect(() => {
    const keyListener = (e: KeyboardEvent) => keyPress(e)
    window.addEventListener('keydown', keyListener)
    return () => window.removeEventListener('keydown', keyListener)
  }, [])
  const calm = useCalm()
  const themeLabel = t(dark ? 'light' : 'dark')
  return (
    <PeopleContext.Provider value={{ ...missions.people, profile }}>
      <MotionConfig reducedMotion={calm ? 'always' : 'never'}>
        <header className="topbar">
          <div className="bar-content">
            <a href="#launch" className="brand">
              <img alt="" width="39" height="39" src={mark} />
              <span>Hamomo</span>
              <span className="hanzi">灰模</span>
            </a>
            <nav aria-label={t('nav')}>
              <FluidTabs
                className="nav-tabs"
                label={t('nav')}
                items={pages.map((value) => {
                  const Icon = icons[value]
                  return {
                    value,
                    label: (
                      <>
                        <Icon size={17} />
                        {t(value)}
                      </>
                    ),
                  }
                })}
                value={page}
                onChange={navigate}
              />
            </nav>
            <div className="row tools">
              <LanguagePicker />
              <span className="divider" />
              <button
                className="icon-button"
                title={themeLabel}
                aria-label={themeLabel}
                onClick={() => theme(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              <button
                className="icon-button"
                title={t('settings')}
                aria-label={t('settings')}
                onClick={() => setSettings(true)}
              >
                <Settings />
              </button>
            </div>
          </div>
        </header>
        {missions.active && missions.snapshot && (
          <LivePill s={missions.snapshot} inspect={inspect} stop={() => void missions.stop()} />
        )}
        <main className={'shell ' + (missions.active ? 'running' : '')}>
          {page === 'launch' && missions.connection === 'showcase' && <Access />}
          {page === 'launch' ? (
            <Hero
              count={profile.cohortSize}
              onExplore={() => showSky('allPool')}
              portrait={(idx, child) => {
                const p = starters.find(
                  (c) => portraitIndex(c) === idx && (idx === 6 ? c.age >= 61 : c.age < 35),
                )!
                return (
                  <button
                    aria-label={displayName(p, locale)}
                    title={displayName(p, locale)}
                    onClick={() => setPerson(p)}
                  >
                    {child}
                  </button>
                )
              }}
            />
          ) : (
            <div className="page-head">
              <h1>{t(page)}</h1>
              {page === 'society' && missions.snapshot?.experience && (
                <FluidTabs
                  className="explore-mode"
                  label={t('society')}
                  items={(['plaza', 'universe'] as const).map((value) => ({ value, label: t(value) }))}
                  value={plaza}
                  onChange={(v) => {
                    setGuide(undefined)
                    setPlaza(v)
                  }}
                />
              )}
              {page === 'mission' && (
                <button className="btn" onClick={() => setHistory(true)}>
                  <History size={16} />
                  {t('history')}
                </button>
              )}
            </div>
          )}
          {missions.disconnected && (
            <div className="glass row spread stream-retry" role="status">
              <span>{t('interrupted')}</span>
              <button className="btn" onClick={missions.reconnect}>
                {t('reconnect')}
              </button>
            </div>
          )}
          {page === 'mission' && missions.alert && (
            <p className="error" role="alert">
              {t(missions.alert)}
            </p>
          )}
          <Suspense fallback={<Loading />}>
            {page === 'launch' ? (
              <Launchpad
                onMap={() => showSky('aligned')}
                cache={draft}
                missions={missions}
                profile={profile}
                setProfile={setProfile}
                advisor={advisor}
                inspect={inspect}
                history={() => setHistory(true)}
                extra={(countValid) => (
                  <button
                    className="tour-start row"
                    disabled={missions.active || missions.sending || !countValid}
                    onClick={() => void changeStep(1)}
                  >
                    <Compass size={17} />
                    {t('tour')}
                    <span>{t('oneMinute')}</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              />
            ) : page === 'society' && missions.snapshot?.experience && plaza === 'plaza' ? (
              <SocietyPlaza
                key={missions.snapshot.id}
                s={missions.snapshot}
                review={review}
                focusPost={thread}
              />
            ) : page === 'society' ? (
              <Society
                connected={missions.connected}
                searchRequest={searchRequest}
                profile={profile}
                onChange={(next) => {
                  if (
                    draft.current &&
                    (next.category !== profile.category ||
                      next.roles !== profile.roles ||
                      next.devices !== profile.devices ||
                      next.minAge !== profile.minAge ||
                      next.maxAge !== profile.maxAge)
                  )
                    draft.current.auto = false
                  setProfile(next)
                }}
              />
            ) : page === 'mission' && missions.snapshot ? (
              <MissionControl
                s={missions.snapshot}
                stop={() => void missions.stop()}
                review={review}
                plaza={() => navigate('society')}
              />
            ) : page === 'verdict' && missions.snapshot?.stage === 'completed' ? (
              <Verdict
                key={missions.snapshot.id}
                s={missions.snapshot}
                focusIssue={issue}
                selection={selection}
                showPost={(id) => {
                  navigate('society')
                  setThread(id)
                }}
              />
            ) : (
              <Empty
                page={page}
                navigate={navigate}
                missions={missions}
                cohortSize={profile.cohortSize}
              />
            )}
          </Suspense>
          {person && <Dossier editable person={person} onClose={() => setPerson(undefined)} />}
          <div className="idle-indicator">
            <DynamicStatusPill>
              {t(missions.connected ? 'ready' : missions.serviceLabel)}
            </DynamicStatusPill>
            <button
              className="shortcut-hint row"
              onClick={() => showKeys(true)}
              title={t('shortcuts')}
              aria-label={t('shortcuts')}
            >
              <Keyboard size={16} /> <kbd>?</kbd>
            </button>
          </div>
        </main>
        {guide && (
          <Suspense fallback={null}>
            <Guide
              step={guide.step}
              played={guide.played}
              s={missions.snapshot}
              busy={missions.sending}
              close={() => setGuide(undefined)}
              change={(step) => void changeStep(step)}
            />
          </Suspense>
        )}
        {sky && (
          <Suspense fallback={null}>
            <Observatory group={sky} close={dismissSky} />
          </Suspense>
        )}
        {keys && <Shortcuts close={() => showKeys(false)} />}
        {history && (
          <HistoryDrawer missions={missions} onClose={() => setHistory(false)} inspect={inspect} />
        )}
        {settings && (
          <Dialog title={t('settings')} onClose={() => setSettings(false)}>
            <div className="row spread appearance">
              <span>{t('appearance')}</span>
              <FluidTabs
                items={[
                  { value: 'light', label: t('light') },
                  { value: 'dark', label: t('dark') },
                ]}
                value={dark ? 'dark' : 'light'}
                onChange={(v) => theme(v === 'dark')}
                label={t('appearance')}
              />
            </div>
            <div className="row spread">
              <span>{t('language')}</span>
              <LanguagePicker />
            </div>
            <OwnerControls />
            {missions.connected ? (
              <AISettings
                advisor={advisor}
                onSave={(v) => {
                  setAdvisor(v)
                  setSettings(false)
                }}
              />
            ) : (
              <div className="stack options">
                <h3>{t('intelligence')}</h3>
                <p className="small">{t('showcasePrivacy')}</p>
                <button className="btn primary" onClick={() => setSettings(false)}>
                  {t('save')}
                </button>
              </div>
            )}
          </Dialog>
        )}
      </MotionConfig>
    </PeopleContext.Provider>
  )
}
