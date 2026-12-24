import { useEffect, useRef, useState } from 'react'
import { isTransient } from '../core/protocol'
import type { AppState, Dispatch } from '../core/contracts'
import type { Translate } from './labels'

// The draft lives above the dialog so a rejected write survives closing Tools.
export function useNotes(
  notes: string,
  dispatch: Dispatch,
  t: Translate,
  refresh: () => Promise<Pick<AppState, 'notes'>>,
) {
  const [draft, setDraft] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [review, setReview] = useState<string | null>(null)
  const [copy, setCopy] = useState<'copied' | 'copyFailed' | null>(null)
  const pending = useRef<{ previous: string; text: string } | null>(null)
  const writing = useRef<{ text: string } | null>(null)
  const conflicted = useRef(false)
  const delay = useRef<number | undefined>(undefined)
  const send = useRef(dispatch)
  const read = useRef(refresh)
  useEffect(() => {
    send.current = dispatch
    read.current = refresh
  }, [dispatch, refresh])
  const flush = useRef(async (exiting = false) => {
    window.clearTimeout(delay.current)
    const value = pending.current
    if (!value || conflicted.current) return
    // pagehide cannot await an in-flight save. Queue the final revision
    // immediately and let the background serialize the two commands.
    const active = writing.current
    if (active && (!exiting || active.text === value.text)) return
    const request = { text: value.text }
    writing.current = request
    const previous = active?.text ?? value.previous
    let saved: string | null = null
    try {
      for (let attempt = 0; ; attempt++) {
        try {
          await send.current({ type: 'notes', text: value.text, previous })
          break
        } catch (error) {
          if (writing.current !== request) return
          saved = null
          saved = (await read.current()).notes
          if (writing.current !== request) return
          if (saved === value.text) break
          if (!isTransient(error) || saved !== previous || attempt >= 2) throw error
        }
      }
      if (writing.current !== request) return
      writing.current = null
      if (pending.current?.text === value.text) {
        pending.current = null
        setDraft(null)
      } else if (pending.current) {
        pending.current.previous = value.text
        void flush.current()
      }
    } catch {
      if (writing.current !== request) return
      writing.current = null
      window.clearTimeout(delay.current)
      conflicted.current = true
      setReview(saved)
      setFailed(true)
    }
  })
  useEffect(() => {
    const save = () => void flush.current(true)
    const hide = () => {
      if (document.hidden) save()
    }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', hide)
      save()
    }
  }, [])
  return {
    failed,
    flush: () => void flush.current(),
    content: (
      <>
        <textarea
          data-initial
          autoFocus
          maxLength={50000}
          rows={12}
          aria-label={t('notes')}
          value={draft ?? notes}
          onChange={(e) => {
            const text = e.target.value
            pending.current = { previous: pending.current?.previous ?? notes, text }
            setCopy(null)
            setDraft(text)
            window.clearTimeout(delay.current)
            if (!failed) delay.current = window.setTimeout(() => void flush.current(), 300)
          }}
        />
        {failed && (
          <>
            <p role="alert">{t(review === null ? 'checkFailed' : 'conflict')}</p>
            {review !== null && <textarea aria-label={t('savedVersion')} rows={4} readOnly value={review} />}
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(pending.current?.text ?? '')
                  setCopy('copied')
                } catch {
                  setCopy('copyFailed')
                }
              }}
            >
              {t('copyDraft')}
            </button>
            {copy && <span role="status">{t(copy)}</span>}
            <button
              onClick={async () => {
                const before = pending.current
                try {
                  const result = await read.current()
                  if (before !== pending.current || !conflicted.current) return
                  if (review === null || result.notes !== review) {
                    setReview(result.notes)
                    return
                  }
                  pending.current = null
                  conflicted.current = false
                  setFailed(false)
                  setDraft(null)
                  setCopy(null)
                } catch {
                  if (before === pending.current && conflicted.current) setReview(null)
                }
              }}
            >
              {t(review === null ? 'checkSaved' : 'load')}
            </button>
            {review !== null && (
              <button
                className="ad-solid"
                onClick={() => {
                  if (!pending.current) return
                  pending.current.previous = review
                  conflicted.current = false
                  setFailed(false)
                  setCopy(null)
                  void flush.current()
                }}
              >
                {t('keep')}
              </button>
            )}
          </>
        )}
      </>
    ),
  }
}
