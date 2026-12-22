import type { Action, AppState } from '../core/contracts'
import type { UiMessage, SiteMessage, SiteSnapshot } from '../core/protocol'
import { sites } from '../feeds/catalog'
import { dailyQuote } from '../feeds/quotes'

export type Request = {
  siteId?: string
  tabId?: number
  action?: Action
}

// Only Chrome's sender metadata identifies a site. Never accept caller-provided
// site ids, destinations, or arbitrary actions from a content script.
export function authorize(
  message: UiMessage | SiteMessage,
  sender: chrome.runtime.MessageSender,
  now: number,
): Request {
  if (!sender.url || sender.id !== chrome.runtime.id || (sender.frameId ?? 0) !== 0) throw Error()
  const url = new URL(sender.url)
  const page = url.href.split(/[?#]/)[0]
  const popup = page === chrome.runtime.getURL('popup.html')
  if (popup || page === chrome.runtime.getURL('newtab.html')) {
    if (message.kind === 'read') return {}
    if (message.kind !== 'change' || (!popup && message.action.type === 'language')) throw Error()
    return { action: message.action }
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
  if (message.kind === 'site-view') return { siteId, tabId }
  if (message.kind === 'work') {
    const { requestId, goalId } = message
    return { siteId, tabId, action: { type: 'start', requestId, goalId } }
  }
  if (message.kind === 'snooze' && message.minutes === 5) {
    return { siteId, tabId, action: { type: 'site', siteId, patch: { snoozedUntil: now + 300_000 } } }
  }
  throw Error()
}

export function snapshot(state: AppState, siteId: string, now: number): SiteSnapshot {
  const { goal, language, revision } = state
  const quote = dailyQuote(language, state.quotes, now, siteId)
  return {
    revision,
    language,
    siteId,
    preferences: state.sites[siteId],
    goal: goal && { text: goal.text, done: goal.done },
    goalId: goal?.id ?? null,
    quote: quote && { text: quote.text, author: quote.author },
  }
}
