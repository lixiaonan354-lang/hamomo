import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crosshair,
  Focus,
  Layers,
  Eclipse,
  Minus,
  Orbit,
  Pause,
  Play,
  Plus,
  Waves,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Telescope,
  X,
} from 'lucide-react'
import {
  citizenById,
  perspectiveOf,
  citizensFor,
  connections,
  describe,
  displayName,
  rankAudience,
  type CitizenPersona,
} from '@hamomo/shared'
import { useCalm } from '../../design/motion'
import { Avatar, portraitIndex } from '../../design/Hero'
import { useCopy, preference } from '../../i18n'
import { Starfield } from './Starfield'
import { Dossier } from './Dossier'
import { modes, type Mode } from './layout'
import { secrets, type Secret } from './phenomena'
import type { Galaxy } from './galaxy'
import { farLimit, nearLimit } from './camera'
import { usePeople } from './people'
import { goals } from './PersonalityEditor'
import './observatory.css'

type Panel = 'find' | 'groups' | 'secrets'
type Choice = { id: string }
type Props = {
  close: () => void
  initial?: string
  group?: Mode
}
function discovered() {
  const value = preference('constellations')?.split(',') ?? []
  return secrets.filter((key) => value.includes(key))
}
const labels = {
  gravity: ['gravityTitle', 'gravityHint'],
  meteor: ['meteorsTitle', 'meteorsHint'],
  origin: ['originTitle', 'originHint'],
  voyager: ['voyagerTitle', 'voyagerHint'],
} as const

