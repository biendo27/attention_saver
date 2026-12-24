import type { AppState, SiteInfo } from '../core/contracts'
import { originsFor, type SiteSignal } from '../core/protocol'
import { sites } from '../feeds/catalog'

// A pre-disclosure registration contains attention.js alone. Never let that
// registration start the video guard while the worker is still migrating.
const files = ['site-opt-in.js', 'attention.js']

export function granted(site: SiteInfo) {
  return chrome.permissions.contains({ origins: originsFor(site) })
}

async function inject(site: SiteInfo) {
  const tabs = await chrome.tabs.query({ url: originsFor(site) })
  for (const { id, discarded } of tabs) {
    if (id === undefined || discarded) continue
    // The tab may close or change origin between query and execution.
    void chrome.scripting.executeScript({ target: { tabId: id }, files }).catch(() => {})
  }
}

async function reconcile(state: AppState, reinstall: boolean) {
  const active = new Map(
    sites.filter((site) => state.sites[site.id].enabled).map((site) => ['attention-' + site.id, site]),
  )
  const registered = await chrome.scripting.getRegisteredContentScripts()
  const remove = registered.filter((script) => script.id.startsWith('attention-') && !active.has(script.id))
  if (remove.length)
    await chrome.scripting.unregisterContentScripts({ ids: remove.map((script) => script.id) })
  for (const [id, site] of active) {
    const existing = registered.find((script) => script.id === id)
    const matches = originsFor(site)
    const script: chrome.scripting.RegisteredContentScript = {
      id,
      matches,
      js: files,
      runAt: 'document_start',
      persistAcrossSessions: true,
    }
    if (!existing) await chrome.scripting.registerContentScripts([script])
    else if (
      existing.matches?.length !== matches.length ||
      matches.some((m) => !existing.matches?.includes(m)) ||
      existing.js?.join() !== files.join() ||
      existing.runAt !== script.runAt ||
      !existing.persistAcrossSessions
    ) {
      await chrome.scripting.updateContentScripts([script])
    }
    if (!existing || reinstall) await inject(site)
  }

  return remove.length > 0
}

export function scriptSync() {
  let dirty = true
  let pendingRefresh = false
  function invalidate() {
    dirty = true
    pendingRefresh = true
  }
  async function sync(state: AppState, refresh: boolean, check: boolean, reinstall: boolean) {
    if (dirty || check) {
      dirty = true
      const removed = await reconcile(state, reinstall)
      refresh ||= removed
      dirty = false
    }
    if (refresh || pendingRefresh) await notify()
    pendingRefresh = false
  }
  return Object.assign(sync, { invalidate })
}
async function notify() {
  // After revocation the URL may no longer be queryable. Broadcast only a
  // signal to tab ids, without data. Receivers reauthorize and detach on null.
  const signal: SiteSignal = { kind: 'attention-refresh' }
  for (const { id } of await chrome.tabs.query({})) {
    if (id === undefined) continue
    // A receiver may immediately request a new snapshot on our serial queue.
    void chrome.tabs.sendMessage(id, signal, { frameId: 0 }).catch(() => {})
  }
}
