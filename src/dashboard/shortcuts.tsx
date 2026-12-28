import { useLayoutEffect } from 'react'
import { Link2, ListChecks, NotebookPen, ChartColumn, ChartNoAxesCombined, Keyboard } from 'lucide-react'
import type { Translate } from './labels'

export const toolItems = {
  tasks: { icon: ListChecks, key: 'T' },
  notes: { icon: NotebookPen, key: 'N' },
  links: { icon: Link2, key: 'L' },
  stats: { icon: ChartColumn, key: 'F' },
  insights: { icon: ChartNoAxesCombined, key: 'I' },
  shortcuts: { icon: Keyboard, key: '?' },
}
export type Tool = keyof typeof toolItems
export type Panel = 'weather' | 'settings' | 'tools' | 'feeds' | 'quotes' | Tool

const keys = {
  goal: 'G',
  tasks: toolItems.tasks.key,
  notes: toolItems.notes.key,
  links: toolItems.links.key,
  insights: toolItems.insights.key,
  stats: toolItems.stats.key,
  weather: 'W',
  search: '/',
  settings: ',',
  shortcuts: toolItems.shortcuts.key,
}
type Shortcut = keyof typeof keys
type Destination = Exclude<Shortcut, 'search'> | 'tools'

export function useShortcuts(panel: Panel | null, onKey: (key: Destination) => void) {
  useLayoutEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.isComposing ||
        e.keyCode === 229 ||
        e.repeat ||
        (e.shiftKey && e.key !== '?')
      )
        return
      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          e.target.closest('input:not([type=checkbox]),textarea,select,[role=menu]'))
      )
        return
      if (document.querySelector(':popover-open')) return
      const action = (Object.keys(keys) as Shortcut[]).find((key) => keys[key] === e.key.toUpperCase())
      const destination = action === 'search' ? 'tools' : action
      if (destination && (!panel || panel === destination)) {
        e.preventDefault()
        onKey(destination)
      }
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [panel, onKey])
}

export function ToolList({ t, show, failed }: { t: Translate; show: (tool: Tool) => void; failed: boolean }) {
  return (Object.keys(toolItems) as Tool[]).map((key) => {
    const { icon: Icon, key: shortcut } = toolItems[key]
    return (
      <button className="ad-option" key={key} onClick={() => show(key)} aria-label={t(key)}>
        <Icon />
        {t(key)}
        {key === 'notes' && failed && ' !'}
        <kbd aria-hidden="true">{shortcut}</kbd>
      </button>
    )
  })
}

export function Shortcuts({ t }: { t: Translate }) {
  return (
    <dl className="ad-shortcuts">
      {Object.entries({
        ...keys,
        chooseRow: '↑ ↓',
        reorder: 'Alt + ↑ ↓',
        promote: 'Alt + ↵',
        close: 'Esc',
      }).map(([key, shortcut]) => (
        <div key={key}>
          <dt>{t(key as Shortcut | 'chooseRow' | 'reorder' | 'promote' | 'close')}</dt>
          <dd>
            <kbd>{shortcut}</kbd>
          </dd>
        </div>
      ))}
    </dl>
  )
}
