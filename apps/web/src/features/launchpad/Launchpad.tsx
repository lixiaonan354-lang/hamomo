import { temporaryStorage } from '../../session'
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  ArrowDown,
  Braces,
  ChevronRight,
  CircleCheck,
  Clock3,
  CloudUpload,
  Globe2,
  History,
  Image,
  Layers,
  Link2,
  LoaderCircle,
  Laptop,
  Play,
  Pencil,
  UsersRound,
  RefreshCw,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react'
import {
  MAX_CITIZENS,
  categories,
  modes,
  sensitivities,
  scenarioConfig,
  scenarios,
  SubmissionSchema,
  type Advisor,
  type GrayTestConfig,
  type Profile,
  type Submission,
  type Upload,
} from '@hamomo/shared'
import { FluidTabs, GlassSurface, SpringCard } from '../../design/primitives'
import { Avatar } from '../../design/Hero'
import { CountField } from '../../design/CountField'
import { Select, Slider } from '../../design/fields'
import { useCopy, preference, type MessageKey } from '../../i18n'
import type { MissionState } from '../mission/useMissions'
import { Advanced, initialOptions } from './Options'
import { AudiencePreview } from './AudiencePreview'
import { useDetection, sameTarget } from './useDetection'
import './launchpad.css'

const narrowScreen = () => window.matchMedia?.('(max-width: 900px)')
function onResize(notify: () => void) {
  const media = narrowScreen()
  media?.addEventListener?.('change', notify)
  return () => media?.removeEventListener?.('change', notify)
}

// In-memory draft only. Neither authorization nor secrets follow the user across pages.
export type StudioDraft = {
  mode: GrayTestConfig['mode']
  urls: Record<GrayTestConfig['mode'], string>
  source: string
  spec: string
  attachments: File[]
  description: string
  auto: boolean
  preview?: ReturnType<typeof useDetection>['cached']
}
function defaultOptions() {
  const sensitivity = sensitivities.find((v) => v === preference('sensitivity'))
  return { ...initialOptions, sensitivity: sensitivity ?? 'standard' }
}

