import { useState } from 'react'
import type { QRCodeSVG as QRRenderer } from 'qrcode.react'
import { LogOut, QrCode } from 'lucide-react'
import { useCopy } from '../i18n'
import { ownerWorkspace, signOut } from '../session'
import './ownerControls.css'

export function OwnerControls() {
  const { t } = useCopy()
  const [status, setStatus] = useState<'ready' | 'pending' | 'error'>('ready')
  const [show, setShow] = useState(false)
  const [Code, setCode] = useState<typeof QRRenderer | null>()
  if (!ownerWorkspace) return null
  // Use only the public origin, never a path, query, fragment or credential.
  const address = location.origin + '/'
  async function toggle() {
    setShow(!show)
    if (show || Code) return
    try {
      const { QRCodeSVG } = await import('qrcode.react')
      setCode(() => QRCodeSVG)
    } catch {
      setCode(null)
    }
  }
  return (
    <div className="owner-controls">
      <div className="owner-buttons">
        <button className="btn" aria-expanded={show} aria-controls="phone-site" onClick={toggle}>
          <QrCode size={17} />
          {t('phoneSite')}
        </button>
        <button
          className="btn"
          disabled={status === 'pending'}
          onClick={async () => {
            setStatus('pending')
            if (!(await signOut())) setStatus('error')
          }}
        >
          <LogOut size={17} />
          {t('signOut')}
        </button>
      </div>
      {status === 'error' && (
        <p className="error" role="alert">
          {t('signOutError')}
        </p>
      )}
      <div id="phone-site" hidden={!show}>
        {show && (
          <>
            <p className="small">{t(Code === null ? 'phoneRetry' : 'phoneHelp')}</p>
            {Code ? (
              <Code
                role="img"
                aria-label={t('siteCode')}
                value={address}
                size={190}
                level="M"
                marginSize={4}
                fgColor="#10142a"
              />
            ) : (
              Code === undefined && <div role="status">{t('loading')}</div>
            )}
            <code>{address}</code>
          </>
        )}
      </div>
    </div>
  )
}
