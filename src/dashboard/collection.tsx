import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link2, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import type { Action, Task, QuickLink } from '../core/contracts'
import { useRowOrder } from './row-order'
import { ActionMenu, type MenuHandle, type MenuAction } from '../ui/action-menu'
import { safeUrl, type Commands } from './helpers'

type Item = Task | QuickLink
type Promotion = { replace: boolean; useTask: (text: string) => void }
type Draft = { id: string; item?: Item; url: string; name: string; busy: boolean }
function begin(item?: Item): Draft {
  return {
    id: item?.id ?? crypto.randomUUID(),
    item,
    url: item && 'url' in item ? item.url : '',
    name: item ? ('title' in item ? item.title : item.text) : '',
    busy: false,
  }
}

export function useCollectionDrafts() {
  const [adding, setAdding] = useState(() => begin())
  const [editing, setEditing] = useState<Draft[]>([])
  function update(draft: Draft) {
    if (!draft.item) setAdding(draft)
    else setEditing((rows) => rows.map((row) => (row.id === draft.id ? draft : row)))
  }
  function finish(draft: Draft) {
    if (!draft.item) setAdding(begin())
    else setEditing((rows) => rows.filter((row) => row.id !== draft.id))
  }
  return {
    adding,
    editing,
    update,
    finish,
    edit: (item: Item) => setEditing((rows) => [...rows, begin(item)]),
  }
}
type Props = Commands & {
  items: Item[]
  promotion?: Promotion
  drafts: ReturnType<typeof useCollectionDrafts>
}

function command({ item, id }: Draft, link: boolean, title: string, url: string): Action | null {
  if (!link) {
    if (!item) return { type: 'task-save', id, patch: { text: title, done: false }, previous: null }
    if (!('text' in item) || item.text === title) return null
    return { type: 'task-save', id, patch: { text: title }, previous: { text: item.text } }
  }
  title ||= new URL(url).hostname.slice(0, 80)
  if (!item) return { type: 'link-save', id, patch: { url, title }, previous: null }
  if (!('url' in item)) return null
  const patch: Partial<Pick<QuickLink, 'url' | 'title'>> = {}
  const previous: typeof patch = {}
  if (url !== item.url) {
    patch.url = url
    previous.url = item.url
  }
  if (title !== item.title) {
    patch.title = title
    previous.title = item.title
  }
  return Object.keys(patch).length ? { type: 'link-save', id, patch, previous } : null
}

function EntryField({
  draft,
  current,
  link,
  drafts: { update, finish },
  t,
  run,
}: Commands & { draft: Draft; current?: Item; link: boolean; drafts: Props['drafts'] }) {
  const { url, name, item, busy } = draft
  const [invalid, setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const changed =
    item &&
    (!current ||
      ('text' in item && 'text' in current
        ? item.text !== current.text
        : 'url' in item &&
          'url' in current &&
          ((url !== item.url && current.url !== item.url) ||
            (name !== item.title && current.title !== item.title))))
  async function submit() {
    if (busy || changed) return
    const address = url.trim()
    const title = name.trim()
    if (link && !safeUrl(address)) return setInvalid(true)
    if (!link && !title) return
    const action = command(draft, link, title, address)
    if (action) {
      update({ ...draft, busy: true })
      if (!(await run(action))) return update({ ...draft, busy: false })
    }
    finish(draft)
    if (!item) {
      input.current?.focus()
      input.current?.scrollIntoView({ block: 'nearest' })
    }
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
        if (e.key === 'Escape' && item) {
          e.preventDefault()
          if (!busy) finish(draft)
        }
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          if (!e.repeat) void submit()
        }
      }}
    >
      <div className="ad-input">
        {link ? <Link2 /> : item ? <Pencil /> : <Plus />}
        <input
          ref={input}
          data-initial
          autoFocus={!!item}
          type={link ? 'url' : 'text'}
          maxLength={link ? 2048 : 300}
          aria-label={title}
          placeholder={title}
          readOnly={busy}
          value={link ? url : name}
          aria-invalid={invalid}
          onChange={(e) => {
            update({ ...draft, [link ? 'url' : 'name']: e.target.value })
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
          onChange={(e) => update({ ...draft, name: e.target.value })}
        />
      )}
      {(item || url || name) && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setInvalid(false)
            finish(draft)
          }}
        >
          {t('discardDraft')}
        </button>
      )}
      {changed && <span role="alert">{t('changedItem')}</span>}
      {invalid && <span role="alert">{t('invalid')}</span>}
    </form>
  )
}

type EntryProps = Omit<Props, 'items' | 'drafts'> & {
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
            onChange={() =>
              run({
                type: 'task-save',
                id: item.id,
                patch: { done: !item.done },
                previous: { done: item.done },
              })
            }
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
            invoke: () =>
              run(task ? { type: 'task-remove', previous: item } : { type: 'link-remove', previous: item }),
          },
        ]}
      />
    </div>
  )
}

export function Collection({ items, promotion, drafts, ...commands }: Props) {
  const { editing, adding } = drafts
  const active = editing.length > 0
  const rows = [
    ...items,
    ...editing.filter((draft) => !items.some((item) => item.id === draft.id)).map((draft) => draft.item!),
  ]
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
      {rows.map((item, index) => {
        const draft = editing.find((row) => row.id === item.id)
        return draft ? (
          <EntryField
            key={item.id}
            draft={draft}
            current={items[index]}
            link={!promotion}
            drafts={drafts}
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
              drafts.edit(item)
            }}
            {...commands}
          />
        )
      })}
      {!active && (
        <div>
          <EntryField draft={adding} link={!promotion} drafts={drafts} {...commands} />
        </div>
      )}
    </div>
  )
}
