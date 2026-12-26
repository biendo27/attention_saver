import { useEffect, useMemo, useState } from 'react'
import type { DashboardProps, Dispatch } from '../core/contracts'
import { reloadMessage, send, sendPopup, type UiMessage, type UiView, type PopupView } from '../core/protocol'
import { watchDay } from './day-boundary'
import { useTheme } from './theme'

type View = UiView | PopupView

function useView<T extends View>(request: (message: UiMessage) => Promise<T>, popup: boolean) {
  const [state, setState] = useState<T | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [reload, setReload] = useState(false)
  const client = useMemo(() => {
    let current: T | undefined
    let reading: Promise<T> | undefined
    let writes = 0
    let observedRevision = -1
    let invalidated = false
    let scheduled: number | undefined
    let active = true
    const visible = () => popup || (active && !document.hidden)
    const dirty = () => invalidated || observedRevision > (current?.revision ?? -1)
    function activate(value: boolean) {
      // A request sent by an inactive tab cannot record the last visible quote.
      if (value && !active && (reading || writes)) invalidated = true
      active = value
      // Send immediately. A new tab can open before the focus debounce fires,
      // and Chrome can deliver onActivated before visibilitychange.
      if (active && !reading && !writes) void read()
    }
    function accept(next: T) {
      setUnavailable(false)
      if (current && current.revision > next.revision) return
      if (current && current.revision === next.revision) {
        if (
          'theme' in current &&
          'theme' in next &&
          current.theme === next.theme &&
          current.nextTheme === next.nextTheme
        )
          return
        if (
          'prefs' in current &&
          'prefs' in next &&
          current.hiddenQuotes === next.hiddenQuotes &&
          current.displayedQuote?.text === next.displayedQuote?.text &&
          current.displayedQuote?.author === next.displayedQuote?.author &&
          current.displayedQuote?.enabled === next.displayedQuote?.enabled &&
          current.displayedQuote?.hasNext === next.displayedQuote?.hasNext
        )
          return
      }
      current = next
      setState(next)
    }
    function handleFailure(error: unknown) {
      if (error instanceof Error && error.message === reloadMessage) setReload(true)
    }
    function refresh(): Promise<T> {
      window.clearTimeout(scheduled)
      if (reading) return reading
      reading = (async () => {
        try {
          do {
            observedRevision = -1
            invalidated = false
            const next = await request({ kind: 'read' })
            accept(next)
            // Quote visibility and the local day can change independently of revision.
          } while (visible() && dirty())
          return current!
        } catch (error) {
          handleFailure(error)
          setUnavailable(true)
          throw error
        } finally {
          reading = undefined
        }
      })()
      return reading
    }
    const read = () =>
      refresh().then(
        () => true,
        () => false,
      )
    function schedule() {
      if (!visible() || reading || writes) return
      window.clearTimeout(scheduled)
      scheduled = window.setTimeout(() => {
        if (visible()) void read()
      }, 12)
    }
    const observe = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local' && area !== 'session') return
      const value = changes.attention?.newValue as { revision?: number } | undefined
      if (typeof value?.revision === 'number') observedRevision = Math.max(observedRevision, value.revision)
      if (changes.attentionPrivateProfile || (changes.quoteVisibility && !popup)) invalidated = true
      if (dirty()) schedule()
    }
    async function write(message: UiMessage) {
      writes++
      try {
        accept(await request(message))
      } catch (error) {
        handleFailure(error)
        throw error
      } finally {
        writes--
        if (dirty()) schedule()
      }
    }
    const dispatch: Dispatch = (action) => write({ kind: 'change', action })
    const toggleSite = (siteId: string, enabled: boolean) =>
      dispatch({ type: 'site', siteId, patch: { enabled } })
    const changeQuote: DashboardProps['changeQuote'] = (command) =>
      write({
        kind: 'tab-quote',
        command,
        expected: current && 'prefs' in current ? current.displayedQuote?.text : undefined,
      })
    function watch() {
      const day = watchDay(async () => {
        if (!visible()) return false
        invalidated = true
        return read()
      })
      chrome.storage.onChanged.addListener(observe)
      window.addEventListener('focus', schedule)
      window.addEventListener('pageshow', schedule)
      document.addEventListener('visibilitychange', schedule)
      void read()
      return () => {
        day()
        window.clearTimeout(scheduled)
        chrome.storage.onChanged.removeListener(observe)
        window.removeEventListener('focus', schedule)
        window.removeEventListener('pageshow', schedule)
        document.removeEventListener('visibilitychange', schedule)
      }
    }
    return { watch, read, refresh, dispatch, toggleSite, changeQuote, activate }
  }, [request, popup])
  useEffect(client.watch, [client])
  return { ...client, state, unavailable, reload }
}

export function useAttention() {
  const client = useView<UiView>(send, false)
  useTheme(client.state?.prefs)
  return client
}

export function usePopup() {
  const client = useView(sendPopup, true)
  const next = client.state?.nextTheme
  const { read } = client
  useTheme({ theme: client.state?.theme ?? 'system', city: null })
  useEffect(() => {
    if (!next) return
    const id = window.setTimeout(read, Math.max(1, next - Date.now()))
    return () => window.clearTimeout(id)
  }, [next, read])
  return client
}
