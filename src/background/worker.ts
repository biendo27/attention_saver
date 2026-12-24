import type { AppState } from '../core/contracts'
import {
  forecastOrigin,
  uiVersion,
  reloadMessage,
  originsFor,
  type SiteMessage,
  type SiteSignal,
  type UiMessage,
} from '../core/protocol'
import { advance, applyAction, nextWake, restoreState } from '../core/state'
import { themeAt } from '../core/theme'
import { url as validateUrl } from '../core/state-validation'
import { sites } from '../feeds/catalog'
import { authorize, popupView, snapshot, type Request } from './messages'
import { granted, scriptSync } from './scripts'
import { pageQuote, pruneVisibility, type QuoteHistory } from './page-quotes'

const alarmName = 'attention'

async function navigate(state: AppState, tabId?: number) {
  const goal = state.goal && !state.goal.done ? state.goal : null
  if (goal?.url) validateUrl(goal.url)
  if (tabId !== undefined) {
    const url = goal?.url || chrome.runtime.getURL(goal ? 'newtab.html' : 'newtab.html#goal')
    await chrome.tabs.update(tabId, { url })
  } else if (goal?.url) {
    await chrome.tabs.create({ url: goal.url })
  }
}

type Event =
  | { message: UiMessage | SiteMessage; sender: chrome.runtime.MessageSender }
  | { wake: 'boot' | 'alarm' | 'permissions' | 'install' }

class CommandError extends Error {}

function failure(action: NonNullable<Request['action']>, error: unknown) {
  if (error instanceof Error && ['Stale action', 'Notes changed elsewhere'].includes(error.message))
    return 'Conflict'
  if (
    String(action.type) === 'quotes' ||
    (['task-save', 'link-save', 'task-remove', 'link-remove'].includes(action.type) &&
      !('previous' in action))
  )
    return reloadMessage
  return 'Invalid input'
}

async function transaction(event: Event, history: QuoteHistory, syncScripts: ReturnType<typeof scriptSync>) {
  const local = chrome.storage.local
  await local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
  const { attention, quoteVisibility } = await local.get(['attention', 'quoteVisibility'])
  const now = Date.now()
  const before = restoreState(attention, now)
  let state = advance(before, now)
  const request: Request = 'message' in event ? authorize(event.message, event.sender) : {}
  const { siteId, tabId, action } = request
  const requested = action?.type === 'site' && action.patch.enabled ? action.siteId : undefined
  const checks = sites.filter((site) => state.sites[site.id].enabled || site.id === requested)
  const grants = await Promise.all(checks.map(granted))
  let denied = ''
  for (const [i, site] of checks.entries()) {
    if (grants[i]) continue
    if (site.id === requested) denied = 'Permission denied'
    if (state.sites[site.id].enabled) {
      state = applyAction(state, { type: 'site', siteId: site.id, patch: { enabled: false } }, now)
    }
  }

  const inactive = siteId && !state.sites[siteId].enabled
  const start = action?.type === 'start' && action.requestId !== state.lastStartId
  if (action && !inactive && !denied) {
    try {
      state = applyAction(state, action, now)
    } catch (error) {
      // A stale edit must not roll back a day transition or revoked access.
      denied = failure(action, error)
    }
  }

  // A lookup grant is independent of the forecast grant. Keep the saved city
  // usable for the offline solar theme when Chrome revokes weather access.
  if (
    state.prefs.showWeather &&
    state.prefs.city &&
    !(await chrome.permissions.contains({ origins: [forecastOrigin] }))
  ) {
    state = applyAction(state, { type: 'preferences', patch: { showWeather: false } }, now)
  }

  // Commit before opening a destination. A retry after worker suspension
  // observes lastStartId and cannot issue the same navigation twice.
  const stored = attention as Partial<AppState> | undefined
  const pruned = before.quotes !== state.quotes ? pruneVisibility(state, quoteVisibility) : undefined
  if (stored?.schemaVersion !== state.schemaVersion || stored.revision !== state.revision) {
    await local.set({ attention: state, ...(pruned && { quoteVisibility: pruned }) })
    // An alarm or quote lookup can fail after the site change has committed.
    if (before.sites !== state.sites) syncScripts.invalidate()
  }
  const when = Math.min(nextWake(state, now), themeAt(state.prefs, now).next ?? Infinity)
  const scheduled = (await chrome.alarms.get(alarmName))?.scheduledTime
  if (scheduled !== when) {
    await chrome.alarms.create(alarmName, { when })
  }
  const wake = 'wake' in event ? event.wake : null
  const selection =
    !inactive && !denied && 'message' in event && (request.dashboard || request.card)
      ? await pageQuote(state, pruned ?? quoteVisibility, event.sender, request, history, now)
      : null
  const refresh =
    selection?.changed ||
    before.goal !== state.goal ||
    before.timer !== state.timer ||
    before.day !== state.day ||
    before.language !== state.language ||
    before.prefs.theme !== state.prefs.theme ||
    before.prefs.city !== state.prefs.city ||
    (state.prefs.theme === 'sun' &&
      (wake === 'alarm' || wake === 'boot' || (scheduled !== undefined && scheduled <= now))) ||
    before.quotes !== state.quotes ||
    before.sites !== state.sites
  await syncScripts(state, refresh, wake !== null && wake !== 'alarm', wake === 'install')
  if (denied) throw new CommandError(denied)
  if (inactive) return null
  if (action?.type === 'site' && action.patch.enabled === false) {
    const site = sites.find((entry) => entry.id === action.siteId)!
    await chrome.permissions.remove({ origins: originsFor(site) })
  }
  if (start) await navigate(state, tabId)
  if (request.openQuotes) await chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#quotes') })
  if (siteId) return snapshot(state, siteId, selection?.quote ?? null, now)
  if (request.popup) return popupView(state, now)
  if (selection)
    return { ...state, uiVersion, displayedQuote: selection.quote, hiddenQuotes: selection.hiddenQuotes }
  return state
}

