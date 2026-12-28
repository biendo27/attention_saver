import { memo, useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { Search, X } from 'lucide-react'
import type { Language, Quote } from '../core/contracts'
import { PageControls } from '../ui/page-controls'
import { searchText } from '../ui/search'
import { messages as m } from './labels'

export type Update = (index: number, quote: Quote | null) => void
function contains(q: Quote, needle: string) {
  return searchText(q.text + ' ' + q.author).includes(needle)
}

const QuoteRow = memo(function QuoteRow({
  q,
  i,
  l,
  needle,
  update,
}: {
  q: Quote
  i: number
  l: Language
  needle: string
  update: Update
}) {
  return (
    <div className="af-row" data-quote-index={i}>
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
      {needle && !contains(q, needle) && (
        <small role="status">
          {l === 'vi' ? 'Câu vừa sửa không còn khớp từ khóa.' : 'This edit no longer matches your search.'}
        </small>
      )}
    </div>
  )
})

const size = 20
export type QuoteRowsHandle = { reveal: (index: number) => void }

export function QuoteRows({
  quotes,
  update,
  l,
  ref,
}: {
  quotes: (Quote & { key: number })[]
  update: Update
  l: Language
  ref: Ref<QuoteRowsHandle>
}) {
  const list = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [offset, setOffset] = useState(0)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<Set<number>>()
  // Keep an edited match in place while typing, even when its text stops matching.
  function find(value: string) {
    const needle = searchText(value.trim())
    setQuery(value)
    setMatches(needle ? new Set(quotes.filter((q) => contains(q, needle)).map((q) => q.key)) : undefined)
    page(0)
  }
  function page(start: number) {
    setOffset(start)
    if (list.current) list.current.scrollTop = 0
  }
  // Move focus as the rows are committed. Waiting for the next paint can
  // steal a keystroke from a search that started just after a deletion.
  const [target, setTarget] = useState<{ index: number } | { slot: number }>()
  useLayoutEffect(() => {
    if (!target || !list.current) return
    if ('index' in target) {
      list.current
        .querySelector<HTMLTextAreaElement>('[data-quote-index="' + target.index + '"] textarea')
        ?.focus()
      return
    }
    const rows = list.current.querySelectorAll('textarea')
    const next =
      rows[Math.min(target.slot, rows.length - 1)] ??
      search.current ??
      list.current.parentElement?.querySelector<HTMLButtonElement>('.af-add button')
    next?.focus()
  }, [target])
  function reveal(index: number) {
    setMatches(undefined)
    setQuery('')
    page(index - (index % size))
    setTarget({ index })
  }
  useImperativeHandle(ref, () => ({ reveal }))
  const change = useCallback<Update>(
    (index, q) => {
      if (!q && list.current) {
        const slot = [...list.current.children].findIndex(
          (item) => item.getAttribute('data-quote-index') === String(index),
        )
        setTarget({ slot })
      }
      update(index, q)
    },
    [update],
  )
  const indexes = matches ? quotes.flatMap((q, i) => (matches.has(q.key) ? [i] : [])) : undefined
  const count = indexes?.length ?? quotes.length
  const start = Math.min(offset, Math.floor(Math.max(0, count - 1) / size) * size)
  const end = Math.min(start + size, count)
  const visible = Array.from({ length: end - start }, (_, i) => indexes?.[start + i] ?? start + i)
  const missing = quotes.findIndex((q) => !q.text.trim())
  const needle = searchText(query.trim())
  const searchLabel = l === 'vi' ? 'Tìm câu hoặc tác giả' : 'Find a quote or author'
  return (
    <>
      {(quotes.length > size || !!query) && (
        <div className="af-quote-tools">
          <label>
            <Search aria-hidden />
            <input
              ref={search}
              type="search"
              aria-label={searchLabel}
              placeholder={searchLabel}
              value={query}
              onChange={(event) => find(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  event.stopPropagation()
                  find('')
                } else if (event.key === 'Enter') list.current?.querySelector('textarea')?.focus()
              }}
            />
          </label>
          <PageControls language={l} start={start} total={count} size={size} turn={page} />
        </div>
      )}
      <div className="af-items" ref={list}>
        {visible.map((i) => (
          <QuoteRow key={quotes[i].key} q={quotes[i]} i={i} l={l} update={change} needle={needle} />
        ))}
      </div>
      {missing >= 0 && (quotes.length > size || !visible.includes(missing)) && (
        <button type="button" className="af-restore" onClick={() => reveal(missing)}>
          {l === 'vi' ? 'Điền câu còn trống số ' + (missing + 1) : 'Complete empty quote ' + (missing + 1)}
        </button>
      )}
    </>
  )
}
