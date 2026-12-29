import { useSyncExternalStore } from 'react'

const media = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')
function subscribe(listener: () => void) {
  const motion = media()
  motion?.addEventListener?.('change', listener)
  return () => motion?.removeEventListener?.('change', listener)
}
// Framer Motion, the raster engines and charts must agree even if the OS setting
// changes while a mission is running.
export function useCalm() {
  return useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => true,
  )
}

export function observeCanvas(canvas: HTMLCanvasElement, notify: (visible: boolean) => void) {
  let onScreen = false
  const refresh = () => {
    const modals = document.querySelectorAll('dialog[open]')
    const modal = modals[modals.length - 1]
    notify(onScreen && !document.hidden && (!modal || modal.contains(canvas)))
  }
  const intersection = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)?.isIntersecting ?? false
    refresh()
  })
  intersection.observe(canvas)
  const modal = new MutationObserver((changes) => {
    if (
      changes.some(
        (change) =>
          change.type === 'attributes' ||
          [...change.addedNodes, ...change.removedNodes].some((n) => n instanceof HTMLDialogElement),
      )
    )
      refresh()
  })
  modal.observe(document.body, {
    attributes: true,
    attributeFilter: ['open'],
    childList: true,
    subtree: true,
  })
  document.addEventListener('visibilitychange', refresh)
  return () => {
    intersection.disconnect()
    modal.disconnect()
    document.removeEventListener('visibilitychange', refresh)
  }
}
