import { useRef, useState } from 'react'
import { Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { ActionMenu } from '../ui/action-menu'
import type { Dispatch, Language, QuoteList, Quotes } from '../core/contracts'
import { messages as m } from './labels'
import { exportQuotes, importQuotes } from './quotes'

function download(list: QuoteList) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob(['\uFEFF', exportQuotes(list.quotes)], { type: 'text/csv;charset=utf-8' }),
  )
  link.download = list.name + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

const blank = { text: '', author: '' }

export function useQuoteEditor() {
  const [draft, setDraft] = useState<QuoteList | null>(null)
  const [discarding, setDiscarding] = useState(false)
  const initial = useRef<QuoteList | null>(null)
  function edit(next: QuoteList | null) {
    if (!next || draft?.id !== next.id) initial.current = next
    setDraft(next)
    setDiscarding(false)
  }
  function back() {
    if (draft !== initial.current) setDiscarding(true)
    else edit(null)
  }
  return { draft, edit, discarding, back, keep: () => setDiscarding(false) }
}

export function Collections({
  language: l,
  quotes,
  dispatch,
  editor: { draft, edit, discarding, keep },
  hiddenQuotes = 0,
  restore,
}: {
  language: Language
  quotes: Quotes
  dispatch: Dispatch
  editor: ReturnType<typeof useQuoteEditor>
  hiddenQuotes?: number
  restore?: () => Promise<void>
}) {
  const upload = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<'invalid' | 'limit' | 'error' | null>(null)
  const [reading, setReading] = useState(false)
  const others = quotes.lists.filter((list) => list.id !== draft?.id)
  const available = 2000 - others.reduce((n, list) => n + list.quotes.length, 0)
  async function save(value: Quotes) {
    setError(null)
    try {
      await dispatch({ type: 'quotes', value })
      edit(null)
    } catch {
      setError('error')
    }
  }
  async function addFile(file: File) {
    if (!draft) return
    setReading(true)
    setError(null)
    try {
      if (file.size > 6000000) throw new Error('size')
      const items = [
        ...draft.quotes.filter((q) => q.text.trim() || q.author.trim()),
        ...importQuotes(await file.text()),
      ]
      if (items.length > available) setError('limit')
      else edit({ ...draft, quotes: items })
    } catch {
      setError('invalid')
    } finally {
      setReading(false)
    }
  }

  return (
    <section className="af-settings af-quotes">
      {draft ? (
        <fieldset disabled={reading}>
          <label className="af-list-title">
            <span className="visually-hidden">{m.name[l]}</span>
            <input
              type="text"
              autoFocus
              placeholder={m.name[l]}
              value={draft.name}
              maxLength={80}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing)
                  e.currentTarget.closest('fieldset')?.querySelector('textarea')?.focus()
              }}
              onChange={(e) => edit({ ...draft, name: e.target.value })}
            />
          </label>
          {discarding && (
            <div className="af-row af-discard">
              <span role="alert">{m.discard[l]}</span>
              <button onClick={keep}>{m.keep[l]}</button>
              <button
                className="ad-danger"
                onClick={() => {
                  edit(null)
                  setError(null)
                }}
              >
                {m.discardLabel[l]}
              </button>
            </div>
          )}
          <div className="af-items">
            {draft.quotes.map((q, i) => (
              <div key={i} className="af-row">
                <textarea
                  aria-label={m.quote[l] + ' ' + (i + 1)}
                  placeholder={m.quote[l]}
                  maxLength={500}
                  value={q.text}
                  onChange={(e) =>
                    edit({ ...draft, quotes: draft.quotes.with(i, { ...q, text: e.target.value }) })
                  }
                />
                <input
                  type="text"
                  aria-label={m.author[l] + ' ' + (i + 1)}
                  placeholder={m.author[l]}
                  maxLength={120}
                  value={q.author}
                  onChange={(e) =>
                    edit({ ...draft, quotes: draft.quotes.with(i, { ...q, author: e.target.value }) })
                  }
                />
                <button
                  type="button"
                  aria-label={m.remove[l] + ' ' + (i + 1)}
                  title={m.remove[l]}
                  onClick={() => edit({ ...draft, quotes: draft.quotes.filter((_, idx) => idx !== i) })}
                >
                  <X />
                </button>
              </div>
            ))}
          </div>
          <div className="af-row af-add">
            <button
              type="button"
              disabled={draft.quotes.length >= available}
              onClick={() => {
                edit({ ...draft, quotes: [...draft.quotes, blank] })
                requestAnimationFrame(() =>
                  document.querySelector<HTMLTextAreaElement>('.af-items > div:last-child textarea')?.focus(),
                )
              }}
            >
              <Plus />
              {m.append[l]}
            </button>
            <button type="button" title={m.format[l]} onClick={() => upload.current?.click()}>
              <Upload />
              {m.csv[l]}
            </button>
            <input
              hidden
              ref={upload}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void addFile(file)
              }}
            />
            <button
              type="button"
              className="ad-solid"
              disabled={
                !draft.name.trim() || !draft.quotes.length || draft.quotes.some((q) => !q.text.trim())
              }
              onClick={() => {
                const list = {
                  ...draft,
                  name: draft.name.trim(),
                  quotes: draft.quotes.map((q) => ({ text: q.text.trim(), author: q.author.trim() })),
                }
                const index = quotes.lists.findIndex((q) => q.id === draft.id)
                void save({
                  ...quotes,
                  lists: index < 0 ? [...others, list] : quotes.lists.with(index, list),
                })
              }}
            >
              {m.save[l]}
            </button>
          </div>
        </fieldset>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              aria-describedby="af-collection-details"
              checked={quotes.builtIn}
              onChange={(e) => save({ ...quotes, builtIn: e.target.checked })}
            />
            {m.originals[l]}
          </label>
          <p id="af-collection-details">
            {m.collectionDetails[l]} {m.shortcut[l]}
          </p>
          {hiddenQuotes > 0 && restore && (
            <button
              type="button"
              className="af-restore"
              onClick={() => restore().catch(() => setError('error'))}
            >
              {m.restore[l]} ({hiddenQuotes})
            </button>
          )}
          {quotes.lists.map((list, i) => (
            <div className="af-row" key={list.id}>
              <label>
                <input
                  type="checkbox"
                  checked={list.enabled}
                  onChange={(e) =>
                    save({ ...quotes, lists: quotes.lists.with(i, { ...list, enabled: e.target.checked }) })
                  }
                />
                {list.name} ({list.quotes.length})
              </label>
              <ActionMenu
                label={m.options[l]}
                actions={[
                  {
                    label: m.edit[l],
                    icon: Pencil,
                    invoke: () => {
                      edit(list)
                      setError(null)
                    },
                  },
                  { label: m.export[l], icon: Download, invoke: () => download(list) },
                  {
                    label: m.remove[l],
                    icon: Trash2,
                    danger: true,
                    confirm: m.confirm[l],
                    invoke: () => save({ ...quotes, lists: quotes.lists.filter((q) => q.id !== list.id) }),
                  },
                ]}
              />
            </div>
          ))}
          <div className="af-row">
            <button
              type="button"
              disabled={quotes.lists.length >= 50 || available < 1}
              onClick={() => {
                edit({ id: crypto.randomUUID(), name: '', enabled: true, quotes: [blank] })
                setError(null)
              }}
            >
              <Plus />
              {m.newList[l]}
            </button>
            {(quotes.lists.length >= 50 || available < 1) && <p>{m.limit[l]}</p>}
          </div>
        </>
      )}
      {error && (
        <p role="alert">
          {m[error][l]} {error === 'invalid' && m.format[l]}
        </p>
      )}
    </section>
  )
}
