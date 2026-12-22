import { useCallback, useEffect, useState } from 'react'
import type { DashboardProps, Dispatch } from '../core/contracts'
import { send, type UiView } from '../core/protocol'
import { watchDay } from './day-boundary'
import { useTheme } from './theme'

export function useAttention() {
  const [state, setState] = useState<UiView | null>(null)
  useTheme(state?.prefs)
  const [unavailable, setUnavailable] = useState(false)
  const accept = useCallback((next: UiView) => {
    setUnavailable(false)
    setState((previous) => {
      if (!previous || previous.revision < next.revision) return next
      if (
        previous.revision === next.revision &&
        (previous.hiddenQuotes !== next.hiddenQuotes ||
          previous.displayedQuote?.text !== next.displayedQuote?.text ||
          previous.displayedQuote?.enabled !== next.displayedQuote?.enabled ||
          previous.displayedQuote?.hasNext !== next.displayedQuote?.hasNext)
      )
        return next
      return previous
    })
  }, [])
  const read = useCallback(async () => {
    try {
      accept(await send({ kind: 'read' }))
      return true
    } catch {
      setUnavailable(true)
      return false
    }
  }, [accept])
  useEffect(() => {
    const observe = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && (changes.attention?.newValue || changes.quoteVisibility)) read()
    }
    chrome.storage.onChanged.addListener(observe)
    window.addEventListener('focus', read)
    const unwatch = watchDay(read)
    read()
    return () => {
      unwatch()
      chrome.storage.onChanged.removeListener(observe)
      window.removeEventListener('focus', read)
    }
  }, [read])
  const dispatch = useCallback<Dispatch>(
    async (action) => {
      accept(await send({ kind: 'change', action }))
    },
    [accept],
  )
  const toggleSite = useCallback(
    (siteId: string, enabled: boolean) => dispatch({ type: 'site', siteId, patch: { enabled } }),
    [dispatch],
  )
  const changeQuote: DashboardProps['changeQuote'] = async (command) => {
    accept(await send({ kind: 'tab-quote', command, expected: state?.displayedQuote?.text }))
  }
  return { state, unavailable, dispatch, toggleSite, read, changeQuote }
}
