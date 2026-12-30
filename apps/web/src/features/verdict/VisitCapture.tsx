import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ScanEye, ZoomIn, ZoomOut } from 'lucide-react'
import { createPortal } from 'react-dom'
import type { ReportSnapshot } from '@hamomo/shared'
import { Dialog } from '../../design/primitives'
import { useCopy } from '../../i18n'
import { isArtifact, Screenshot } from '../mission/Screenshot'

function Picture({ source }: { source: string }) {
  const { t } = useCopy()
  const viewport = useRef<HTMLDivElement>(null)
  const [width, resize] = useState<number>()
  const [missing, markMissing] = useState(false)
  const anchor = useRef({ x: 0.5, y: 0.5 })
  useLayoutEffect(() => {
    const box = viewport.current
    const image = box?.querySelector('img')
    if (!box || !image) return
    box.scrollLeft = anchor.current.x * image.clientWidth - box.clientWidth / 2
    box.scrollTop = anchor.current.y * image.clientHeight - box.clientHeight / 2
  }, [width])
  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const image = event.currentTarget.querySelector('img')
    if (!image?.naturalWidth) return
    const rect = image.getBoundingClientRect()
    anchor.current = event.detail
      ? {
          x: (event.clientX - rect.left) / rect.width,
          y: (event.clientY - rect.top) / rect.height,
        }
      : { x: 0.5, y: 0.5 }
    resize(width ? undefined : Math.max(image.naturalWidth, Math.round(rect.width * 2)))
  }
  return (
    <div className="capture-frame">
      <div className="capture-image" ref={viewport} onErrorCapture={() => markMissing(true)}>
        <button
          type="button"
          className="capture-zoom"
          disabled={missing}
          onClick={toggle}
          aria-label={t(width ? 'diminish' : 'enlarge') + ' · ' + t('screens')}
          style={{ width }}
          data-enlarged={!!width}
        >
          <Screenshot source={source} />
        </button>
      </div>
      {!missing && (
        <span aria-hidden="true">{width ? <ZoomOut size={17} /> : <ZoomIn size={17} />}</span>
      )}
    </div>
  )
}

// Keep private same-mission image paths out of the exportable browser rows.
export function VisitCapture({ report, id }: { report: ReportSnapshot; id: string }) {
  const { t } = useCopy()
  const [show, open] = useState<'inspect' | 'audit'>()
  const steps = report.explorers.filter((step) => step.citizenId === id)
  const picture = (action: 'inspect' | 'audit') => {
    const path = steps.find((item) => item.action === action)?.screenshot
    return path && isArtifact(path) && path.startsWith('/api/missions/' + report.id + '/artifacts/')
      ? path
      : undefined
  }
  const initial = picture('inspect')
  const final = picture('audit')
  const image = show === 'audit' ? final : initial
  const limit = steps.find((step) => step.visualLimit)?.visualLimit
  if (!initial && !final) return null
  return (
    <>
      <button
        className="visit-capture"
        aria-label={t('openCapture') + ' · ' + id}
        onClick={() => open(initial ? 'inspect' : 'audit')}
      >
        <ScanEye size={16} /> {t('openCapture')}
      </button>
      {show &&
        image &&
        createPortal(
          <Dialog
            className="capture-view"
            title={id + ' · ' + t('screens')}
            onClose={() => open(undefined)}
          >
            {initial && final && final !== initial && (
              <div className="tabs">
                {(['inspect', 'audit'] as const).map((action) => (
                  <button key={action} aria-pressed={show === action} onClick={() => open(action)}>
                    {t(action === 'inspect' ? 'initialCapture' : 'finalCapture')}
                  </button>
                ))}
              </div>
            )}
            {limit && <p>{t(limit)}</p>}
            <Picture source={image} key={image} />
            <small>{t('captureNote')}</small>
          </Dialog>,
          document.body,
        )}
    </>
  )
}
