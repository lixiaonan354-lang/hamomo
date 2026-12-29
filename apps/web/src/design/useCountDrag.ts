import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react'
import { atPosition, portion, thumbRadius, type Tick } from './countScale'

type Gesture = {
  id: number
  startX: number
  startY: number
  original: number
  left: number
  width: number
  offset?: number
  active: boolean
  ticks: readonly Tick[]
  last: number
  frame: number
}
type DragEvent = PointerEvent<HTMLDivElement>

// Let the browser keep vertical page scrolling and pinch zoom. Only a horizontal
// gesture updates the value. A tap on the thumb leaves the exact count alone.
export function useCountDrag(value: number, ticks: readonly Tick[], commit: (n: number) => void) {
  const gesture = useRef<Gesture | undefined>(undefined)
  const input = useRef<HTMLInputElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  useEffect(() => {
    const track = rail.current
    // Chromium can treat the next tap as a fling stop after a horizontal swipe.
    // Only suppress the default for an active one-finger drag on this track.
    function preventFling(event: TouchEvent) {
      if (event.cancelable && event.touches.length === 1 && gesture.current?.active) {
        event.preventDefault()
      }
    }
    track?.addEventListener('touchmove', preventFling, { passive: false })
    return () => {
      track?.removeEventListener('touchmove', preventFling)
      if (gesture.current) cancelAnimationFrame(gesture.current.frame)
      gesture.current = undefined
    }
  }, [])
  function down(e: DragEvent) {
    if (!e.isPrimary || e.button !== 0 || gesture.current || ticks.length < 2) return
    // Native range controls interpolate linearly. In particular, Firefox can
    // reapply that value *after* pointerup. The rail owns pointer events and
    // the real input keeps native keyboard and assistive technology behaviour.
    const track = e.currentTarget
    const box = track.getBoundingClientRect()
    const width = box.width - thumbRadius * 2
    const left = box.left + thumbRadius
    const distance = e.clientX - left - portion(value, ticks) * width
    track.setPointerCapture(e.pointerId)
    if (e.pointerType !== 'touch') {
      e.preventDefault()
      input.current?.focus({ preventScroll: true })
    }
    gesture.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      left,
      width,
      ticks,
      original: value,
      offset: Math.abs(distance) <= thumbRadius ? distance : undefined,
      active: false,
      frame: 0,
      last: value,
    }
  }
  function read(g: Gesture, clientX: number) {
    const x = clientX - g.left
    // A thumb grabbed off-centre follows the finger without a jump, and can
    // still reach the two limits without dragging off the screen.
    const adjusted = x > 0 && x < g.width ? x - (g.offset ?? 0) : x
    return atPosition(adjusted, g.width, g.ticks)
  }
  function move(e: DragEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    if (!g.active) {
      const dx = Math.abs(e.clientX - g.startX)
      const dy = Math.abs(e.clientY - g.startY)
      if (e.pointerType === 'touch' && dy > dx) return
      if (dx < 2) return
      g.active = true
      setDragging(true)
    }
    g.last = read(g, e.clientX)
    if (!g.frame)
      g.frame = requestAnimationFrame(() => {
        g.frame = 0
        if (gesture.current === g) commit(g.last)
      })
  }
  function end(e: DragEvent) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    cancelAnimationFrame(g.frame)
    gesture.current = undefined
    setDragging(false)
    if (e.type !== 'pointerup' || (!g.active && Math.abs(e.clientY - g.startY) > 8)) {
      if (g.active) commit(g.original)
      return
    }
    if (!g.active && g.offset !== undefined && Math.abs(e.clientX - g.startX) < 2) return
    commit(read(g, e.clientX))
  }
  return {
    dragging,
    handlers: {
      ref: rail,
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
    },
    inputProps: {
      ref: input,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        if (!gesture.current) commit(e.target.valueAsNumber)
      },
    },
  }
}
