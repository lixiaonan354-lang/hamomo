import { useState } from 'react'
import { ArrowUpRight, ChevronRight, MonitorPlay } from 'lucide-react'
import { Dialog } from '../../design/primitives'
import { useCopy } from '../../i18n'
export function Access() {
  const { t } = useCopy()
  const [show, open] = useState(false)
  return (
    <>
      <div className="version-note row spread">
        <span className="row">
          <MonitorPlay size={17} />
          {t('demoBanner')}
        </span>
        <button className="text-action" onClick={() => open(true)}>
          {t('getFull')}
          <ChevronRight size={14} />
        </button>
      </div>
      {show && (
        <Dialog title={t('getFull')} onClose={() => open(false)}>
          <p>{t('getFullInfo')}</p>
          <code className="source-preview">docker compose up --build</code>
          <div className="stack">
            <small>{t('localAddress')}</small>
            <code>http://127.0.0.1:4100</code>
          </div>
          <a
            className="btn primary"
            target="_blank"
            rel="noopener noreferrer"
            href="https://github.com/lixiaonan354-lang/hamomo"
          >
            {t('fullSource')}
            <ArrowUpRight size={16} />
          </a>
        </Dialog>
      )}
    </>
  )
}
