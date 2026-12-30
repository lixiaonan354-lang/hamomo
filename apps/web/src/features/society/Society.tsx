import { serviceFetch } from '../../session'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronRight,
  Search,
  Scan,
  Users,
  Maximize2,
} from 'lucide-react'
import {
  aesthetics,
  rankAudience,
  MAX_CITIZENS,
  categories,
  describe,
  devices,
  displayName,
  citizensFor,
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
import { CountField } from '../../design/CountField'
import { Select } from '../../design/fields'
import { Avatar, portraitIndex } from '../../design/Hero'
import { apiBase } from '../../api'
import { modes, type Mode } from './layout'
import { Starfield } from './Starfield'
import { usePeople } from './people'
import Observatory from './Observatory'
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
function recentFilters() {
  try {
    const v = JSON.parse(preference('directoryFilters') ?? '{}')
    return {
      role: roles.find((item) => item === v.role) ?? '',
      style: aesthetics.find((item) => item === v.style) ?? '',
      device: devices.find((item) => item === v.device) ?? '',
      network: networks.find((item) => item === v.network) ?? '',
      trait: traits.find((item) => item === v.trait) ?? '',
      outliers: v.outliers === true,
    }
  } catch {
    return
  }
}
export const initialProfile = ProfileSchema.parse({ category: 'general', cohortSize: 3000 })
export default function Society({
  connected,
  profile = initialProfile,
  searchRequest,
  onChange,
}: {
  connected: boolean
  profile?: Profile
  searchRequest?: number
  onChange?: (profile: Profile) => void
}) {
  const { t, locale } = useCopy()
  const [wide, setWide] = useState<{ initial?: string }>()
  const [mode, setMode] = useState<Mode>(profile.cohortSize < MAX_CITIZENS ? 'aligned' : 'allPool')
  const [target, setTarget] = useState(profile)
  const [selected, setSelected] = useState<CitizenPersona>()
  const [presets, setPresets] = useState<Saved[]>(localProfiles)
  const [countValid, setCountValid] = useState(true)
  const [countRevision, setCountRevision] = useState(0)
  const presetName = useMemo(() => {
    if (!presets.length) return ''
    const serialized = JSON.stringify(ProfileSchema.parse(target))
    return presets.find((x) => JSON.stringify(x.profile) === serialized)?.name ?? ''
  }, [target, presets])
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<'presetSaved' | 'saveOffline' | 'storageError'>()
  const [name, setName] = useState('')
  const [page, setPage] = useState(0)
  const [query, setQuery] = useState('')
  const [recent] = useState(recentFilters)
  const [role, setRole] = useState<string>(recent?.role ?? '')
  const [style, setStyle] = useState<string>(recent?.style ?? '')
  const [device, setDevice] = useState<string>(recent?.device ?? '')
  const [network, setNetwork] = useState<string>(recent?.network ?? '')
  const [trait, setTrait] = useState<(typeof traits)[number] | ''>(
    () => traits.find((k) => k === recent?.trait) ?? '',
  )
  const [outliers, setOutliers] = useState(recent?.outliers ?? false)
  const search = useRef<HTMLInputElement>(null)
  const needle = query.trim().toLowerCase()
  useEffect(() => {
    preference('directoryFilters', JSON.stringify({ role, style, device, network, trait, outliers }))
  }, [role, style, device, network, trait, outliers])
  useEffect(() => {
    if (!searchRequest) return
    const handle = requestAnimationFrame(() => {
      // The global search shortcut covers the directory, even for a tiny cohort.
      setMode('allPool')
      setPage(0)
      search.current?.focus({ preventScroll: true })
      search.current?.select()
      search.current?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
    })
    return () => cancelAnimationFrame(handle)
  }, [searchRequest])
  const { edits } = usePeople()
  const { adaptive } = target
  const pool = useMemo(
    () => citizensFor({ category: target.category, adaptive }, edits),
    [target.category, adaptive, edits],
  )
  const { category, roles: targetRoles, devices: targetDevices, minAge, maxAge, aesthetic } = target
  const ranked = useMemo(
    () =>
      rankAudience(
        { category, roles: targetRoles, devices: targetDevices, minAge, maxAge, aesthetic },
        pool,
      ),
    [category, targetRoles, targetDevices, minAge, maxAge, aesthetic, pool],
  )
  const aligned = useMemo(() => ranked.slice(0, target.cohortSize), [ranked, target.cohortSize])
  const searching = Boolean(needle)
  const searchable = useMemo(
    () =>
      searching
        ? new Map(
            pool.map((p) => [p.id, (p.name + ' ' + p.id + ' ' + displayName(p, locale)).toLowerCase()]),
          )
        : undefined,
    [locale, pool, searching],
  )
  const filtered = useMemo(() => {
    const rows = mode === 'aligned' ? aligned : pool
    if (!role && !style && !network && !device && !trait && !outliers && !searchable) return rows
    return rows.filter(
      (p) =>
        (!role || role === p.role) &&
        (!style || p.aestheticPreference === style) &&
        (!network || p.networkTier === network) &&
        (!device || p.device === device) &&
        (!trait || p.big5[trait] >= 65) &&
        (!outliers || p.outlier) &&
        (!searchable || searchable.get(p.id)?.includes(needle)),
    )
  }, [aligned, mode, pool, role, style, network, device, trait, outliers, needle, searchable])
  const pages = Math.max(1, Math.ceil(filtered.length / 12)),
    current = Math.min(page, pages - 1)
  useEffect(() => {
    if (!connected) return
    const controller = new AbortController()
    void serviceFetch(apiBase + '/personas/summary', { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        if (!controller.signal.aborted && Array.isArray(data.presets)) setPresets(data.presets)
      })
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
    const item = { name: name.trim(), profile: ProfileSchema.parse(target) }
    if (!item.name) return
    const items = [item, ...presets.filter((x) => x.name !== item.name)].slice(0, 50)
    try {
      if (connected) {
        const res = await serviceFetch(apiBase + '/personas/align', {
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
  const sky = (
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
      <Starfield
        mode={mode}
        selected={filtered}
        onPick={(p) => setWide({ initial: p.id })}
        onEmpty={() => setWide({})}
      />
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
          onClick={() => setWide({})}
          className="row star-expand"
          aria-label={t('expandSky')}
          title={t('expandSky')}
        >
          <Maximize2 size={16} />
        </button>
      </div>
    </section>
  )
  return (
    <div className="society stack">
      <div className="society-grid">
        {sky}
        <GlassSurface className="panel audience stack">
          <div className="row spread">
            <h2>{t('alignAudience')}</h2>
            <small>{t(connected ? 'liveData' : 'offlineData')}</small>
          </div>
          <CountField
            key={countRevision}
            label={t('cohort')}
            value={target.cohortSize}
            max={MAX_CITIZENS}
            onValid={setCountValid}
            onChange={(cohortSize) => change({ ...target, cohortSize })}
          />
          <Select
            label={t('category')}
            values={categories}
            value={target.category}
            onChange={(category) => change({ ...target, category, adaptive: undefined, roles: [] })}
            format={(k) => t(k)}
          />
          <Select
            label={t('style')}
            values={['', ...aesthetics] as const}
            value={target.aesthetic ?? ''}
            onChange={(v) => change({ ...target, aesthetic: v || undefined })}
            format={format}
          />
          {presets.length > 0 && (
            <Select
              label={t('presetList')}
              values={['', ...presets.map((x) => x.name)]}
              value={presetName}
              onChange={(v) => {
                const item = presets.find((x) => x.name === v)
                if (item) {
                  setCountValid(true)
                  setCountRevision((i) => i + 1)
                  change(item.profile)
                }
              }}
              format={(v) => v || '—'}
            />
          )}
          <button
            className="btn"
            disabled={!countValid}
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
              ref={search}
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
      {wide && <Observatory group={mode} initial={wide.initial} close={() => setWide(undefined)} />}
      {selected && <Dossier editable person={selected} onClose={() => setSelected(undefined)} />}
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
