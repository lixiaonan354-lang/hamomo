import { useId } from 'react'
import { ChevronDown, Code2, MessagesSquare, Sparkles } from 'lucide-react'
import {
  citizenById,
  displayName,
  linkedQuotes,
  type ActionableFixPlan,
  type ReportSnapshot,
} from '@hamomo/shared'
import { Avatar, portraitIndex } from '../../design/Hero'
import { Evidence } from '../mission/Evidence'
import { CopyButton } from './ExportPanel'
import { planText, useVerdict } from './language'

export const severityColor = { blocker: 'red', high: 'amber', medium: '', polish: 'green' }
function Highlight({ source }: { source: string }) {
  const tokens = source.split(
    /(\/\/[^\n]*|#[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:import|from|export|const|function|return|if|async|await|try|catch|else|true|false|new|throw|let|class|undefined|on|off)\b|\b\d+(?:\.\d+)?\b)/g,
  )
  return (
    <>
      {tokens.map((piece, i) => {
        if (i % 2 === 0) return piece
        const tone = /^(?:\/\/|# )/.test(piece)
          ? 'comment'
          : /^["']/.test(piece)
            ? 'string'
            : /^\d/.test(piece)
              ? 'value'
              : 'keyword'
        return (
          <span key={i} className={'syntax-' + tone}>
            {piece}
          </span>
        )
      })}
    </>
  )
}
function Patch({
  label,
  language,
  source,
  model = false,
}: {
  label: string
  language?: string
  source: string
  model?: boolean
}) {
  const Icon = model ? Sparkles : Code2
  return (
    <section className="patch">
      <div className="row spread">
        <h4 className="row">
          <Icon size={17} />
          {label}
        </h4>
        <CopyButton value={() => source} />
      </div>
      <pre tabIndex={0}>
        <code>
          <Highlight source={source} />
        </code>
      </pre>
      {language && <small>{language}</small>}
    </section>
  )
}
export function FixCard({
  s,
  plan: p,
  scorable,
  showPost,
  selected,
  expanded,
  toggle,
  expand,
}: {
  s: ReportSnapshot
  plan: ActionableFixPlan
  scorable: boolean
  showPost?: (id: string) => void
  selected: boolean
  expanded: boolean
  toggle: () => void
  expand: () => void
}) {
  const { t, locale } = useVerdict()
  const text = planText(p.kind, locale)
  const bug = p.bugId ? s.bugs.find((b) => b.id === p.bugId) : undefined
  const quotes = expanded ? linkedQuotes(s, p) : []
  const id = useId()
  return (
    <article
      className={'glass fix-card' + (selected ? ' chosen' : '') + (expanded ? ' expanded' : '')}
      id={p.id}
    >
      <div className="fix-head row">
        <button
          className="fix-opener"
          onClick={expand}
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
        >
          <div className="row flex-wrap">
            <span className={'pill ' + severityColor[p.severity]}>{t(p.severity)}</span>
            <span className="priority-tag">{t(p.priority)}</span>
            <small>
              {t(p.area === 'engineering' ? 'technical' : 'experienceArea')}
              {p.bugId ? ' · ' + p.bugId : ''}
            </small>
          </div>
          <h3>{text.title}</h3>
          <ChevronDown size={19} className="expander" />
        </button>
        {scorable && (
          <button
            className="row simulate-toggle"
            role="switch"
            aria-checked={selected}
            aria-label={t('simulateThis') + ' · ' + text.title}
            onClick={toggle}
          >
            <span>{t('simulateThis')}</span>
            <i />
          </button>
        )}
      </div>
      {expanded && (
        <div className="fix-details" id={id}>
          <section className="fix-explanation">
            <h4>{t('checkList')}</h4>
            <p>{text.check}</p>
            {bug ? (
              <>
                <h4>
                  {t('evidence')} · {t(bug.kind)}
                </h4>
                <Evidence bug={bug} />
              </>
            ) : (
              <p className="mono-url">{p.context}</p>
            )}
            {quotes.length > 0 && (
              <div className="related-posts">
                <h4 className="row">
                  <MessagesSquare size={16} />
                  {t('projections')}
                </h4>
                {quotes.map((q, i) => {
                  const person = citizenById(q.citizenId)
                  return (
                    <blockquote key={i}>
                      {person && (
                        <div className="row">
                          <Avatar index={portraitIndex(person)} size={23} />
                          <strong>{displayName(person, locale)}</strong>
                        </div>
                      )}
                      <p>{q.message[locale]}</p>
                      {q.id && showPost && (
                        <button className="text-action open-voice" onClick={() => showPost(q.id!)}>
                          {t('viewReply')}
                        </button>
                      )}
                    </blockquote>
                  )
                })}
              </div>
            )}
          </section>
          <div className="patches">
            <Patch label={t('recommended')} language={p.language} source={p.code} />
            {s.suggestion?.planId === p.id && (
              <Patch label={t('aiNote')} source={s.suggestion.code} model />
            )}
            <small>{t('reviewPatch')}</small>
          </div>
        </div>
      )}
    </article>
  )
}
