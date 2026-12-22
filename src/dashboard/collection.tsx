import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link2, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import type { Task, QuickLink } from '../core/contracts'
import { useRowOrder } from './row-order'
import { ActionMenu, type MenuHandle, type MenuAction } from '../ui/action-menu'
import { safeUrl, type Commands } from './helpers'

type Item = Task | QuickLink
type Promotion = { replace: boolean; useTask: (text: string) => void }
type Props = Commands & { items: Item[]; promotion?: Promotion }

function EntryField({
  item,
  link,
  finish,
  t,
  run,
}: Commands & { item?: Item; link: boolean; finish?: () => void }) {
  const [url, setUrl] = useState(item && 'url' in item ? item.url : '')
  const [name, setName] = useState(item ? ('title' in item ? item.title : item.text) : '')
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  async function submit() {
    if (busy) return
    const address = url.trim()
    const title = name.trim()
    if (link && !safeUrl(address)) return setInvalid(true)
    if (!link && !title) return
    const id = item?.id ?? crypto.randomUUID()
    setBusy(true)
    const ok = await run(
      link
        ? {
            type: 'link-save',
            link: { id, url: address, title: title || new URL(address).hostname.slice(0, 80) },
          }
        : { type: 'task-save', task: { id, text: title, done: item && 'done' in item ? item.done : false } },
    )
    if (ok) {
      setName('')
      setUrl('')
      if (finish) finish()
      else {
        input.current?.focus()
        input.current?.scrollIntoView({ block: 'nearest' })
      }
    }
    setBusy(false)
  }
  const title = t(link ? 'address' : item ? 'editTask' : 'task')
  return (
    <form
      className="ad-add"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Escape' && finish) {
          e.preventDefault()
          if (!busy) finish()
        }
        if (e.key === 'Enter') {
          e.preventDefault()
          if (!e.repeat) void submit()
        }
      }}
    >
      <div className="ad-input">
        {link ? <Link2 /> : item ? <Pencil /> : <Plus />}
        <input
          ref={input}
          data-initial={!item || undefined}
          autoFocus={!!item}
          type={link ? 'url' : 'text'}
          maxLength={link ? 2048 : 300}
          aria-label={title}
          placeholder={title}
          readOnly={busy}
          value={link ? url : name}
          aria-invalid={invalid}
          onChange={(e) => {
            if (link) setUrl(e.target.value)
            else setName(e.target.value)
            setInvalid(false)
          }}
        />
      </div>
      {link && (url || item) && (
        <input
          aria-label={t('title')}
          placeholder={t('title')}
          maxLength={80}
          readOnly={busy}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      {invalid && <span role="alert">{t('invalid')}</span>}
    </form>
  )
}

type EntryProps = Omit<Props, 'items'> & {
  item: Item
  edit: () => void
  order: ReturnType<typeof useRowOrder>[number]
}

function Entry({ item, promotion, edit, t, run, order }: EntryProps) {
  const menu = useRef<MenuHandle>(null)
  const task = 'text' in item
  const promote: MenuAction | null =
    task && promotion
      ? {
          label: t('promote'),
          icon: Target,
          shortcut: 'Alt + ↵',
          confirm: promotion.replace ? t('confirmReplace') : undefined,
          invoke: () => promotion.useTask(item.text),
        }
      : null
  return (
    <div
      className="ad-line ad-entry"
      {...order.target}
      onKeyDown={(e) => {
        if (
          !promote ||
          e.key !== 'Enter' ||
          !e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          e.shiftKey ||
          e.nativeEvent.isComposing
        )
          return
        e.preventDefault()
        if (!e.repeat && !e.currentTarget.querySelector(':popover-open')) menu.current?.choose(promote)
      }}
    >
      {task ? (
        <label>
          <input
            type="checkbox"
            checked={item.done}
            aria-keyshortcuts="Alt+Enter Alt+ArrowUp Alt+ArrowDown"
            onKeyDown={order.onKeyDown}
            onChange={() => run({ type: 'task-save', task: { ...item, done: !item.done } })}
          />
          <span
            className={item.done ? 'ad-done' : ''}
            {...order.source}
            onClick={(e) => {
              // A double click must never submit two completion changes.
              e.preventDefault()
              e.currentTarget.closest('label')?.control?.focus()
            }}
            onDoubleClick={edit}
          >
            {item.text}
          </span>
        </label>
      ) : (
        <a
          href={safeUrl(item.url) ? item.url : undefined}
          target="_blank"
          rel="noopener noreferrer"
          {...order.source}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          onKeyDown={order.onKeyDown}
        >
          {item.title}
        </a>
      )}
      <ActionMenu
        ref={menu}
        label={t(task ? 'taskMenu' : 'linkMenu')}
        actions={[
          ...(promote ? [promote] : []),
          { label: t('edit'), icon: Pencil, invoke: edit },
          {
            label: t('remove'),
            icon: Trash2,
            danger: true,
            confirm: t(task ? 'confirmTask' : 'confirmLink'),
            invoke: () => run({ type: task ? 'task-remove' : 'link-remove', id: item.id }),
          },
        ]}
      />
    </div>
  )
}

export function Collection({ items, promotion, ...commands }: Props) {
  const [editing, setEditing] = useState<string | null>(null)
  const active = items.some((item) => item.id === editing)
  const order = useRowOrder(promotion ? 'tasks' : 'links', items, active, commands.run)
  const list = useRef<HTMLDivElement>(null)
  const lastEdit = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (active || lastEdit.current === null) return
    list.current?.querySelectorAll<HTMLElement>('.ad-entry input,.ad-entry a')[lastEdit.current]?.focus()
    lastEdit.current = null
  }, [active])
  function move(event: KeyboardEvent<HTMLDivElement>) {
    if (
      !promotion ||
      active ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    )
      return
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const target = event.target
    if (!(target instanceof HTMLInputElement) || (target.type === 'text' && target.value)) return
    const fields = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>('input'))
    const position = fields.indexOf(target)
    const step = event.key === 'ArrowDown' ? 1 : -1
    event.preventDefault()
    fields[(position + step + fields.length) % fields.length]?.focus()
  }
  return (
    <div className="ad-collection" ref={list} onKeyDown={move}>
      {items.map((item, index) =>
        item.id === editing ? (
          <EntryField
            key={item.id}
            item={item}
            link={!promotion}
            finish={() => setEditing(null)}
            {...commands}
          />
        ) : (
          <Entry
            key={item.id}
            item={item}
            promotion={promotion}
            order={order[index]}
            edit={() => {
              lastEdit.current = index
              setEditing(item.id)
            }}
            {...commands}
          />
        ),
      )}
      <div hidden={active}>
        <EntryField link={!promotion} {...commands} />
      </div>
    </div>
  )
}
