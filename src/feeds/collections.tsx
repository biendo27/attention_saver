import { memo, useCallback, useRef, useState } from 'react'
import { Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { ActionMenu } from '../ui/action-menu'
import { isConflict } from '../core/protocol'
import type { Action, Quote, Dispatch, Language, QuoteList, Quotes } from '../core/contracts'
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

let nextKey = 0
function row(quote: Quote = { text: '', author: '' }) {
  return { ...quote, key: ++nextKey }
}
type Draft = Omit<QuoteList, 'quotes'> & { quotes: ReturnType<typeof row>[]; previous: QuoteList | null }
type Update = (index: number, quote: Quote | null) => void

const QuoteRow = memo(function QuoteRow({
  q,
  i,
  l,
  update,
}: {
  q: Quote
  i: number
  l: Language
  update: Update
}) {
  return (
    <div className="af-row">
      <textarea
        aria-label={m.quote[l] + ' ' + (i + 1)}
        placeholder={m.quote[l]}
        maxLength={500}
        value={q.text}
        onChange={(e) => update(i, { ...q, text: e.target.value })}
      />
      <input
        type="text"
        aria-label={m.author[l] + ' ' + (i + 1)}
        placeholder={m.author[l]}
        maxLength={120}
        value={q.author}
        onChange={(e) => update(i, { ...q, author: e.target.value })}
      />
      <button
        type="button"
        aria-label={m.remove[l] + ' ' + (i + 1)}
        title={m.remove[l]}
        onClick={() => update(i, null)}
      >
        <X />
      </button>
    </div>
  )
})

export function useQuoteEditor() {
  const [error, setError] = useState<'invalid' | 'limit' | 'error' | 'conflict' | null>(null)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [discarding, setDiscarding] = useState(false)
  const initial = useRef<Draft | null>(null)
  function edit(next: Draft | null) {
    if (!next) {
      initial.current = null
      setError(null)
    }
    setDraft(next)
    setDiscarding(false)
  }
  function open(previous: QuoteList | null) {
    const list = previous ?? {
      id: crypto.randomUUID(),
      name: '',
      enabled: true,
      quotes: [{ text: '', author: '' }],
    }
    initial.current = { ...list, previous, quotes: list.quotes.map(row) }
    edit(initial.current)
  }
  const update = useCallback<Update>((index, quote) => {
    setDiscarding(false)
    setDraft(
      (current) =>
        current && {
          ...current,
          quotes: quote
            ? current.quotes.with(index, { ...current.quotes[index], ...quote })
            : current.quotes.toSpliced(index, 1),
        },
    )
  }, [])
  function back() {
    if (busy) return
    if (draft !== initial.current) setDiscarding(true)
    else edit(null)
  }
  return {
    draft,
    error,
    setError,
    busy,
    setBusy,
    edit,
    open,
    update,
    discarding,
    back,
    keep: () => setDiscarding(false),
  }
}

function clean(draft: Draft): QuoteList {
  return {
    id: draft.id,
    enabled: draft.enabled,
    name: draft.name.trim(),
    quotes: draft.quotes.map((q) => ({ text: q.text.trim(), author: q.author.trim() })),
  }
}

export function Collections({
  language: l,
  quotes,
  dispatch,
  editor: { draft, error, setError, busy, setBusy, edit, open, update, discarding, keep },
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
  const others = quotes.lists.filter((list) => list.id !== draft?.id)
  const available = 2000 - others.reduce((n, list) => n + list.quotes.length, 0)
  async function save(action: Action) {
    setBusy(true)
    setError(null)
    try {
      await dispatch(action)
      if (draft) edit(null)
    } catch (error) {
      setError(isConflict(error) ? 'conflict' : 'error')
    } finally {
      setBusy(false)
    }
  }
  async function addFile(file: File) {
    if (!draft) return
    setBusy(true)
    setError(null)
    try {
      if (file.size > 6000000) throw new Error('size')
      const items = [
        ...draft.quotes.filter((q) => q.text.trim() || q.author.trim()),
        ...importQuotes(await file.text()).map(row),
      ]
      if (items.length > available) setError('limit')
      else edit({ ...draft, quotes: items })
    } catch {
      setError('invalid')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="af-settings af-quotes">
      {draft ? (
        <fieldset disabled={busy}>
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
              <QuoteRow key={q.key} q={q} i={i} l={l} update={update} />
            ))}
          </div>
          <div className="af-row af-add">
            <button
              type="button"
              disabled={draft.quotes.length >= available}
              onClick={() => {
                edit({ ...draft, quotes: [...draft.quotes, row()] })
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
                if (draft.quotes.length > available || (!draft.previous && others.length >= 50))
                  return setError('limit')
                void save({ type: 'quote-list', previous: draft.previous, list: clean(draft) })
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
              onChange={(e) => save({ type: 'quote-built-in', enabled: e.target.checked })}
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
          {quotes.lists.map((list) => (
            <div className="af-row" key={list.id}>
              <label>
                <input
                  type="checkbox"
                  checked={list.enabled}
                  onChange={(e) =>
                    save({ type: 'quote-list', previous: list, list: { ...list, enabled: e.target.checked } })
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
                      open(list)
                      setError(null)
                    },
                  },
                  { label: m.export[l], icon: Download, invoke: () => download(list) },
                  {
                    label: m.remove[l],
                    icon: Trash2,
                    danger: true,
                    confirm: m.confirm[l],
                    invoke: () => save({ type: 'quote-list', previous: list, list: null }),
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
                open(null)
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
          {error === 'conflict'
            ? l === 'en'
              ? 'This list changed or was deleted in another tab.'
              : 'Danh sách này đã được sửa hoặc xoá ở tab khác.'
            : m[error][l]}
          {draft && error === 'conflict' && (
            <button onClick={() => download(clean(draft))}>{m.export[l]}</button>
          )}{' '}
          {error === 'invalid' && m.format[l]}
        </p>
      )}
    </section>
  )
}
