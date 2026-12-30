import { useContext, type ReactNode } from 'react'
import {
  contextualize,
  citizenById,
  biography,
  describe,
  displayName,
  regionName,
  traits,
  type CitizenPersona,
} from '@hamomo/shared'
import { Dialog } from '../../design/primitives'
import { Avatar, portraitIndex } from '../../design/Hero'
import { Radar } from '../../design/Radar'
import { languageNames, useCopy } from '../../i18n'
import { PersonalityEditor } from './PersonalityEditor'
import { PeopleContext } from './people'
export function Dossier({
  person,
  editable = false,
  editFirst = false,
  onClose,
  children,
}: {
  person: CitizenPersona
  editable?: boolean
  editFirst?: boolean
  onClose: () => void
  children?: ReactNode
}) {
  const { locale, t } = useCopy()
  const store = useContext(PeopleContext)
  const p =
    editable && store
      ? contextualize(citizenById(person.id) ?? person, store.profile, store.edits)
      : person
  const rows = [
    [t('role'), describe(p.role, locale)],
    [t('style'), describe(p.aestheticPreference, locale)],
    [t('device'), describe(p.device, locale)],
    [t('network'), describe(p.networkTier, locale)],
    [t('profileLanguage'), languageNames[p.language]],
    [t('patience'), t('seconds', { n: p.patienceSeconds })],
    [t('literacy'), p.techLiteracy + '/10'],
    [t('sensitivity'), p.bugSensitivity + '/10'],
    [t('clutter'), p.clutterTolerance + '/10'],
    [t('motion'), p.motionTolerance + '/10'],
  ] as const
  return (
    <Dialog title={t('dossier')} onClose={onClose} drawer className="dossier">
      <div className="person-card row">
        <Avatar index={portraitIndex(p)} size={68} />
        <div>
          <small>{p.id}</small>
          <h2>{displayName(p, locale)}</h2>
          <p>
            {t('ageValue', { age: p.age })} · {regionName(p, locale)} ·{' '}
            {t('cityTier', { tier: p.cityTier })}
          </p>
          {p.outlier && <span className="pill amber">{t('outlier')}</span>}
        </div>
      </div>
      {editable ? (
        <PersonalityEditor key={p.id} person={p} initial={editFirst} />
      ) : (
        <small>{t('mindHistory')}</small>
      )}
      {children}
      <section>
        <h3>{t('story')}</h3>
        <p>{biography(p, locale)}</p>
      </section>
      <section>
        <h3>{t('personality')}</h3>
        <Radar
          labels={traits.map((trait) => describe(trait, locale))}
          values={traits.map((trait) => p.big5[trait])}
        />
      </section>
      <section>
        <h3>{t('environment')}</h3>
        <dl>
          {rows.map(([label, value]) => (
            <div className="row spread" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Dialog>
  )
}
