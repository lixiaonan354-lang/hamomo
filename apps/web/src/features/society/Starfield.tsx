import { useCalm } from '../../design/motion'
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { describe, displayName, type CitizenPersona } from '@hamomo/shared'
import { useCopy } from '../../i18n'
import { clusterLabel, palette, sectors, type Mode } from './layout'
import { createGalaxy, type Galaxy } from './galaxy'
import { gestures } from './gestures'
import type { Secret } from './effects'
import { Avatar, portraitIndex } from '../../design/Hero'
import mist from './veil.webp'
import nebula from './interstellar.webp'
import './sky.css'

type Hover = { p: CitizenPersona; x: number; y: number }
type Props = {
  mode: Mode
  selected: readonly CitizenPersona[]
  onPick?: (p: CitizenPersona) => void
  onEmpty?: () => void
  player?: RefObject<Galaxy | undefined>
  paused?: boolean
  focused?: string
  onScale?: (zoom: number) => void
  onSecret?: (secret: Secret) => void
}
export function Starfield({
  mode,
  selected,
  onPick,
  onEmpty,
  player,
  paused,
  focused,
  onScale,
  onSecret,
}: Props) {
  const { locale, t } = useCopy()
  const canvas = useRef<HTMLCanvasElement>(null)
  const lens = useRef<HTMLCanvasElement>(null)
  const veil = useRef<HTMLImageElement>(null)
  const gas = useRef<HTMLImageElement>(null)
  const inner = useRef<Galaxy>(undefined)
  const engine = player ?? inner
  const ring = useRef<HTMLSpanElement>(null)
  const pointer = useRef(0)
  const [local, setLocal] = useState(false)
  const [hover, setHover] = useState<Hover>()
  const reduced = useCalm()
  const labels = sectors(mode)
  function clear() {
    cancelAnimationFrame(pointer.current)
    engine.current?.leave()
    setHover(undefined)
  }
  function open(x: number, y: number, touch: boolean) {
    if (!onPick) return
    clear()
    const person = engine.current?.hit(x, y, touch)
    if (person) onPick(person)
    else onEmpty?.()
  }
  const tap = useEffectEvent(open)
  const dismiss = useEffectEvent(clear)
  const scale = useEffectEvent((value: number) => onScale?.(value))
  const secret = useEffectEvent((egg: Secret) => onSecret?.(egg))
  useEffect(() => {
    if (!canvas.current || !lens.current || !gas.current || !window.ResizeObserver) return
    const el = canvas.current
    const galaxy = createGalaxy({
      el,
      lens: lens.current,
      nebula: gas.current,
      veil: veil.current,
      reduced,
      local,
      onFallback: () => setLocal(true),
      onScale: scale,
      onSecret: secret,
    })
    engine.current = galaxy
    const clean = player && galaxy ? gestures(el, { galaxy, tap, clear: dismiss }) : undefined
    return () => {
      clean?.()
      cancelAnimationFrame(pointer.current)
      engine.current = undefined
      galaxy?.dispose()
    }
  }, [reduced, local, engine, player])
  useEffect(() => {
    setHover(undefined)
    engine.current?.set(mode, selected)
  }, [mode, selected, reduced, local, engine])
  useEffect(() => {
    engine.current?.pause(paused ?? reduced)
  }, [paused, reduced, local, engine])
  useEffect(() => {
    engine.current?.select(focused)
  }, [focused, reduced, local, engine])
  function find(clientX: number, clientY: number) {
    if (!canvas.current) return
    const bounds = canvas.current.getBoundingClientRect()
    const x = clientX - bounds.left,
      y = clientY - bounds.top
    const p = engine.current?.hover(x, y, ring.current)
    return p
      ? { p, x: Math.max(5, Math.min(x + 15, bounds.width - 209)), y: Math.max(8, y - 78) }
      : undefined
  }
  return (
    <div className={'cosmos' + (player ? ' navigable' : '')} onPointerLeave={clear}>
      <img
        className="nebula"
        ref={gas}
        draggable={false}
        alt=""
        decoding="async"
        width={1024}
        height={1024}
        src={nebula}
      />
      <canvas
        className="stars"
        key={String(local)}
        ref={canvas}
        aria-label={t('stars')}
        style={{ cursor: hover || (!player && onPick) ? 'pointer' : player ? 'grab' : 'default' }}
        onPointerMove={(e) => {
          if (!onPick || e.pointerType === 'touch' || e.buttons) return
          const { clientX, clientY } = e
          cancelAnimationFrame(pointer.current)
          pointer.current = requestAnimationFrame(() => setHover(find(clientX, clientY)))
        }}
        onClick={(e) => {
          if (player || !onPick) return
          const box = e.currentTarget.getBoundingClientRect()
          open(e.clientX - box.left, e.clientY - box.top, false)
        }}
      />
      {player && (
        <img
          ref={veil}
          className="sky-veil"
          src={mist}
          alt=""
          decoding="async"
          draggable={false}
          fetchPriority="low"
        />
      )}
      <canvas className="lens" ref={lens} aria-hidden />
      <span ref={ring} aria-hidden className="star-ring" hidden={!hover} />
      {labels.map((label, i) => {
        const pos = clusterLabel(i, labels.length)
        return (
          <span
            key={label}
            className="star-label"
            title={describe(label, locale)}
            data-cx={parseFloat(pos.left) / 100}
            data-cy={parseFloat(pos.top) / 100}
            style={{ ...pos, color: palette[i] }}
          >
            {describe(label, locale)}
          </span>
        )
      })}
      {hover && onPick && hover.p.id !== focused && (
        <div className="star-tip row" style={{ left: hover.x, top: hover.y }}>
          <Avatar index={portraitIndex(hover.p)} size={35} />
          <div>
            <strong>{displayName(hover.p, locale)}</strong>
            <br />
            {describe(hover.p.role, locale)} · {hover.p.id}
          </div>
        </div>
      )}
    </div>
  )
}