function SearchPanel({
  people,
  choose,
}: {
  people: CitizenPersona[]
  choose: (p: CitizenPersona) => void
}) {
  const { t, locale } = useCopy()
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
  }, [])
  const needle = query.trim().toLowerCase()
  const results = useMemo(() => {
    const raw = needle.replace(/^hm-?/, '')
    const number = /^\d{1,5}$/.test(raw) ? Number(raw) : 0
    const exact = people[number - 1]
    const matches: CitizenPersona[] = exact ? [exact] : []
    for (const p of people) {
      if (matches.length >= 7) break
      if (
        p !== exact &&
        (!needle ||
          p.id.toLowerCase().includes(needle) ||
          displayName(p, locale).toLowerCase().includes(needle) ||
          p.name.toLowerCase().includes(needle))
      )
        matches.push(p)
    }
    return matches
  }, [needle, locale, people])
  return (
    <div className="sky-search">
      <label className="row">
        <Search size={17} />
        <input
          type="search"
          aria-label={t('search')}
          autoComplete="off"
          autoCapitalize="off"
          placeholder={t('findHelp')}
          ref={input}
          value={query}
          maxLength={64}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && results[0]) choose(results[0])
          }}
        />
      </label>
      {!results.length && <p>{t('matchNone')}</p>}
      <ul>
        {results.map((p) => (
          <li key={p.id}>
            <button className="row" onClick={() => choose(p)}>
              <Avatar index={portraitIndex(p)} size={38} />
              <span>
                <b>{displayName(p, locale)}</b>
                <small>
                  {p.id} · {describe(p.role, locale)}
                </small>
              </span>
              <ArrowUpRight size={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Inspector({
  person,
  people,
  choose,
  close,
  open,
  player,
}: {
  person: CitizenPersona
  people: CitizenPersona[]
  choose: (p: CitizenPersona) => void
  close: () => void
  open: (edit: boolean) => void
  player: RefObject<Galaxy | undefined>
}) {
  const { t, locale } = useCopy()
  const { edits, profile } = usePeople()
  const peers = connections(person.id)
  const status = edits[person.id] ? 'mindManual' : profile.adaptive ? 'mindTask' : 'mindDefault'
  return (
    <aside className="star-panel sky-glass" aria-label={t('dossier')}>
      <div className="row current-person">
        <button
          className="focus-person"
          title={t('focusStar')}
          aria-label={t('focusStar')}
          onClick={() => player.current?.select(person.id, 'one')}
        >
          <Avatar index={portraitIndex(person)} size={52} />
          <Focus size={14} />
        </button>
        <div className="sky-bio" aria-live="polite">
          <small>
            {person.id}
            <span> · </span>
            {t(status)}
          </small>
          <h2>{displayName(person, locale)}</h2>
          <p>
            {describe(person.role, locale)} · {t('ageValue', { age: person.age })}
            <span className="sky-priority"> · {t(perspectiveOf(person))}</span>
          </p>
        </div>
        <button aria-label={t('dismissStar')} className="sky-button" onClick={close}>
          <X />
        </button>
      </div>
      <div className="sky-facts">
        <div>
          <small>{t('patience')}</small>
          <b>{t('seconds', { n: person.patienceSeconds })}</b>
        </div>
        <div>
          <small>{t('sensitivity')}</small>
          <b>{person.bugSensitivity}/10</b>
        </div>
        <div>
          <small>{t('device')}</small>
          <b>{describe(person.device, locale)}</b>
        </div>
      </div>
      {profile.category !== 'general' && (
        <span className="sky-purpose">
          {t(profile.category)} · {t(goals[profile.category])}
        </span>
      )}
      <div className="sky-bonds">
        <div className="row spread">
          <span className="row">
            <Orbit size={16} />
            {peers.length ? t('tieCount', { n: peers.length }) : t('tiesNone')}
          </span>
          <button
            className="sky-fit"
            title={t('fitTies')}
            aria-label={t('fitTies')}
            onClick={() => player.current?.select(person.id)}
          >
            <Crosshair size={17} />
          </button>
        </div>
        {peers.length > 0 && (
          <div className="connections" aria-label={t('tieNote')}>
            {peers.map((peer) => {
              const p = citizenById(peer.id, people)!
              const name = displayName(p, locale),
                group = t(peer.tie)
              const hint = t('friendStars', { name, group })
              return (
                <button title={hint} key={p.id} data-peer={p.id} onClick={() => choose(p)}>
                  <Avatar index={portraitIndex(p)} size={32} />
                  <span>
                    <b>{name}</b> <small>{group}</small>
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {peers.length > 0 && <small className="tie-note">{t('tieNote')}</small>}
      </div>
      <div className="row sky-actions">
        <button className="sky-profile" onClick={() => open(false)}>
          {t('showProfile')}
          <ChevronRight size={15} />
        </button>
        <button className="sky-edit" onClick={() => open(true)}>
          <SlidersHorizontal size={15} />
          {t('editMind')}
        </button>
      </div>
    </aside>
  )
}

export default function Observatory({ initial, close, group = 'allPool' }: Props) {
  const { locale, t } = useCopy()
  const { profile, edits } = usePeople()
  const people = useMemo(() => citizensFor(profile, edits), [profile, edits])
  const [mode, setMode] = useState<Mode>(group)
  const [panel, setPanel] = useState<Panel>()
  const [dossier, showDossier] = useState<'read' | 'edit'>()
  const [choice, setChoice] = useState<Choice | undefined>(() =>
    initial ? { id: initial } : undefined,
  )
  const [scale, setScale] = useState(1)
  const [found, setFound] = useState(discovered)
  const [toast, notify] = useState<{ key: Secret }>()
  const selected = choice && citizenById(choice.id, people)
  const active = useMemo(
    () => (mode === 'aligned' ? rankAudience(profile, people).slice(0, profile.cohortSize) : people),
    [mode, profile, people],
  )
  const reduced = useCalm()
  const [paused, pause] = useState(reduced)
  const player = useRef<Galaxy>(undefined)
  const dialog = useRef<HTMLDialogElement>(null)
  const lastPanel = useRef<Panel>(undefined)
  useEffect(() => {
    if (panel && panel !== 'find') {
      dialog.current
        ?.querySelector<HTMLElement>('.sky-pop [aria-pressed="true"],.sky-pop [data-egg]')
        ?.focus({ preventScroll: true })
    } else if (!panel && lastPanel.current) {
      dialog.current
        ?.querySelector<HTMLElement>('.sky-' + lastPanel.current)
        ?.focus({ preventScroll: true })
    }
    lastPanel.current = panel
  }, [panel])
  useEffect(() => {
    pause(reduced)
  }, [reduced])
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(() => {
    if (!toast) return
    const handle = window.setTimeout(() => notify(undefined), 2630)
    return () => window.clearTimeout(handle)
  }, [toast])
  function unlock(key: Secret) {
    if (!found.includes(key)) {
      const next = [...found, key]
      preference('constellations', next.join(','))
      setFound(next)
    }
    notify({ key })
  }
  function play(key?: Secret) {
    player.current?.secret(key)
    if (key) unlock(key)
    else notify(undefined)
  }
  function discover(id: string, replay: boolean) {
    const egg = id === 'HM-00001' ? 'origin' : !connections(id).length ? 'voyager' : undefined
    play(egg && (replay || !found.includes(egg)) ? egg : undefined)
  }
  function choose(person: CitizenPersona, fromSearch = false, replay = false) {
    if (fromSearch && !active.includes(person)) setMode('allPool')
    setPanel(undefined)
    if (person.id === choice?.id) player.current?.select(person.id, 'one')
    else setChoice({ id: person.id })
    discover(person.id, replay)
  }
  const visit = useEffectEvent((id: string) => discover(id, false))
  useEffect(() => {
    if (initial) visit(initial)
  }, [initial])
  function unselect() {
    setChoice(undefined)
    play()
  }
  function home() {
    setPanel(undefined)
    unselect()
    player.current?.home()
  }
  function reveal(key: Secret) {
    setPanel(undefined)
    if (key === 'gravity') {
      home()
      play('gravity')
    } else if (key === 'meteor') {
      home()
      player.current?.zoom(farLimit)
    } else if (key === 'origin') choose(people[0]!, true, true)
    else {
      const lone = people.find((p) => !connections(p.id).length)
      if (lone) choose(lone, true, true)
    }
  }
  function toggle(key: Panel) {
    setPanel((v) => (v === key ? undefined : key))
  }
  function keyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (
      panel ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.target instanceof HTMLInputElement ||
      dossier
    )
      return
    const sky = player.current
    if (!sky) return
    switch (event.key) {
      case 'ArrowLeft':
        sky.pan(80, 0)
        break
      case 'ArrowRight':
        sky.pan(-80, 0)
        break
      case 'ArrowDown':
        sky.pan(0, -80)
        break
      case 'ArrowUp':
        sky.pan(0, 80)
        break
      case '+':
      case '=':
        sky.zoom(1.6)
        break
      case '-':
        sky.zoom(1 / 1.6)
        break
      case '0':
        home()
        break
      case '/':
        setPanel('find')
        break
      default:
        return
    }
    event.preventDefault()
  }
  const zoomText =
    (scale < 1 ? scale.toFixed(2) : scale < 10 ? +scale.toFixed(1) : Math.round(scale)) + '×'
  return (
    <>
      <dialog
        ref={dialog}
        className={'observatory' + (selected ? ' has-star' : '')}
        aria-label={t('mapTitle')}
        onCancel={(e) => {
          e.preventDefault()
          if (panel) setPanel(undefined)
          else close()
        }}
        onKeyDown={keyDown}
      >
        <Starfield
          mode={mode}
          selected={active}
          onPick={(p) => choose(p)}
          onEmpty={unselect}
          player={player}
          paused={paused}
          focused={selected?.id}
          onScale={setScale}
          onSecret={unlock}
        />
        <div className="sky-chrome">
          <header className="sky-bar" inert={!!panel}>
            <button
              className="sky-button sky-glass sky-back"
              onClick={close}
              title={t('collapseSky')}
              aria-label={t('collapseSky')}
            >
              <ChevronLeft />
            </button>
            <div className="map-title">
              <h1>{t('mapTitle')}</h1>
              <small>{t('starSpeech', { n: active.length.toLocaleString(locale) })}</small>
            </div>
            <div className="sky-glass sky-tools">
              <button
                className="sky-button sky-find"
                aria-expanded={panel === 'find'}
                title={t('searchSky')}
                aria-label={t('searchSky')}
                onClick={() => toggle('find')}
              >
                <Search />
              </button>
              <button
                className="sky-button sky-groups"
                aria-expanded={panel === 'groups'}
                title={t('mapFilter')}
                aria-label={t('mapFilter')}
                onClick={() => toggle('groups')}
              >
                <Layers />
              </button>
              <button
                className="sky-button sky-secrets"
                aria-expanded={panel === 'secrets'}
                title={t('secretsTitle')}
                aria-label={t('secretsTitle')}
                onClick={() => toggle('secrets')}
              >
                <Sparkles />
              </button>
            </div>
          </header>
          {!selected && scale < 5 && (
            <div className="sky-welcome">
              <strong>{t('mapIntro')}</strong>
              <span className="desk-hint">{t('mapDesktop')}</span>
              <span className="touch-hint">{t('mapTouch')}</span>
              <span className="sr-only">{t('starShortcut')}</span>
            </div>
          )}
          <div className="sky-controls sky-glass" inert={!!panel}>
            <button
              className="sky-button sky-pause"
              aria-label={t(paused ? 'playSky' : 'pauseSky')}
              title={t(paused ? 'playSky' : 'pauseSky')}
              onClick={() => pause((v) => !v)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
            <i />
            <button
              className="sky-button sky-zoom-out"
              title={t('diminish')}
              aria-label={t('diminish')}
              disabled={scale <= farLimit + 0.001}
              onClick={() => player.current?.zoom(1 / 1.8)}
            >
              <Minus />
            </button>
            <button
              className="sky-button sky-home"
              aria-label={zoomText + ' · ' + t('resetMap')}
              title={t('resetMap')}
              onClick={home}
            >
              <span>{zoomText}</span>
            </button>
            <button
              className="sky-button sky-zoom-in"
              title={t('enlarge')}
              aria-label={t('enlarge')}
              disabled={scale >= nearLimit - 0.001}
              onClick={() => player.current?.zoom(1.8)}
            >
              <Plus />
            </button>
            <i />
            <button
              className="sky-button sky-random"
              aria-label={t('newStar')}
              title={t('newStar')}
              onClick={() => choose(active[Math.floor(Math.random() * active.length)]!)}
            >
              <Compass />
            </button>
          </div>
          {selected && (
            <div className="sky-inspection" inert={!!panel}>
              <Inspector
                key={selected.id}
                person={selected}
                people={people}
                player={player}
                choose={(p) => choose(p, true)}
                close={unselect}
                open={(edit) => showDossier(edit ? 'edit' : 'read')}
              />
            </div>
          )}
          {toast && !panel && (
            <div className="sky-toast sky-glass" role="status">
              <Sparkles size={15} />
              {t(labels[toast.key][0])}
            </div>
          )}
          {panel && (
            <>
              <button
                aria-label={t('close')}
                tabIndex={-1}
                className="sky-shade"
                onClick={() => setPanel(undefined)}
              />
              <section
                className="sky-pop sky-glass"
                role="dialog"
                aria-modal="true"
                aria-labelledby="sky-panel-title"
              >
                <div className="row spread">
                  <h2 id="sky-panel-title">
                    {t(
                      panel === 'find'
                        ? 'searchSky'
                        : panel === 'groups'
                          ? 'mapFilter'
                          : 'secretsTitle',
                    )}
                  </h2>
                  <button
                    className="sky-button"
                    aria-label={t('close')}
                    onClick={() => setPanel(undefined)}
                  >
                    <X />
                  </button>
                </div>
                {panel === 'find' ? (
                  <SearchPanel people={people} choose={(p) => choose(p, true)} />
                ) : panel === 'groups' ? (
                  modes.map((value) => (
                    <button
                      key={value}
                      className="group-option row spread"
                      aria-pressed={mode === value}
                      onClick={() => {
                        setMode(value)
                        home()
                      }}
                    >
                      {t(value)}
                      {mode === value && <Check size={17} />}
                    </button>
                  ))
                ) : (
                  <div className="secrets-body">
                    {secrets.map((egg, i) => {
                      const earned = found.includes(egg)
                      const Icon = [Eclipse, Telescope, Orbit, Waves][i]!
                      return (
                        <button
                          key={egg}
                          className="row"
                          data-earned={earned}
                          data-egg={egg}
                          onClick={() => reveal(egg)}
                        >
                          <span className="event-icon">
                            <Icon size={20} />
                          </span>
                          <span>
                            <b>{t(labels[egg][0])}</b>
                            <small>{t(labels[egg][1])}</small>
                          </span>
                          {earned ? (
                            <RotateCcw aria-label={t('replaySky')} size={16} />
                          ) : (
                            <ChevronRight aria-label={t('revealSky')} size={16} />
                          )}
                        </button>
                      )
                    })}
                    <div className="row spread">
                      <small>{t('revealedSky')}</small>
                      <small>
                        {found.length} / {secrets.length}
                      </small>
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </dialog>
      {selected && dossier && (
        <Dossier
          editable
          editFirst={dossier === 'edit'}
          person={selected}
          onClose={() => showDossier(undefined)}
        />
      )}
    </>
  )
}
