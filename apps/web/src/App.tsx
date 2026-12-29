import { useMissions } from './features/mission/useMissions'
import { HistoryDrawer, LivePill, MissionControl } from './features/mission/Control'
import { Launchpad } from './features/launchpad/Launchpad'
import { AISettings } from './features/launchpad/Options'
import { lazy, Suspense, useEffect, useState } from 'react'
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
} from 'lucide-react'
import {
  ProfileSchema,
  type Advisor,
  locales,
  displayName,
  getCitizens,
  type CitizenPersona,
  type Locale,
} from '@hamomo/shared'
import { Dialog, DynamicStatusPill, FluidTabs, GlassSurface } from './design/primitives'
import { Hero, portraitIndex } from './design/Hero'
import { languageNames, preference, setLocale, shortNames, useCopy } from './i18n'

import { Dossier } from './features/society/Dossier'
import './features/society/society.css'
const Verdict = lazy(() => import('./features/verdict/Verdict'))
const SocietyPlaza = lazy(() => import('./features/society/SocietyPlaza'))
const Society = lazy(() => import('./features/society/Society'))
export const pages = ['launch', 'society', 'mission', 'verdict'] as const
export type Page = (typeof pages)[number]
const icons = { launch: Rocket, society: Orbit, mission: Activity, verdict: ClipboardCheck }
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
export function Empty({ page, navigate }: { page: Page; navigate: (page: Page) => void }) {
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
      {page !== 'launch' && (
        <button className="text-action" onClick={() => navigate('launch')}>
          {t('backLaunch')}
          <ArrowRight size={16} />
        </button>
      )}
    </GlassSurface>
  )
}
export function App() {
  const { t, locale } = useCopy()
  const [profile, setProfile] = useState(() => ProfileSchema.parse({ category: 'saas' }))
  const [advisor, setAdvisor] = useState<Advisor>({ provider: 'zero' })
  const [history, setHistory] = useState(false)
  const missions = useMissions()
  const inspect = () => navigate('mission')
  const [person, setPerson] = useState<CitizenPersona>()
  const [issue, setIssue] = useState<string>()
  const [page, setPage] = useState(currentPage)
  const [plaza, setPlaza] = useState<'plaza' | 'universe'>('plaza')
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  const [settings, setSettings] = useState(false)
  useEffect(() => {
    const change = () => {
      setPage(currentPage())
      window.scrollTo?.({ top: 0, behavior: 'instant' })
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  function review(id?: string) {
    navigate('verdict')
    setIssue(id)
  }
  function navigate(next: Page) {
    setIssue(undefined)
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
  const themeLabel = t(dark ? 'light' : 'dark')
  return (
    <MotionConfig reducedMotion="user">
      <header className="topbar">
        <div className="bar-content">
          <a href="#launch" className="brand">
            <img alt="" width="39" height="39" src={import.meta.env.BASE_URL + 'mark.svg'} />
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
        {page === 'launch' ? (
          <Hero
            onExplore={() => {
              navigate('society')
              setPlaza('universe')
            }}
            portrait={(idx, child) => {
              const p = getCitizens().find(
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
                onChange={setPlaza}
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
        <Suspense fallback={<p role="status">{t('loading')}</p>}>
          {page === 'launch' ? (
            <Launchpad
              missions={missions}
              profile={profile}
              setProfile={setProfile}
              advisor={advisor}
              inspect={inspect}
              history={() => setHistory(true)}
            />
          ) : page === 'society' && missions.snapshot?.experience && plaza === 'plaza' ? (
            <SocietyPlaza key={missions.snapshot.id} s={missions.snapshot} review={review} />
          ) : page === 'society' ? (
            <Society profile={profile} onChange={setProfile} />
          ) : page === 'mission' && missions.snapshot ? (
            <MissionControl
              s={missions.snapshot}
              stop={() => void missions.stop()}
              review={review}
              plaza={() => navigate('society')}
            />
          ) : page === 'verdict' && missions.snapshot?.stage === 'completed' ? (
            <Verdict key={missions.snapshot.id} s={missions.snapshot} focusIssue={issue} />
          ) : (
            <Empty page={page} navigate={navigate} />
          )}
        </Suspense>
        {person && <Dossier person={person} onClose={() => setPerson(undefined)} />}
        <div className="idle-indicator">
          <DynamicStatusPill>{t(missions.connected ? 'ready' : 'sandbox')}</DynamicStatusPill>
        </div>
      </main>
      {history && (
        <HistoryDrawer missions={missions} onClose={() => setHistory(false)} inspect={inspect} />
      )}
      {settings && (
        <Dialog title={t('settings')} onClose={() => setSettings(false)}>
          <div className="row spread">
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
          <AISettings
            advisor={advisor}
            onSave={(v) => {
              setAdvisor(v)
              setSettings(false)
            }}
          />
        </Dialog>
      )}
    </MotionConfig>
  )
}
