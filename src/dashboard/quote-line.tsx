import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Settings } from 'lucide-react'
import type { DashboardProps, DisplayQuote, Language, QuoteChoice } from '../core/contracts'
import { messages as m } from '../feeds/labels'

type Props = {
  inactive: boolean
  language: Language
  quote: DisplayQuote
  change: DashboardProps['changeQuote']
  settings: () => void
}

export function QuoteLine({ inactive, language: l, quote, change, settings }: Props) {
  const id = useId()
  const toolbar = useRef<HTMLDivElement>(null)
  const [pending, setPending] = useState<QuoteChoice | null>(null)
  const [error, setError] = useState(false)
  const line = useRef<HTMLSpanElement>(null)
  const [clipped, setClipped] = useState(false)
  useLayoutEffect(() => {
    const el = line.current!
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1)
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    return () => observer.disconnect()
  }, [quote.text])
  useLayoutEffect(() => {
    if (inactive && toolbar.current?.matches(':popover-open')) toolbar.current.hidePopover()
  }, [inactive])
  async function choose(command: QuoteChoice) {
    if (pending) return
    setPending(command)
    setError(false)
    try {
      await change(command)
    } catch {
      setError(true)
    } finally {
      setPending(null)
    }
  }
  return (
    <div className="ad-quote" inert={inactive} aria-hidden={inactive || undefined}>
      <blockquote>
        <button
          aria-label={m.optionsQuote[l]}
          popoverTarget={id}
          aria-haspopup="dialog"
          aria-describedby={id + '-quote' + (quote.author ? ' ' + id + '-author' : '')}
        >
          <span dir="auto" id={id + '-quote'} aria-live="polite" ref={line}>
            “{quote.text}”
          </span>
          {quote.author && (
            <cite dir="auto" title={quote.author} id={id + '-author'}>
              {quote.author}
            </cite>
          )}
        </button>
      </blockquote>
      <div
        id={id}
        popover="auto"
        className="ad-quote-toolbar"
        role="dialog"
        aria-label={m.optionsQuote[l]}
        ref={toolbar}
      >
        {clipped && (
          <p className="ad-full-quote" tabIndex={0} dir="auto">
            “{quote.text}”{quote.author && <span dir="auto"> — {quote.author}</span>}
          </p>
        )}
        <button
          disabled={!quote.hasNext}
          title={m.next[l]}
          aria-label={m.next[l]}
          aria-busy={pending === 'next'}
          onClick={() => choose('next')}
        >
          <span>{m.next[l]}</span> <ArrowRight />
        </button>
        <label>
          <input
            type="checkbox"
            checked={pending === 'hide' ? false : pending === 'show' ? true : quote.enabled}
            aria-busy={!!pending}
            onChange={() => choose(quote.enabled ? 'hide' : 'show')}
          />
          {m.future[l]}
        </label>
        <button
          title={m.settings[l]}
          aria-label={m.settings[l]}
          onClick={() => {
            toolbar.current?.hidePopover()
            settings()
          }}
        >
          <Settings />
          <span>{m.settings[l]}</span>
        </button>
        {error && <p role="alert">{m.error[l]}</p>}
      </div>
    </div>
  )
}
