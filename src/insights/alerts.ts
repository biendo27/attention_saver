import { tabReply } from './tab-message'
import type { AppState, Language } from '../core/contracts'
import { url as validateUrl } from '../core/state-validation'
import { budgetFact, formatTime } from './feedback'
import type { Delivery, Settings } from './types'
import type { Notice } from './protocol'
import type { Cursor } from './tracker'
import type { Ledger } from './store'
import { minute } from './dates'
import { pageWarning, systemWarning } from './budget-copy'

export const budgetAlarm = 'insights-budget'
export const reviewAlarm = 'insights-review'
export const maintenanceAlarm = 'insights-retention'
export async function schedule(name: string, when?: number) {
  const current = await chrome.alarms.get(name)
  if (when && Number.isFinite(when)) {
    if (current?.scheduledTime !== when) await chrome.alarms.create(name, { when })
  } else if (current) await chrome.alarms.clear(name)
}
export function nextReview(settings: Settings, now: number) {
  if (!settings.enabled || (!settings.dailyReview && settings.weeklyDay < 0)) return
  const date = new Date(now)
  date.setHours(settings.reviewHour, 0, 0, 0)
  if (date.getTime() <= now) date.setDate(date.getDate() + 1)
  if (!settings.dailyReview) date.setDate(date.getDate() + ((settings.weeklyDay - date.getDay() + 7) % 7))
  return date.getTime()
}
export async function backToWork(state: AppState) {
  const goal = state.goal && !state.goal.done ? state.goal : null
  if (goal?.url) validateUrl(goal.url)
  await chrome.tabs.create({
    url: goal?.url || chrome.runtime.getURL(goal ? 'newtab.html' : 'newtab.html#goal'),
  })
}
export async function openInsights(path: string) {
  await chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#insights/' + path) })
}
function copy(
  entry: Delivery,
  settings: Settings,
  language: Language,
  cursor: Cursor,
  prior: Delivery[],
  hasGoal: boolean,
  reopened: boolean,
) {
  const vi = language === 'vi'
  const primary = entry.hits[0]
  const limit = primary.threshold === 100
  const previous = prior.filter((d) => d.displayed && d.day === entry.day && d.requested < entry.requested)
  const kind = limit
    ? 'limit'
    : cursor.tail.focusId
      ? 'focus'
      : reopened && entry.channel === 'page'
        ? 'return'
        : previous.length
          ? 'after'
          : hasGoal && entry.channel === 'page'
            ? 'goal'
            : 'warning'
  const earlier = prior.filter(
    (d) => d.channel === entry.channel && d.day === entry.day && d.requested < entry.requested && !d.failed,
  )
  // Keep private time totals out of notifications even when the page uses
  // a personalized warning. Neither channel includes the goal's text.
  const message =
    entry.channel === 'page'
      ? pageWarning(primary, kind, language, settings, earlier.length, !!entry.retried)
      : { headline: systemWarning(kind, language, settings, earlier.length) }
  const budgets = new Set(entry.hits.map((h) => h.budget.id)).size
  const label =
    primary.budget.kind === 'site'
      ? primary.budget.value
      : primary.budget.kind === 'category'
        ? (settings.categories.find((c) => c.id === primary.budget.value)?.name ??
          (vi ? 'Lãng phí' : 'Wasted'))
        : vi
          ? 'Hạn mức hôm nay'
          : 'Daily budget'
  return {
    ...message,
    label,
    fact:
      (entry.retried ? (vi ? 'Lúc chạm mốc · ' : 'At threshold · ') : '') +
      budgetFact(primary, language) +
      (budgets > 1 ? ' · +' + (budgets - 1) : ''),
  }
}
export async function deliver(
  ledger: Ledger,
  entry: Delivery,
  settings: Settings,
  language: Language,
  cursor: Cursor,
  prior: Delivery[],
  hasGoal = false,
  reopened = false,
) {
  const notice = copy(entry, settings, language, cursor, prior, hasGoal, reopened)
  let patch: Partial<Delivery>
  if (entry.channel === 'system') {
    // The OS may show this on a lock screen. Do not include site, reason, task or browsing totals.
    try {
      await chrome.notifications.create(entry.id, {
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icon/128.png'),
        title: 'Attention',
        message: notice.headline,
      })
      patch = { accepted: Date.now() }
    } catch {
      patch = { failed: true }
    }
  } else {
    const signal: Notice = {
      kind: 'insights-notice',
      id: entry.id,
      document: cursor.sample.document,
      navigation: cursor.sample.navigation,
      language,
      ...notice,
    }
    const shown = await tabReply<boolean>(cursor.sample.tab, signal)
    patch = shown === true ? { displayed: Date.now() } : shown === false ? { failed: true } : {}
  }
  Object.assign(entry, patch)
  await ledger.delivery(entry.id, patch)
}
export async function reconcilePending(ledger: Ledger, entries: Delivery[], cursor?: Cursor) {
  for (const d of entries) {
    if (d.accepted || d.displayed || d.failed || d.clicked) continue
    if (d.channel === 'system' && chrome.notifications) {
      const active = await chrome.notifications.getAll().catch(() => ({}))
      if (Object.hasOwn(active, d.id)) await ledger.delivery(d.id, { accepted: Date.now() })
    } else if (d.channel === 'page' && cursor?.tail.visit === d.visit) {
      const seen = await tabReply<number>(cursor.sample.tab, { kind: 'insights-seen', id: d.id })
      if (seen && seen >= d.requested && seen <= Date.now()) await ledger.delivery(d.id, { displayed: seen })
    }
  }
}
export async function askReason(cursor: Cursor, language: Language, ms: number) {
  const vi = language === 'vi'
  const data: Notice = {
    kind: 'insights-notice',
    id: 'reason-' + cursor.tail.visit,
    language,
    document: cursor.sample.document,
    navigation: cursor.sample.navigation,
    review: true,
    label: vi ? 'Nhìn lại lượt này' : 'Review this visit',
    headline: vi ? 'Lúc mở trang này, mục đích của bạn là gì?' : 'What brought you here?',
    fact: formatTime(ms, vi),
  }
  return tabReply<boolean>(cursor.sample.tab, data)
}
export function isReturn(entry: Delivery, now: number, cursor: Cursor) {
  return (
    entry.action === 'work' &&
    entry.clicked &&
    entry.target &&
    entry.target === cursor.sample.work &&
    !entry.returned &&
    now >= entry.clicked &&
    now - entry.clicked <= 5 * minute
  )
}
