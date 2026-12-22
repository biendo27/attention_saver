import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import './action-menu.css'

export interface MenuAction {
  label: string
  icon: LucideIcon
  shortcut?: string
  confirm?: string
  danger?: boolean
  invoke: () => void
}

export type MenuHandle = { choose: (action: MenuAction) => void }

type Props = { label: string; actions: MenuAction[]; ref?: Ref<MenuHandle> }

export function ActionMenu({ label, actions, ref }: Props) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<MenuAction | null>(null)

  function close() {
    menu.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }
  function choose(action: MenuAction, confirmed = false) {
    if (action.confirm && !confirmed) {
      // A shortcut can reopen the popover before its close event arrives.
      // Each request needs a fresh focus pass and an explicit confirmation.
      setPending({ ...action })
      menu.current?.showPopover()
    } else {
      close()
      action.invoke()
    }
  }
  useImperativeHandle(ref, () => ({ choose }))

  useLayoutEffect(() => {
    const node = menu.current
    const anchor = trigger.current
    if (!node || !anchor || !open) return
    function position() {
      if (!anchor || !node) return
      const { top, bottom, right, left } = anchor.getBoundingClientRect()
      const { offsetWidth: w, offsetHeight: h } = node
      const boundary =
        anchor.closest('.ad-dialog:not(.ad-wide)')?.getBoundingClientRect().bottom ?? innerHeight
      const above = bottom + h + 6 > boundary && top > h + 14
      const y = above ? top - h - 6 : bottom + 6
      node.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + 'px'
      const x = anchor.closest('.ad-goal-row') ? left : right - w
      node.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'
    }
    position()
    node.querySelector('button')?.focus({ preventScroll: true })
    window.addEventListener('resize', position)
    document.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      document.removeEventListener('scroll', position, true)
    }
  }, [open, pending])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="ad-more"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        popoverTarget={id}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            menu.current?.showPopover()
          }
        }}
      >
        <Ellipsis />
      </button>
      <div
        popover="auto"
        ref={menu}
        id={id}
        className="ad-menu"
        role="menu"
        aria-label={label}
        aria-describedby={pending ? id + '-confirm' : undefined}
        onToggle={(e) => {
          const visible = e.currentTarget.matches(':popover-open')
          setOpen(visible)
          if (!visible) setPending(null)
        }}
        onKeyDown={(event) => {
          const key = event.key
          if (event.repeat && (key === 'Enter' || key === ' ')) return event.preventDefault()
          if (key === 'Tab') return close()
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].includes(key)) return
          event.preventDefault()
          event.stopPropagation()
          if (key === 'Escape') return close()
          const items = Array.from(event.currentTarget.querySelectorAll('button'))
          const i = items.indexOf(document.activeElement as HTMLButtonElement)
          const move = key === 'ArrowDown' ? 1 : -1
          const next =
            key === 'Home' ? 0 : key === 'End' ? items.length - 1 : (i + move + items.length) % items.length
          items[next]?.focus()
        }}
      >
        {pending && <p id={id + '-confirm'}>{pending.confirm}</p>}
        {(pending ? [pending] : actions).map((action) => (
          <button
            type="button"
            key={action.label}
            role="menuitem"
            tabIndex={-1}
            className={action.danger ? 'ad-danger' : undefined}
            onClick={() => choose(action, pending === action)}
          >
            <action.icon />
            {action.label}
            {!pending && action.shortcut && <kbd aria-hidden="true">{action.shortcut}</kbd>}
          </button>
        ))}
      </div>
    </>
  )
}
