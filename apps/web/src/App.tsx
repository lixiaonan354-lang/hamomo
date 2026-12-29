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
  Sun,
} from 'lucide-react'
import { locales, displayName, getCitizens, type CitizenPersona, type Locale } from '@hamomo/shared'
import { Dialog, DynamicStatusPill, FluidTabs, GlassSurface } from './design/primitives'
import { Hero } from './design/Hero'
import { languageNames, preference, setLocale, shortNames, useCopy } from './i18n'

import { Dossier } from './features/society/Dossier'
import './features/society/society.css'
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
  const [person, setPerson] = useState<CitizenPersona>()
  const [page, setPage] = useState(currentPage)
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
  function navigate(next: Page) {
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
      <main className="shell">
        {page === 'launch' ? (
          <Hero
            onExplore={() => navigate('society')}
            portrait={(idx, child) => {
              const p = getCitizens().find(
                (c) => c.nameIndex % 9 === idx && (idx === 6 ? c.age >= 61 : c.age < 35),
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
          </div>
        )}
        <Suspense fallback={<p role="status">{t('loading')}</p>}>
          {page === 'society' ? <Society /> : <Empty page={page} navigate={navigate} />}
        </Suspense>
        {person && <Dossier person={person} onClose={() => setPerson(undefined)} />}
        <div className="idle-indicator">
          <DynamicStatusPill />
        </div>
      </main>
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
        </Dialog>
      )}
    </MotionConfig>
  )
}
