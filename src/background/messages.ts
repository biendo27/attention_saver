import type { Action, AppState, DisplayQuote, QuoteChoice } from '../core/contracts'
import {
  uiVersion,
  type PopupView,
  type UiMessage,
  type SiteMessage,
  type SiteSnapshot,
} from '../core/protocol'
import { themeAt } from '../core/theme'
import { sites } from '../feeds/catalog'

export type Request = {
  siteId?: string
  tabId?: number
  action?: Action
  popup?: boolean
  dashboard?: boolean
  command?: QuoteChoice | 'restore'
  expected?: string
  card?: boolean
  visit?: number
  openQuotes?: boolean
}

// Only Chrome's sender metadata identifies a site. Never accept caller-provided
// site ids, destinations, or arbitrary actions from a content script.
export function authorize(message: UiMessage | SiteMessage, sender: chrome.runtime.MessageSender): Request {
  if (!sender.url || sender.id !== chrome.runtime.id || (sender.frameId ?? 0) !== 0) throw Error()
  const url = new URL(sender.url)
  const page = url.href.split(/[?#]/)[0]
  const popup = page === chrome.runtime.getURL('popup.html')
  if (popup || page === chrome.runtime.getURL('newtab.html')) {
    if (message.kind === 'read') return { popup, dashboard: !popup }
    if (
      !popup &&
      message.kind === 'tab-quote' &&
      ['next', 'hide', 'show', 'restore'].includes(message.command)
    )
      return { dashboard: true, command: message.command, expected: message.expected }
    if (message.kind !== 'change' || (!popup && message.action.type === 'language')) throw Error()
    return { action: message.action, popup, dashboard: !popup }
  }

  const tabId = sender.tab?.id
  if (
    sender.frameId !== 0 ||
    tabId === undefined ||
    tabId < 0 ||
    url.protocol !== 'https:' ||
    (sender.origin && sender.origin !== url.origin)
  )
    throw Error()
  const siteId = sites.find((site) => site.hosts.includes(url.host))?.id
  if (!siteId) throw Error()
  if (message.kind === 'site-view') {
    const visit = message.visit
    return {
      siteId,
      tabId,
      // Some renderers keep visibilityState visible in a background tab.
      card: message.card === true && sender.tab?.active !== false,
      visit: visit && Number.isSafeInteger(visit) && visit > 0 ? visit : undefined,
    }
  }
  if (message.kind === 'site-quote') {
    const { command, expected } = message
    const card = { siteId, tabId, card: true }
    if (command === 'settings') return { ...card, openQuotes: true }
    if (command === 'dark' || command === 'light')
      return { ...card, action: { type: 'site', siteId, patch: { theme: command } } }
    if (command === 'next' || command === 'hide' || command === 'show') return { ...card, command, expected }
    throw Error()
  }
  if (message.kind === 'work') {
    const { requestId, goalId } = message
    return { siteId, tabId, action: { type: 'start', requestId, goalId } }
  }
  throw Error()
}

export function snapshot(
  state: AppState,
  siteId: string,
  quote: DisplayQuote | null,
  now = Date.now(),
): SiteSnapshot {
  const { goal, language, revision } = state
  const preferences = state.sites[siteId]
  return {
    revision,
    language,
    siteId,
    preferences:
      preferences.theme === 'system'
        ? { ...preferences, theme: themeAt(state.prefs, now).theme }
        : preferences,
    goal: goal && { text: goal.text, done: goal.done },
    goalId: goal?.id ?? null,
    quote,
  }
}

export function popupView(state: AppState, now: number): PopupView {
  const { schemaVersion, revision, language } = state
  const { theme, next } = themeAt(state.prefs, now)
  return {
    schemaVersion,
    uiVersion,
    revision,
    language,
    theme,
    nextTheme: next,
    sites: Object.fromEntries(
      Object.entries(state.sites).map(([id, { enabled, snoozedUntil }]) => [id, { enabled, snoozedUntil }]),
    ),
  }
}