export function installWorker() {
  const syncScripts = scriptSync()
  const history: QuoteHistory = new Map()
  let queue = Promise.resolve()
  function enqueue(event: Event) {
    const result = queue.then(() => transaction(event, history, syncScripts))
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  function wake(reason: 'boot' | 'alarm' | 'permissions' | 'install') {
    void enqueue({ wake: reason }).catch(() =>
      console.error('Attention could not synchronize local settings'),
    )
  }

  async function receive(message: UiMessage | SiteMessage, sender: chrome.runtime.MessageSender) {
    // The native popup closes when Chrome shows a permission prompt. Start the
    // prompt here while the click is active and keep its continuation in the worker.
    if (
      message.kind === 'change' &&
      message.action.type === 'site' &&
      message.action.patch.enabled === true
    ) {
      authorize(message, sender)
      const { siteId } = message.action
      const site = sites.find((entry) => entry.id === siteId)
      if (!site) throw Error()
      const origins = originsFor(site)
      if (!(await chrome.permissions.request({ origins }))) return { ok: false, error: 'Permission denied' }
      try {
        return { ok: true, data: await enqueue({ message, sender }) }
      } catch (error) {
        await chrome.permissions.remove({ origins })
        throw error
      }
    }
    return { ok: true, data: await enqueue({ message, sender }) }
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    void receive(message, sender).then(reply, (error) => {
      // Only authorized extension pages may distinguish a stale write from invalid input.
      let reason = 'Unavailable'
      if (error instanceof CommandError || (error instanceof Error && error.message === 'Quote changed')) {
        try {
          const request = authorize(message, sender)
          if (request.dashboard || request.popup)
            reason = error instanceof CommandError ? error.message : 'Conflict'
        } catch {
          /* Untrusted callers receive no details. */
        }
      }
      reply({ ok: false, error: reason })
    })
    return true
  })
  chrome.runtime.onInstalled.addListener(() => wake('install'))
  chrome.tabs.onActivated.addListener(({ tabId }) => {
    // Activation can follow a renderer focus event, or occur without one
    // when a popup closes. No URL or other tab metadata is needed.
    const signal: SiteSignal = { kind: 'attention-activated' }
    void chrome.tabs.sendMessage(tabId, signal, { frameId: 0 }).catch(() => {})
  })
  chrome.runtime.onStartup.addListener(() => wake('boot'))
  chrome.permissions.onAdded.addListener(() => wake('permissions'))
  chrome.permissions.onRemoved.addListener(() => wake('permissions'))
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === alarmName) wake('alarm')
  })
  wake('boot')
}
