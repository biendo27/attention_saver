import { useState } from 'react'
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

export function Collections({
  language: l,
  quotes,
  dispatch,
}: {
  language: Language
  quotes: Quotes
  dispatch: Dispatch
}) {
  const [draft, edit] = useState<QuoteList | null>(null)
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
    <section>
      <h3>{m.quotes[l]}</h3>
      {draft ? (
        <fieldset disabled={reading}>
          <label>
            {m.name[l]}
            <input
              type="text"
              value={draft.name}
              maxLength={80}
              onChange={(e) => edit({ ...draft, name: e.target.value })}
            />
          </label>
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
                  onClick={() => edit({ ...draft, quotes: draft.quotes.filter((_, idx) => idx !== i) })}
                >
                  {m.remove[l]}
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={draft.quotes.length >= available}
            onClick={() => edit({ ...draft, quotes: [...draft.quotes, blank] })}
          >
            {m.append[l]}
          </button>
          <p>{m.format[l]}</p>
          <label>
            {m.csv[l]}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void addFile(file)
              }}
            />
          </label>
          <div className="af-row">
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
            <button
              type="button"
              onClick={() => {
                edit(null)
                setError(null)
              }}
            >
              {m.cancel[l]}
            </button>
          </div>
        </fieldset>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={quotes.builtIn}
              onChange={(e) => save({ ...quotes, builtIn: e.target.checked })}
            />
            {m.originals[l]}
          </label>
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
              <button
                type="button"
                onClick={() => {
                  edit(list)
                  setError(null)
                }}
              >
                {m.edit[l]}
              </button>
              <button type="button" onClick={() => download(list)}>
                {m.export[l]}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(m.confirm[l] + ' ' + list.name))
                    void save({ ...quotes, lists: quotes.lists.filter((q) => q.id !== list.id) })
                }}
              >
                {m.remove[l]}
              </button>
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
              {m.newList[l]}
            </button>
            {(quotes.lists.length >= 50 || available < 1) && <p>{m.limit[l]}</p>}
          </div>
        </>
      )}
      {error && <p role="alert">{m[error][l]}</p>}
    </section>
  )
}
