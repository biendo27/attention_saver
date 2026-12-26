import { minute, dayKey, tomorrow } from './dates'
import type { Budget, Delivery, Hit, Segment, Settings } from './types'
import type { Cursor } from './tracker'

export function counts(budget: Budget, s: Segment) {
  return (
    s.decision.group === 'wasted' &&
    (budget.kind === 'all' ||
      (budget.kind === 'site'
        ? budget.value === s.page.site
        : budget.value === s.decision.category || budget.value === 'wasted'))
  )
}
export function spent(budget: Budget, segments: Segment[]) {
  return segments.reduce((ms, s) => ms + (counts(budget, s) ? s.end - s.start : 0), 0)
}
export const thresholdMs = (budget: Budget, pct: number) => (budget.minutes * minute * pct) / 100
export const hitKey = (hit: Hit) => hit.budget.id + '|' + hit.threshold
export function thresholds(settings: Settings, segments: Segment[], cursor?: Cursor) {
  const reached: Hit[] = []
  let due = Infinity
  for (const budget of settings.budgets) {
    const used = spent(budget, segments)
    for (const threshold of [settings.warning, 100]) {
      const remains = thresholdMs(budget, threshold) - used
      if (remains <= 0) reached.push({ budget, threshold, used })
      else if (cursor && counts(budget, cursor.tail)) due = Math.min(due, cursor.at + remains)
    }
  }
  if (cursor && due >= tomorrow(cursor.at)) due = Infinity
  return { reached, due }
}
// Use the actual increments, including the final slice of a previous visit.
// If the next page is not eligible, keep only the crossed channel/threshold
// keys until a relevant wasted visit resumes. Scope or history edits clear them.
export function prepareAlerts(
  settings: Settings,
  rows: Segment[],
  previous: Delivery[],
  cursor: Cursor | undefined,
  increments: Segment[],
  systemAllowed: boolean,
  queued: string[] = [],
  generation = 0,
) {
  const { reached, due } = thresholds(settings, rows, cursor)
  const day = cursor ? dayKey(cursor.at) : (increments.at(-1)?.day ?? rows.at(-1)?.day)
  const receipts = previous.filter((d) => d.day === day)
  const pending: Delivery[] = []
  const waiting: string[] = []
  for (const channel of ['page', 'system'] as const) {
    if (channel === 'page' ? !settings.onPage : !settings.notifications || !systemAllowed) continue
    const sent = new Set(receipts.filter((r) => r.channel === channel).flatMap((r) => r.hits.map(hitKey)))
    const hits: Hit[] = []
    for (const hit of reached) {
      const key = channel + '|' + hitKey(hit)
      const crossed = hit.used - spent(hit.budget, increments) < thresholdMs(hit.budget, hit.threshold)
      if (sent.has(hitKey(hit)) || (!crossed && !queued.includes(key))) continue
      if (cursor && counts(hit.budget, cursor.tail)) hits.push(hit)
      else waiting.push(key)
    }
    if (!cursor) continue
    if (!hits.length) {
      // A missing acknowledgement is ambiguous. Only a definite rejection
      // can be retried. A later warning supersedes earlier failed attempts.
      const latest = receipts
        .filter((d) => d.channel === channel)
        .sort((a, b) => b.requested - a.requested)[0]
      if (
        !latest?.failed ||
        latest.generation !== generation ||
        latest.retried ||
        latest.clicked ||
        latest.accepted ||
        latest.displayed ||
        cursor.at < latest.requested + 1000
      )
        continue
      const eligible = latest.hits.every(
        (h) => counts(h.budget, cursor.tail) && reached.some((r) => hitKey(r) === hitKey(h)),
      )
      if (!eligible) continue
      pending.push({
        ...latest,
        retried: cursor.at,
        failed: false,
        visit: cursor.tail.visit,
        chain: cursor.tail.chain,
      })
      continue
    }
    hits.sort((a, b) => b.threshold - a.threshold)
    pending.push({
      id: 'insights-' + crypto.randomUUID(),
      day: dayKey(cursor.at),
      channel,
      requested: cursor.at,
      generation,
      visit: cursor.tail.visit,
      chain: cursor.tail.chain,
      hits,
    })
  }
  return { pending, due, waiting }
}
