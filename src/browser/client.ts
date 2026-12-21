import { useCallback, useEffect, useState } from 'react'
import type { AppState, Dispatch } from '../core/contracts'
import { originsFor, send } from '../core/protocol'
import { sites } from '../feeds/catalog'

export function useAttention() {
  const [state, setState] = useState<AppState | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const accept = useCallback((next:AppState) => {
    setUnavailable(false)
    setState(previous => !previous || previous.revision < next.revision ? next : previous)
  }, [])
  const read = useCallback(() => {
    void send({kind:'read'}).then(accept).catch(() => setUnavailable(true))
  }, [accept])
  useEffect(() => {
    const observe = (changes:Record<string,chrome.storage.StorageChange>, area:string) => {
      if (area === 'local' && changes.attention?.newValue) read()
    }
    chrome.storage.onChanged.addListener(observe)
    document.addEventListener('visibilitychange', read)
    window.addEventListener('focus', read)
    read()
    return () => {
      chrome.storage.onChanged.removeListener(observe)
      document.removeEventListener('visibilitychange', read)
      window.removeEventListener('focus', read)
    }
  }, [read])
  const dispatch = useCallback<Dispatch>(async (action) => {
    accept(await send({kind:'change', action}))
  }, [accept])
  const toggleSite = useCallback(async (id:string, enabled:boolean) => {
    const site = sites.find(entry => entry.id === id)
    if (!site) throw new Error('Unsupported site')
    const origins = originsFor(site)
    if (enabled && !await chrome.permissions.request({origins})) throw new Error('Permission denied')
    try {
      await dispatch({ type:'site', siteId:id, patch:{enabled} })
    } catch (error) {
      if (enabled) await chrome.permissions.remove({origins})
      throw error
    }
    if (!enabled) await chrome.permissions.remove({origins})
  }, [dispatch])
  return { state, unavailable, dispatch, toggleSite, read }
}
