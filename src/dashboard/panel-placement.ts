import { useLayoutEffect, type RefObject } from 'react'
import type { Panel } from './shortcuts'

// Dim the scene behind an overlapping panel without reflowing the clock or goal.
export function usePanelPlacement(dialog: RefObject<HTMLDialogElement | null>, panel: Panel | null) {
  useLayoutEffect(() => {
    const node = dialog.current
    const root = node?.parentElement
    if (!node || !root || !panel || node.classList.contains('ad-wide')) return
    function reset() {
      if (root) delete root.dataset.room
    }
    function place() {
      if (!node || !root) return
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
      if (collides) root.dataset.room = 'cover'
      else reset()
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
