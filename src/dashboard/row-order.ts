import { useState, type DragEvent, type KeyboardEvent } from 'react'
import type { Commands } from './helpers'

type Drag = { id: string; over?: string; after?: boolean }
type Row = { id: string }
const format = 'application/x-attention-row'

function lowerHalf(event: DragEvent) {
  const box = event.currentTarget.getBoundingClientRect()
  return event.clientY >= box.top + box.height / 2
}

export function useRowOrder(list: 'tasks' | 'links', items: Row[], editing: boolean, run: Commands['run']) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const enabled = !editing && items.length > 1
  const active = enabled && drag && items.some((item) => item.id === drag.id) ? drag : null
  return items.map(({ id }, index) => {
    const canDrop = active && active.id !== id
    return {
      source: {
        draggable: enabled,
        onDragStart(e: DragEvent) {
          if (!enabled) return e.preventDefault()
          // No URLs or task text in an external drop. Only this list knows the source ID.
          e.dataTransfer.clearData()
          e.dataTransfer.setData(format, 'move')
          e.dataTransfer.effectAllowed = 'move'
          setDrag({ id })
        },
        onDragEnd: () => setDrag(null),
      },
      target: {
        'data-insert': active?.over === id ? (active.after ? 'after' : 'before') : undefined,
        onDragOver(e: DragEvent) {
          if (!canDrop || !e.dataTransfer.types.includes(format)) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          const after = lowerHalf(e)
          if (active.over !== id || active.after !== after) setDrag({ id: active.id, over: id, after })
        },
        onDragLeave(e: DragEvent) {
          if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
          if (active?.over === id) setDrag({ id: active.id })
        },
        onDrop(e: DragEvent) {
          if (!canDrop || !e.dataTransfer.types.includes(format)) return
          e.preventDefault()
          setDrag(null)
          void run({ type: 'move-item', list, id: active.id, anchor: id, after: lowerHalf(e) })
        },
      },
      onKeyDown(e: KeyboardEvent<HTMLElement>) {
        if (!enabled || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.nativeEvent.isComposing) return
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
        e.preventDefault()
        const after = e.key === 'ArrowDown'
        const neighbor = items[index + (after ? 1 : -1)]
        if (!neighbor) return
        const field = e.currentTarget
        void run({ type: 'move-item', list, id, anchor: neighbor.id, after }).then((ok) => {
          if (!ok) return
          requestAnimationFrame(() => {
            // DOM moves can blur the active row. Never pull focus back from another control.
            if (field.isConnected && document.activeElement === document.body) field.focus()
            if (field === document.activeElement) field.scrollIntoView({ block: 'nearest' })
          })
        })
      },
    }
  })
}
