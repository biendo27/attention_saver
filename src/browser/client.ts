import { useCallback, useEffect, useState } from 'react'
import type { AppState, Dispatch } from '../core/contracts'
import { send } from '../core/protocol'
import { watchDay } from './day-boundary'

export function useAttention() {
  const [state, setState] = useState<AppState | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const accept = useCallback((next: AppState) => {
    setUnavailable(false)
    setState((previous) => (!previous || previous.revision < next.revision ? next : previous))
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
      if (area === 'local' && changes.attention?.newValue) read()
    }
    chrome.storage.onChanged.addListener(observe)
    document.addEventListener('visibilitychange', read)
    window.addEventListener('focus', read)
    const unwatch = watchDay(read)
    read()
    return () => {
      unwatch()
      chrome.storage.onChanged.removeListener(observe)
      document.removeEventListener('visibilitychange', read)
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
  return { state, unavailable, dispatch, toggleSite, read }
}
