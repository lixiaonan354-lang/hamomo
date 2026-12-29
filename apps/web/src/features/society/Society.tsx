import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronRight,
  Search,
  Scan,
  Users,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import {
  aesthetics,
  align,
  categories,
  describe,
  devices,
  displayName,
  getCitizens,
  networks,
  ProfileSchema,
  roles,
  traits,
  type CitizenPersona,
  type Profile,
  type PersonaWord,
} from '@hamomo/shared'
import { useCopy, preference } from '../../i18n'
import { Dialog, FluidTabs, GlassSurface } from '../../design/primitives'
import { Select, Slider } from '../../design/fields'
import { Avatar, portraitIndex } from '../../design/Hero'
import { apiBase, useBackend } from '../../api'
import { modes, type Mode } from './layout'
import { Starfield } from './Starfield'
import { Dossier } from './Dossier'

type Saved = { name: string; profile: Profile }
function localProfiles(): Saved[] {
  try {
    return JSON.parse(preference('cohorts') || '[]').map((x: Saved) => ({
      name: String(x.name),
      profile: ProfileSchema.parse(x.profile),
    }))
  } catch {
    return []
  }
}
export const initialProfile = ProfileSchema.parse({ category: 'saas', cohortSize: 3000 })
export default function Society({
  profile = initialProfile,
  onChange,
}: {
  profile?: Profile
  onChange?: (profile: Profile) => void
}) {
  const { t, locale } = useCopy()
  const connected = useBackend()
  const [wide, setWide] = useState(false)
  const [mode, setMode] = useState<Mode>('allPool')
  const [target, setTarget] = useState(profile)
  const [selected, setSelected] = useState<CitizenPersona>()
  const [presets, setPresets] = useState<Saved[]>(localProfiles)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<'presetSaved' | 'saveOffline' | 'storageError'>()
  const [name, setName] = useState('')
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [style, setStyle] = useState('')
  const [device, setDevice] = useState('')
  const [network, setNetwork] = useState('')
  const [trait, setTrait] = useState<(typeof traits)[number] | ''>('')
  const [outliers, setOutliers] = useState(false)
  const pool = getCitizens()
  const aligned = useMemo(() => align(target).societyCohort, [target])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (mode === 'aligned' ? aligned : pool).filter(
      (p) =>
        (!role || role === p.role) &&
        (!style || p.aestheticPreference === style) &&
        (!network || p.networkTier === network) &&
        (!device || p.device === device) &&
        (!trait || p.big5[trait] >= 65) &&
        (!outliers || p.outlier) &&
        (!q || (p.name + ' ' + p.id + ' ' + displayName(p, locale)).toLowerCase().includes(q)),
    )
  }, [aligned, mode, pool, role, style, network, device, trait, outliers, query, locale])
  const ids = useMemo(() => new Set(filtered.map((p) => p.id)), [filtered])
  const pages = Math.max(1, Math.ceil(filtered.length / 12)),
    current = Math.min(page, pages - 1)
  useEffect(() => {
    if (!connected) return
    const controller = new AbortController()
    void fetch(apiBase + '/personas/summary', { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => setPresets(data.presets))
      .catch(() => {})
    return () => controller.abort()
  }, [connected])
  function change(next: Profile) {
    setTarget(next)
    setMode('aligned')
    setPage(0)
    setFeedback(undefined)
    onChange?.(next)
  }
  async function save() {
    const item = { name: name.trim(), profile: target }
    if (!item.name) return
    const items = [item, ...presets.filter((x) => x.name !== item.name)].slice(0, 50)
    try {
      if (connected) {
        const res = await fetch(apiBase + '/personas/align', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ saveAs: item.name, profile: target }),
        })
        if (!res.ok) throw Error()
      } else if (!preference('cohorts', JSON.stringify(items))) throw Error()
      setPresets(items)
      setFeedback(connected ? 'presetSaved' : 'saveOffline')
      setName('')
      setSaving(false)
    } catch {
      setFeedback('storageError')
    }
  }
  const format = (key: string) => (key ? describe(key as PersonaWord, locale) : t('all'))
  const filter = (set: (x: string) => void) => (v: string) => {
    set(v)
    setPage(0)
  }
  function reset() {
    setRole('')
    setStyle('')
    setDevice('')
    setNetwork('')
    setTrait('')
    setOutliers(false)
    setQuery('')
    setPage(0)
  }
  const sky = (immersive: boolean) => (
    <section className="star-card">
      <FluidTabs
        className="star-tabs"
        items={modes.map((value) => ({ value, label: t(value) }))}
        value={mode}
        onChange={(v) => {
          setMode(v)
          setPage(0)
        }}
        label={t('universe')}
      />
      <Starfield mode={mode} selected={ids} onPick={setSelected} />
      <div className="row spread star-footer">
        <span className="row">
          <Users size={16} />
          {t('poolCount', { count: filtered.length.toLocaleString(locale) })}
        </span>
        <span className="row star-instruction">
          <Scan size={16} />
          {t('selectHint')}
        </span>
        <button
          type="button"
          onClick={() => setWide(!immersive)}
          className="row star-expand"
          aria-label={t(immersive ? 'collapseSky' : 'expandSky')}
          title={t(immersive ? 'collapseSky' : 'expandSky')}
        >
          {immersive ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
      </div>
    </section>
  )
  return (
    <div className="society stack">
      <div className="society-grid">
        {sky(false)}
        <GlassSurface className="panel audience stack">
          <div className="row spread">
            <h2>{t('alignAudience')}</h2>
            <small>{t(connected ? 'liveData' : 'offlineData')}</small>
          </div>
          <Select
            label={t('category')}
            values={categories}
            value={target.category}
            onChange={(category) => change({ ...target, category, roles: [] })}
            format={(k) => t(k)}
          />
          <Select
            label={t('style')}
            values={['', ...aesthetics] as const}
            value={target.aesthetic ?? ''}
            onChange={(v) => change({ ...target, aesthetic: v || undefined })}
            format={format}
          />
          <Slider
            label={t('cohort')}
            value={target.cohortSize}
            min={1000}
            step={100}
            max={10000}
            onChange={(cohortSize) => change({ ...target, cohortSize })}
            display={target.cohortSize.toLocaleString(locale)}
          />
          {presets.length > 0 && (
            <Select
              label={t('presetList')}
              values={['', ...presets.map((x) => x.name)]}
              value={
                presets.find((x) => JSON.stringify(x.profile) === JSON.stringify(target))?.name ?? ''
              }
              onChange={(v) => {
                const item = presets.find((x) => x.name === v)
                if (item) change(item.profile)
              }}
              format={(v) => v || '—'}
            />
          )}
          <button
            className="btn"
            onClick={() => {
              setFeedback(undefined)
              setSaving(true)
            }}
          >
            <Bookmark size={16} />
            {t('savePreset')}
          </button>
          {feedback && feedback !== 'storageError' && <small role="status">{t(feedback)}</small>}
        </GlassSurface>
      </div>
      <GlassSurface className="panel stack">
        <div className="row spread flex-wrap">
          <div>
            <h2>{t('directory')}</h2>
            <small>{t('matchCount', { total: filtered.length.toLocaleString(locale) })}</small>
          </div>
          <label className="search-box">
            <Search size={17} />
            <input
              className="control"
              type="search"
              placeholder={t('search')}
              aria-label={t('search')}
              value={query}
              onChange={(e) => filter(setQuery)(e.target.value)}
            />
          </label>
        </div>
        <div className="directory-filters">
          <Select
            label={t('role')}
            values={['', ...roles]}
            value={role}
            onChange={filter(setRole)}
            format={format}
          />
          <Select
            label={t('style')}
            values={['', ...aesthetics]}
            value={style}
            onChange={filter(setStyle)}
            format={format}
          />
          <Select
            label={t('device')}
            values={['', ...devices]}
            value={device}
            onChange={filter(setDevice)}
            format={format}
          />
          <Select
            label={t('network')}
            values={['', ...networks]}
            value={network}
            onChange={filter(setNetwork)}
            format={format}
          />
          <Select
            label={t('trait')}
            values={['', ...traits] as const}
            value={trait}
            onChange={(v) => {
              setTrait(v)
              setPage(0)
            }}
            format={(k) => format(k) + (k ? ' ≥ 65' : '')}
          />
        </div>
        <div className="row spread">
          <label className="row small">
            <input
              type="checkbox"
              checked={outliers}
              onChange={(e) => {
                setOutliers(e.target.checked)
                setPage(0)
              }}
            />
            {t('outliers')}
          </label>
          <button className="text-action" onClick={reset}>
            {t('reset')}
          </button>
        </div>
        <div className="citizen-list">
          {filtered.slice(current * 12, current * 12 + 12).map((p) => (
            <button key={p.id} className="row citizen-item" onClick={() => setSelected(p)}>
              <Avatar index={portraitIndex(p)} />
              <span className="flex-1 min-w-0">
                <strong>{displayName(p, locale)}</strong>
                <small>
                  {describe(p.role, locale)} · {p.age}
                </small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>
        {filtered.length === 0 ? (
          <p>{t('noPeople')}</p>
        ) : (
          <div className="row justify-center">
            <button
              className="icon-button"
              disabled={!current}
              aria-label={t('previous')}
              onClick={() => setPage(current - 1)}
            >
              <ArrowLeft />
            </button>
            <span className="small">
              {current + 1} / {pages}
            </span>
            <button
              className="icon-button"
              disabled={current + 1 >= pages}
              aria-label={t('next')}
              onClick={() => setPage(current + 1)}
            >
              <ArrowRight />
            </button>
          </div>
        )}
      </GlassSurface>
      {wide && (
        <Dialog className="observatory" title={t('universe')} onClose={() => setWide(false)}>
          {sky(true)}
        </Dialog>
      )}
      {selected && <Dossier person={selected} onClose={() => setSelected(undefined)} />}
      {saving && (
        <Dialog title={t('savePreset')} onClose={() => setSaving(false)}>
          <label className="field">
            {t('presetName')}
            <input
              className="control"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {feedback === 'storageError' && <small role="alert">{t(feedback)}</small>}
          <button className="btn primary" disabled={!name.trim()} onClick={() => void save()}>
            {t('save')}
          </button>
        </Dialog>
      )}
    </div>
  )
}
