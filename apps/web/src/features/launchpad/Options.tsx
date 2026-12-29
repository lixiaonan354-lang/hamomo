import { useState } from 'react'
import {
  aesthetics,
  devices,
  roles,
  describe,
  providers,
  mixes,
  sensitivities,
  AdvisorSchema,
  type Advisor,
  type GrayTestConfig,
  type Profile,
} from '@hamomo/shared'
import { Select, Slider } from '../../design/fields'
import { Dialog } from '../../design/primitives'
import { useCopy } from '../../i18n'
export function AISettings({ advisor, onSave }: { advisor: Advisor; onSave: (a: Advisor) => void }) {
  const { t } = useCopy()
  const [draft, setDraft] = useState(advisor)
  const [err, setErr] = useState(false)
  function save() {
    const parsed = AdvisorSchema.safeParse(draft)
    if (
      !parsed.success ||
      (draft.provider !== 'ollama' && draft.provider !== 'zero' && !draft.key?.trim())
    ) {
      setErr(true)
      return
    }
    onSave(parsed.data)
    setErr(false)
  }
  return (
    <section className="stack options">
      <h3>{t('intelligence')}</h3>
      <Select
        label={t('provider')}
        value={draft.provider}
        values={providers}
        format={(k) => t(k)}
        onChange={(provider) => {
          setDraft({ provider })
          setErr(false)
        }}
      />
      {draft.provider !== 'zero' && (
        <>
          <label className="field">
            {t('model')}
            <input
              className="control"
              placeholder={
                {
                  openai: 'gpt-4.1-mini',
                  anthropic: 'claude-sonnet-4-5',
                  gemini: 'gemini-2.5-flash',
                  ollama: 'llama3.2',
                }[draft.provider]
              }
              value={draft.model ?? ''}
              onChange={(e) => setDraft({ ...draft, model: e.target.value || undefined })}
            />
          </label>
          {draft.provider === 'ollama' ? (
            <label className="field">
              {t('endpoint')}
              <input
                className="control"
                placeholder="http://127.0.0.1:11434"
                value={draft.endpoint ?? ''}
                onChange={(e) => setDraft({ ...draft, endpoint: e.target.value })}
              />
            </label>
          ) : (
            <label className="field">
              {t('key')}
              <input
                className="control"
                autoComplete="off"
                type="password"
                value={draft.key ?? ''}
                onChange={(e) => setDraft({ ...draft, key: e.target.value })}
              />
            </label>
          )}
        </>
      )}
      <p className="small">{t(draft.provider === 'zero' ? 'zeroInfo' : 'keyInfo')}</p>
      {err && (
        <p className="error" role="alert">
          {t('invalidRequest')}
        </p>
      )}
      <button className="btn primary" onClick={save}>
        {t('save')}
      </button>
    </section>
  )
}
export type Options = Pick<
  GrayTestConfig,
  'sensitivity' | 'readOnly' | 'mix' | 'virtualUsers' | 'bandwidthMbps'
> & { focus: string; headers: string }
export const initialOptions: Options = {
  sensitivity: 'standard',
  readOnly: true,
  mix: 'real',
  virtualUsers: 1000,
  bandwidthMbps: 10,
  focus: '',
  headers: '',
}
export function Advanced({
  connected,
  profile,
  options,
  setOptions,
  setProfile,
  onClose,
}: {
  connected: boolean
  profile: Profile
  options: Options
  setOptions: (v: Options) => void
  setProfile: (p: Profile) => void
  onClose: () => void
}) {
  const { locale, t } = useCopy()
  const [v, setV] = useState(options),
    [p, setP] = useState(profile)
  const patch = (parts: Partial<Options>) => setV({ ...v, ...parts })
  const audience = (parts: Partial<Profile>) => setP({ ...p, ...parts })
  return (
    <Dialog title={t('advanced')} onClose={onClose} drawer>
      <div className="form-grid">
        <Select
          label={t('audit')}
          value={v.sensitivity}
          values={sensitivities}
          format={(k) => t(k)}
          onChange={(sensitivity) => patch({ sensitivity })}
        />
        <Select
          label={t('mix')}
          value={v.mix}
          values={mixes}
          format={(k) => t(k)}
          onChange={(mix) => patch({ mix })}
        />
      </div>
      <h3>{t('audience')}</h3>
      <div className="form-grid">
        <Slider
          label={t('minAge')}
          min={18}
          max={p.maxAge}
          value={p.minAge}
          onChange={(minAge) => audience({ minAge })}
        />
        <Slider
          label={t('maxAge')}
          min={p.minAge}
          max={85}
          value={p.maxAge}
          onChange={(maxAge) => audience({ maxAge })}
        />
        <Select
          label={t('role')}
          values={['', ...roles] as const}
          value={p.roles[0] ?? ''}
          onChange={(role) => audience({ roles: role ? [role] : [] })}
          format={(key) => (key ? describe(key, locale) : t('all'))}
        />
        <Select
          label={t('device')}
          values={['', ...devices] as const}
          value={p.devices[0] ?? ''}
          onChange={(d) => audience({ devices: d ? [d] : [] })}
          format={(key) => (key ? describe(key, locale) : t('all'))}
        />
        <Select
          label={t('style')}
          values={['', ...aesthetics] as const}
          value={p.aesthetic ?? ''}
          onChange={(aesthetic) => audience({ aesthetic: aesthetic || undefined })}
          format={(key) => (key ? describe(key, locale) : t('all'))}
        />
        <Slider
          label={t('squad')}
          min={5}
          max={20}
          value={p.squadSize}
          onChange={(squadSize) => audience({ squadSize })}
        />
        <Slider
          label={t('vu')}
          min={100}
          max={10000}
          step={100}
          value={v.virtualUsers}
          onChange={(virtualUsers) => patch({ virtualUsers })}
        />
        <Slider
          label={t('limit')}
          min={1}
          max={100}
          value={v.bandwidthMbps}
          onChange={(bandwidthMbps) => patch({ bandwidthMbps })}
        />
      </div>
      {connected ? (
        <>
          <label className="field">
            {t('focus')}
            <input
              className="control"
              value={v.focus}
              maxLength={320}
              onChange={(e) => patch({ focus: e.target.value })}
              placeholder={t('flowHint')}
            />
          </label>
          <label className="field">
            {t('headers')}
            <textarea
              className="control secret"
              rows={2}
              autoComplete="off"
              spellCheck={false}
              placeholder={'{"Authorization": "…"}'}
              value={v.headers}
              onChange={(e) => patch({ headers: e.target.value })}
            />
          </label>
          <div>
            <label className="row">
              <input
                type="checkbox"
                checked={v.readOnly}
                onChange={(e) => patch({ readOnly: e.target.checked })}
              />
              {t('safeMode')}
            </label>
            <small>{t('safeModeHint')}</small>
          </div>
        </>
      ) : (
        <small>{t('showcasePrivacy')}</small>
      )}
      <button
        className="btn primary"
        onClick={() => {
          setOptions(v)
          setProfile(p)
          onClose()
        }}
      >
        {t('save')}
      </button>
    </Dialog>
  )
}