type Props = {
  cache: RefObject<StudioDraft | undefined>
  missions: MissionState
  profile: Profile
  setProfile: (p: Profile) => void
  advisor: Advisor
  inspect: () => void
  onMap: () => void
  history: () => void
  extra?: (countValid: boolean) => ReactNode
}
const icons = { url: Globe2, local: Laptop, api: Braces, static: Image }
const examples = {
  url: 'https://your-app.com',
  local: 'http://localhost:3000',
  api: 'http://localhost:3000',
  static: '',
}
function asFile(file: File): Promise<Upload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      resolve({ name: file.name, base64: String(reader.result).split(',')[1] ?? '' })
    reader.onerror = () => reject(Error('invalidUpload'))
    reader.readAsDataURL(file)
  })
}
function toUrl(v: string) {
  try {
    const url = new URL(/^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(v) ? 'http://' + v : v)
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url
  } catch {
    return
  }
}
export function Launchpad({
  cache,
  missions,
  profile: requested,
  setProfile,
  advisor,
  inspect,
  onMap,
  history,
  extra,
}: Props) {
  const { t, locale } = useCopy()
  const narrow = useSyncExternalStore(
    onResize,
    () => !!narrowScreen()?.matches,
    () => false,
  )
  const showcase = missions.connection === 'showcase'
  const awaitingServer = !showcase && !missions.connected
  const demoFirst = showcase && narrow
  const countHost = useRef<HTMLDivElement>(null)
  const editCount = useRef<HTMLButtonElement>(null)
  const [fromForm, setFromForm] = useState(false)
  const [initial] = useState(() => cache.current)
  const [mode, setMode] = useState<GrayTestConfig['mode']>(initial?.mode ?? 'url')
  const [auto, setAuto] = useState(initial?.auto ?? requested.category === 'general')
  const [description, setDescription] = useState(initial?.description ?? '')
  const importId = useRef(0)
  const [urls, setUrls] = useState(initial?.urls ?? { url: '', local: '', api: '', static: '' })
  const [source, setSource] = useState(initial?.source ?? '')
  const [spec, setSpec] = useState(initial?.spec ?? '')
  const [attachments, setAttachments] = useState<File[]>(initial?.attachments ?? [])
  const [countValid, setCountValid] = useState(true)
  const countDraft = useState<string>()
  const [drag, setDrag] = useState(false)
  const [preset, setPreset] = useState<GrayTestConfig['duration']>()
  const [watch, setWatch] = useState<'rapid' | 'observeShort' | 'observeLong'>('rapid')
  const [practice, setPractice] = useState(false)
  const [hours, setHours] = useState(2)
  const [authorized, authorize] = useState(false)
  const [options, setOptions] = useState(defaultOptions)
  const [advanced, setAdvanced] = useState(false)
  const [error, setError] = useState<MessageKey>()
  const [validating, setValidating] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const url = toUrl(urls[mode].trim())
  const remote = url && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  const canObserve = mode === 'url' && !showcase && (!url || !!remote)
  const noLoad = canObserve || !!remote || mode === 'static'
  const duration = showcase
    ? 'demo'
    : canObserve && watch === 'observeLong'
      ? 'standard'
      : noLoad
        ? 'rapid'
        : (preset ?? 'rapid')
  const previewEnabled = Boolean(
    missions.connected &&
    !showcase &&
    url &&
    (mode === 'url' || mode === 'local') &&
    (!remote || (mode === 'url' && authorized)),
  )
  const demo = duration === 'demo'
  const analysis = useDetection({
    mode,
    source,
    address: url?.href ?? '',
    authorized,
    previewEnabled,
    prior: initial?.preview,
    description,
    attachments,
    spec,
    auto,
    profile: requested,
    setProfile,
  })
  const profile = analysis.detected
  useEffect(() => {
    cache.current = {
      mode,
      urls,
      source,
      spec,
      attachments,
      description,
      auto,
      preview: analysis.cached,
    }
  }, [cache, mode, urls, source, spec, attachments, description, auto, analysis.cached])
  useEffect(
    () => () => {
      importId.current++
    },
    [],
  )
  const busy =
    awaitingServer ||
    missions.sending ||
    validating ||
    !countValid ||
    analysis.pending ||
    !!analysis.error
  const issue = error ?? missions.alert
  const clear = () => {
    setError(undefined)
    missions.setAlert(undefined)
  }
  async function start(input: Submission) {
    clear()
    if (await missions.launch(input)) inspect()
  }
  async function submit() {
    clear()
    if (missions.active) return inspect()
    if (busy) return
    if (mode === 'api' && (!spec.trim() || !analysis.endpoints)) return setError('invalidSpec')
    const textDemo = demo && mode === 'url' && !urls.url.trim() && !!description.trim()
    if (mode !== 'static' && !textDemo && !url) return setError('invalidTarget')
    if (mode === 'local' && remote) return setError('localOnly')
    if (remote && !demo && !authorized) return setError('authorization')
    if (mode === 'static' && !attachments.length) return setError('invalidUpload')
    setValidating(true)
    try {
      const { focus, headers, ...params } = options
      const input = SubmissionSchema.safeParse({
        config: {
          ...params,
          mode,
          profile,
          target: textDemo ? 'https://simulation.example/' : (url?.href ?? 'prototype'),
          readOnly: remote ? true : options.readOnly,
          duration,
          observe: canObserve && watch !== 'rapid' ? true : undefined,
          authorized,
          sensitivity: options.sensitivity,
          soakHours: hours,
        },
        advisor: demo ? undefined : advisor,
        focus: focus || undefined,
        headers:
          !remote && mode !== 'static' && headers.trim() && !demo ? JSON.parse(headers) : undefined,
        source: mode === 'local' && source ? source : undefined,
        spec: mode === 'api' ? spec : undefined,
        files: mode === 'static' ? await Promise.all(attachments.map(asFile)) : undefined,
      })
      if (!input.success) return setError('invalidRequest')
      await start(input.data)
    } catch {
      setError('invalidRequest')
    } finally {
      setValidating(false)
    }
  }
  function choose(files: FileList | null) {
    clear()
    setDrag(false)
    const items = Array.from(files ?? [])
    if (!items.length) return
    if (
      items.length > 6 ||
      items.some(
        (f) =>
          !f.size ||
          !(
            /\.(png|webp|jpe?g)$/i.test(f.name) ||
            (items.length === 1 && /\.(html?|zip)$/i.test(f.name))
          ),
      ) ||
      items.reduce((s, i) => s + i.size, 0) > 8 * 1024 * 1024
    ) {
      setAttachments([])
      setError('invalidUpload')
      return
    }
    setAttachments(items)
  }
  function changeMode(value: GrayTestConfig['mode']) {
    clear()
    importId.current++
    setMode(value)
    authorize(false)
  }
  const count = (
    <div ref={countHost} className="mission-count">
      <CountField
        label={t('audience')}
        value={profile.cohortSize}
        max={MAX_CITIZENS}
        onValid={setCountValid}
        draftState={countDraft}
        onChange={(cohortSize) => setProfile({ ...profile, cohortSize })}
      />
      {demoFirst && fromForm && (
        <button
          type="button"
          className="text-action return-count"
          onClick={() => {
            setFromForm(false)
            editCount.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
            editCount.current?.focus({ preventScroll: true })
          }}
        >
          <ArrowDown size={15} />
          {t('backToMission')}
        </button>
      )}
    </div>
  )
  const targetLabel = t(mode === 'local' ? 'localUrl' : mode === 'api' ? 'apiUrl' : 'targetUrl')
  return (
    <div className={'intake-grid' + (showcase ? ' static-showcase' : '')}>
      <GlassSurface className="studio panel">
        <div className="row spread">
          <div>
            <h2>{t('newMission')}</h2>
            {!showcase && (
              <div className={'service-state ' + missions.connection} role="status">
                {missions.connected ? (
                  <CircleCheck size={15} />
                ) : missions.connection === 'checking' ? (
                  <LoaderCircle size={15} />
                ) : (
                  <WifiOff size={15} />
                )}
                {t(missions.serviceLabel)}
              </div>
            )}
          </div>
          <button className="text-action subtle" onClick={() => setAdvanced(true)}>
            <SlidersHorizontal size={16} />
            {t('advanced')}
          </button>
        </div>
        {!showcase && temporaryStorage && (
          <p className="service-retry" role="note">
            {t('temporaryStorage')}
          </p>
        )}
        {missions.connection === 'offline' && (
          <div className="service-retry">
            <span>{t('keepDraft')}</span>
            <button type="button" className="text-action" onClick={missions.retryConnection}>
              <RefreshCw size={15} />
              {t('reconnect')}
            </button>
          </div>
        )}
        <FluidTabs
          label={t('mode')}
          className="target-tabs"
          items={modes.map((value) => {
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
          value={mode}
          onChange={changeMode}
        />
        {mode !== 'static' ? (
          <label className="field">
            {targetLabel}
            <span className="select-wrap with-icon">
              <Link2 size={17} />
              <input
                className="control"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={examples[mode]}
                value={urls[mode]}
                onChange={(e) => {
                  clear()
                  authorize(false)
                  setUrls({ ...urls, [mode]: e.target.value })
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !busy) void submit()
                }}
              />
            </span>
          </label>
        ) : (
          <div>
            <button
              className={'drop-area ' + (drag ? 'drag' : '')}
              onClick={() => file.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault()
                choose(e.dataTransfer.files)
              }}
            >
              <CloudUpload />
              <strong>{t('drag')}</strong>
              <small>{t('dragHint')}</small>
            </button>
            <input
              ref={file}
              aria-label={t('drag')}
              type="file"
              hidden
              accept=".html,.htm,.zip,.png,.jpg,.jpeg,.webp"
              multiple
              onChange={(e) => {
                choose(e.target.files)
                e.target.value = ''
              }}
            />
            {attachments.map((a, i) => (
              <div key={i} className="row spread">
                <small className="break-all">{a.name}</small>
                <button
                  className="icon-button"
                  aria-label={t('clear')}
                  onClick={() => setAttachments(attachments.filter((_, n) => n !== i))}
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
        )}
        {mode === 'local' && (
          <div>
            <label className="field">
              {t('source')}
              <input
                className="control"
                value={source}
                placeholder="./my-app"
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
            <small>{t('sourceInfo')}</small>
            <code className="source-preview">
              {/^https:\/\/(github|gitlab)\.com\/[\w.-]+\/[\w.-]+\/?$/.test(source)
                ? 'git clone ' + source + ' app && cd app && '
                : ''}
              npm ci && npm run dev
            </code>
          </div>
        )}
        {mode === 'api' && (
          <div>
            <label className="field">
              {t('spec')}
              <textarea
                rows={3}
                className="control code"
                value={spec}
                maxLength={256000}
                placeholder={'GET /products\nGET /categories'}
                onChange={(e) => {
                  importId.current++
                  setSpec(e.target.value)
                  clear()
                }}
              />
            </label>
            {!options.readOnly && !remote && !demo && <p className="error">{t('postNotice')}</p>}
            <label className="text-action cursor-pointer">
              {t('importSpec')}
              <input
                type="file"
                accept=".json,.yaml,.yml"
                hidden
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  e.target.value = ''
                  const id = ++importId.current
                  setSpec('')
                  if (!f.size || f.size > 256000) return setError('invalidSpec')
                  try {
                    const text = await f.text()
                    if (importId.current === id) {
                      setSpec(text)
                      clear()
                    }
                  } catch {
                    if (importId.current === id) setError('invalidSpec')
                  }
                }}
              />
            </label>
          </div>
        )}
        {remote && !demo && mode !== 'local' && (
          <div className="auth-box">
            <label className="row">
              <input
                type="checkbox"
                checked={authorized}
                onChange={(e) => {
                  authorize(e.target.checked)
                  clear()
                }}
              />
              {t('authConfirm')}
            </label>
            <small>{t('authInfo')}</small>
            {mode === 'url' && auto && <small>{t('autoConsent')}</small>}
          </div>
        )}
        <AudiencePreview
          analysis={analysis}
          onMap={onMap}
          auto={auto}
          onAuto={(next) => {
            setAuto(next)
            if (!next) setProfile({ ...profile, adaptive: undefined })
          }}
          description={description}
          onDescribe={(value) => {
            clear()
            setDescription(value)
          }}
          edit={() => setAdvanced(true)}
          readAllowed={previewEnabled}
          images={
            mode === 'static' ? attachments.filter((f) => /\.(?:png|webp|jpe?g)$/i.test(f.name)) : []
          }
        />
        <div className="form-grid">
          <Select
            icon={<Layers size={17} />}
            label={t('category')}
            value={auto ? 'autoChoice' : profile.category}
            values={['autoChoice', ...categories] as const}
            format={(k) =>
              k === 'autoChoice' && auto && profile.category !== 'general'
                ? t(k) + ' · ' + t(profile.category)
                : t(k)
            }
            onChange={(category) => {
              if (category === 'autoChoice') return setAuto(true)
              setAuto(false)
              setProfile({
                ...profile,
                category,
                adaptive: undefined,
                roles: [],
                ...(auto ? { devices: [], minAge: 18, maxAge: 85 } : {}),
              })
            }}
          />
          <Select
            icon={<Clock3 size={17} />}
            label={t(noLoad || showcase ? 'testMethod' : 'duration')}
            value={canObserve ? watch : duration}
            values={
              showcase
                ? (['demo'] as const)
                : canObserve
                  ? (['rapid', 'observeShort', 'observeLong'] as const)
                  : noLoad
                    ? (['rapid'] as const)
                    : (['rapid', 'standard', 'soak'] as const)
            }
            format={(key) =>
              t(
                key === 'rapid' && noLoad
                  ? 'singleCheck'
                  : key === 'standard'
                    ? 'standardDuration'
                    : key,
              )
            }
            onChange={(v) => {
              if (v === 'observeShort' || v === 'observeLong' || (canObserve && v === 'rapid'))
                setWatch(v)
              else if (v !== 'demo') setPreset(v)
              clear()
            }}
          />
        </div>
        {canObserve && watch !== 'rapid' && <small className="watch-info">{t('observeInfo')}</small>}
        {duration === 'soak' && (
          <Slider min={1} max={8} label={t('hours')} value={hours} onChange={setHours} />
        )}
        {demoFirst ? (
          <button
            type="button"
            ref={editCount}
            className="edit-count"
            onClick={() => {
              setFromForm(true)
              const el = countHost.current
              el?.scrollIntoView({ block: 'center', behavior: 'instant' })
              el?.querySelector<HTMLInputElement>(
                countValid ? '[type=range]' : '[role=spinbutton]',
              )?.focus({ preventScroll: true })
            }}
          >
            <UsersRound size={17} />
            {t('audience')}
            <strong>{countValid ? profile.cohortSize.toLocaleString(locale) : '—'}</strong>
            <Pencil size={15} />
            <span>{t('editCount')}</span>
          </button>
        ) : (
          count
        )}
        <div className="launch-actions">
          {issue && (
            <p className="error" role="alert">
              {t(issue)}
            </p>
          )}
          <button
            className="btn primary launch-btn"
            disabled={
              (busy || (!!remote && !demo && !authorized && mode !== 'local')) && !missions.active
            }
            onClick={() => void submit()}
          >
            <Rocket size={18} />
            {t(
              missions.sending || validating
                ? 'loading'
                : missions.active
                  ? 'inspect'
                  : awaitingServer
                    ? missions.serviceLabel
                    : demo
                      ? 'startDemo'
                      : 'launchNow',
            )}
          </button>
          <p className="safety">
            <ShieldCheck size={15} />
            {t(showcase ? 'staticInfo' : demo ? 'demoOnly' : 'privacy')}
          </p>
        </div>
      </GlassSurface>
      <aside className="intake-rail stack">
        {!showcase && (
          <GlassSurface className="live-info panel">
            <h2 className="row">
              <Globe2 size={20} />
              {t('livePanel')}
            </h2>
            <p>{t('livePanelInfo')}</p>
            <div>
              <ShieldCheck size={18} />
              <div>
                <b>{t('publicWatch')}</b>
                <small>{t('watchRange')}</small>
              </div>
            </div>
            <div>
              <Laptop size={18} />
              <div>
                <b>{t('localWatch')}</b>
                <small>{t('localRange')}</small>
              </div>
            </div>
            <button
              className="text-action"
              aria-expanded={practice}
              onClick={() => setPractice(!practice)}
            >
              {t('practice')}
              <ChevronRight size={16} />
            </button>
          </GlassSurface>
        )}
        {(showcase || practice) && (
          <GlassSurface className="showcase panel">
            <div className="row spread">
              <h2 className="row">
                <Sparkles size={20} />
                {t(showcase ? 'showroom' : 'demoTitle')}
              </h2>
              <span className="duration-badge">
                <Clock3 size={13} />
                {t('seconds', { n: 15 })}
              </span>
            </div>
            {demoFirst && count}
            {scenarios.map((scenario) => (
              <SpringCard
                key={scenario}
                className={'scenario ' + scenario}
                disabled={awaitingServer || missions.sending || validating || !countValid}
                onClick={() => {
                  void start({
                    config: {
                      ...scenarioConfig(scenario, profile.cohortSize),
                      sensitivity: options.sensitivity,
                      virtualUsers: options.virtualUsers,
                    },
                  })
                }}
              >
                <strong>{t(scenario)}</strong>
                <span>{t(scenario === 'campus' ? 'campusLine' : 'checkoutLine')}</span>
                <b>
                  <Play size={11} fill="currentColor" />
                  {t(showcase ? 'playShowcase' : 'playDemo')}
                </b>
              </SpringCard>
            ))}
            {extra?.(countValid)}
          </GlassSurface>
        )}
        <button className="history-link glass row spread" onClick={history}>
          <span className="row">
            <History size={18} />
            {t('history')}
          </span>
          <span className="row">
            {missions.history.length > 0 && <small>{missions.history.length}</small>}
            <ChevronRight size={17} />
          </span>
        </button>
      </aside>
      {advanced && (
        <Advanced
          connected={missions.connected}
          publicMode={!!remote && !demo}
          staticMode={mode === 'static' && !demo}
          options={options}
          profile={profile}
          setOptions={(value) => {
            setOptions(value)
            preference('sensitivity', value.sensitivity)
          }}
          setProfile={(value) => {
            if (!sameTarget(profile, value)) {
              setAuto(false)
              setProfile({ ...value, adaptive: undefined })
            } else setProfile(value)
          }}
          onClose={() => setAdvanced(false)}
        />
      )}
    </div>
  )
}
export function CrowdFaces({ count = 4 }: { count?: number }) {
  return (
    <span aria-hidden className="crowd-faces">
      {[3, 4, 1, 0].slice(0, count).map((idx) => (
        <Avatar key={idx} index={idx} size={24} />
      ))}
    </span>
  )
}
