import { useLayoutEffect, type RefObject } from 'react'
import type { Panel } from './shortcuts'

// Leave the photo and the goal still whenever the panel already fits beside them.
export function usePanelPlacement(dialog: RefObject<HTMLDialogElement | null>, panel: Panel | null) {
  useLayoutEffect(() => {
    const node = dialog.current
    const root = node?.parentElement
    if (!node || !root || !panel || node.classList.contains('ad-wide')) return
    function reset() {
      if (root) {
        delete root.dataset.room
        root.style.removeProperty('--shift')
      }
    }
    function place() {
      if (!node || !root) return
      reset()
      const box = node.getBoundingClientRect()
      const items = root.querySelectorAll('.ad-priority > :not(.ad-minimize), .ad-welcome > *')
      const areas = Array.from(items, (el) => el.getBoundingClientRect())
      const collides = areas.some(
        (r) =>
          r.left < box.right + 22 &&
          r.right > box.left - 22 &&
          r.bottom > box.top - 20 &&
          r.top < box.bottom + 20,
      )
      if (innerWidth >= 940) {
        if (collides) root.dataset.room = node.dataset.edge?.endsWith('left') ? 'left' : 'right'
        return
      }
      const top = Math.min(...areas.map((r) => r.top))
      const bottom = Math.max(...areas.map((r) => r.bottom))
      const lift = Math.max(0, bottom + 28 - box.top)
      const headerBottom = root.querySelector('header')?.getBoundingClientRect().bottom ?? 0
      if (collides && (node.dataset.edge?.startsWith('top-') || top - lift < headerBottom + 12))
        root.dataset.room = 'cover'
      else if (collides) root.style.setProperty('--shift', -lift + 'px')
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(node)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      reset()
    }
  }, [dialog, panel])
}
