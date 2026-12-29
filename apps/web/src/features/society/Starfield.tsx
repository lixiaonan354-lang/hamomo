import { useCalm } from '../../design/motion'
import { useEffect, useRef, useState } from 'react'
import { describe, displayName, type CitizenPersona } from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { clusterLabel, palette, sectors, type Mode } from './layout'

import { createGalaxy } from './galaxy'
import { Avatar, portraitIndex } from '../../design/Hero'
type Hover = { p: CitizenPersona; x: number; y: number }
type Props = { mode: Mode; selected: ReadonlySet<string>; onPick?: (p: CitizenPersona) => void }
export function Starfield({ mode, selected, onPick }: Props) {
  const { locale, t } = useCopy()
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createGalaxy>>(undefined)
  const ring = useRef<HTMLSpanElement>(null)
  const pointer = useRef(0)
  const [local, setLocal] = useState(false)
  const [hover, setHover] = useState<Hover>()
  const reduced = useCalm()
  const labels = sectors(mode)
  useEffect(() => {
    if (!canvas.current || !window.ResizeObserver) return
    const galaxy = createGalaxy(canvas.current, reduced, local, () => setLocal(true))
    engine.current = galaxy
    return () => {
      cancelAnimationFrame(pointer.current)
      engine.current = undefined
      galaxy?.dispose()
    }
  }, [reduced, local])
  useEffect(() => {
    setHover(undefined)
    engine.current?.set(mode, selected)
  }, [mode, selected, reduced, local])
  function find(clientX: number, clientY: number) {
    if (!canvas.current) return
    const bounds = canvas.current.getBoundingClientRect()
    const x = clientX - bounds.left,
      y = clientY - bounds.top
    const p = engine.current?.pick(x, y, ring.current)
    return p
      ? { p, x: Math.max(4, Math.min(x + 12, bounds.width - 209)), y: Math.max(8, y - 78) }
      : undefined
  }
  return (
    <div
      className="cosmos"
      onPointerLeave={() => {
        cancelAnimationFrame(pointer.current)
        engine.current?.leave()
        setHover(undefined)
      }}
    >
      <canvas
        key={String(local)}
        ref={canvas}
        aria-label={t('stars')}
        style={{ cursor: hover ? 'pointer' : 'default' }}
        onPointerMove={(e) => {
          if (!onPick || e.pointerType === 'touch') return
          const { clientX, clientY } = e
          cancelAnimationFrame(pointer.current)
          pointer.current = requestAnimationFrame(() => setHover(find(clientX, clientY)))
        }}
        onClick={(e) => {
          if (!onPick) return
          cancelAnimationFrame(pointer.current)
          const item = hover ?? find(e.clientX, e.clientY)
          if (item) {
            engine.current?.leave()
            setHover(undefined)
            onPick(item.p)
          }
        }}
      />
      <span ref={ring} aria-hidden className="star-ring" hidden={!hover} />
      {labels.map((label, i) => (
        <span
          key={label}
          className="star-label"
          title={describe(label, locale)}
          style={{ ...clusterLabel(i, labels.length), color: palette[i] }}
        >
          {describe(label, locale)}
        </span>
      ))}
      {hover && onPick && (
        <div className="star-tip row" style={{ left: hover.x, top: hover.y }}>
          <Avatar index={portraitIndex(hover.p)} size={35} />
          <div>
            <strong>{displayName(hover.p, locale)}</strong>
            <br />
            {describe(hover.p.role, locale)} · {hover.p.age}
          </div>
        </div>
      )}
    </div>
  )
}
