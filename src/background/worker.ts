import { InsightsWorker } from './insights'
import { unusedFilterOrigins } from '../insights/access'
import type { InsightMessage } from '../insights/protocol'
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

async function transaction(
  event: Event,
  history: QuoteHistory,
  syncScripts: ReturnType<typeof scriptSync>,
  insights?: InsightsWorker,
) {
  const local = chrome.storage.local
  // Chrome 120 exposes this on session storage only. The browsing ledger
  // always stays in extension-origin IndexedDB, outside chrome.storage.
  await local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' })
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
  if (insights) await insights.changed(state, wake, now).catch(() => insights.fail())
  await syncScripts(state, refresh, wake !== null && wake !== 'alarm', wake === 'install')
  if (denied) throw new CommandError(denied)
  if (inactive) return null
  if (action?.type === 'site' && action.patch.enabled === false) {
    const site = sites.find((entry) => entry.id === action.siteId)!
    const origins = unusedFilterOrigins(originsFor(site), insights?.settings)
    if (origins.length) await chrome.permissions.remove({ origins })
  }
  if (start) await navigate(state, tabId)
  if (request.openQuotes) await chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#quotes') })
  if (siteId) {
    const view = snapshot(state, siteId, selection?.quote ?? null, now)
    if (
      insights &&
      'message' in event &&
      event.sender.url &&
      (siteId === 'facebook' || siteId === 'youtube')
    ) {
      const site = siteId + '.com'
      if (
        insights.settings.rules.some(
          (r) => r.site === site && (r.feed !== 'inherit' || r.guard !== 'inherit'),
        )
      ) {
        view.contextRules = true
        const page = 'page' in event.message ? event.message.page : undefined
        const href = event.sender.tab?.url ?? event.sender.url
        if (page && new URL(href).origin === new URL(event.sender.url).origin)
          view.protection = insights.protection(new URL(href), page)
      }
    }
    return view
  }
  if (request.popup) return popupView(state, now)
  if (selection)
    return { ...state, uiVersion, displayedQuote: selection.quote, hiddenQuotes: selection.hiddenQuotes }
  return state
}

export function installWorker() {
  const syncScripts = scriptSync()
  const history: QuoteHistory = new Map()
  let queue = Promise.resolve()
  const insights = typeof indexedDB !== 'undefined' ? new InsightsWorker() : undefined
  function serial<T>(job: () => Promise<T>) {
    const result = queue.then(job)
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  function enqueue(event: Event) {
    return serial(() => transaction(event, history, syncScripts, insights))
  }
  function wake(reason: 'boot' | 'alarm' | 'permissions' | 'install') {
    void enqueue({ wake: reason }).catch(() =>
      console.error('Attention could not synchronize local settings'),
    )
  }

  async function receive(
    message: UiMessage | SiteMessage | InsightMessage,
    sender: chrome.runtime.MessageSender,
  ) {
    if (
      message.kind === 'insights' ||
      message.kind === 'insights-pulse' ||
      message.kind === 'insights-action'
    ) {
      if (!insights) throw Error()
      const at = Date.now()
      try {
        return { ok: true, data: await serial(() => insights.handle(message, sender, at)) }
      } catch (error) {
        const reason = error instanceof Error ? error.message : ''
        return {
          ok: false,
          error:
            message.kind === 'insights' &&
            ['Conflict', 'Permission denied', 'Duplicate rule or budget'].includes(reason)
              ? reason
              : 'Unavailable',
        }
      }
    }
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
        // A concurrent request or an earlier part of the transaction may
        // already have committed the filter before a later operation failed.
        await serial(async () => {
          const { attention } = await chrome.storage.local.get('attention')
          if (restoreState(attention, Date.now()).sites[siteId].enabled) return
          const release = unusedFilterOrigins(origins, insights?.settings)
          if (release.length) await chrome.permissions.remove({ origins: release })
        })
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
  insights?.listen(serial)
  wake('boot')
}
