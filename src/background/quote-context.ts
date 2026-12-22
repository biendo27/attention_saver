import type { AppState } from '../core/contracts'
import type { QuoteContext } from '../feeds/context-quotes'

export type CardVisit = {
  visit?: number
  count?: number
  at?: number
  focus?: { id: string; seconds: number }
}

const windowMs = 10 * 60_000

// Only the isolated content script knows when the feed, rather than another
// page on this origin, has become visible. It never supplies a count or time.
export function cardContext(
  state: AppState,
  now: number,
  history: { visits: number[] },
  current: CardVisit | undefined,
  visit: number | undefined,
  next: boolean,
): { stamp: CardVisit; context?: QuoteContext; entered: boolean } {
  const entered = visit !== undefined && visit > (current?.visit ?? 0)
  const stamp: CardVisit = { visit: current?.visit, count: current?.count, at: current?.at }
  if (entered) {
    history.visits = history.visits.filter((time) => time > now - windowMs && time <= now)
    history.visits.push(now)
    stamp.visit = visit
    stamp.count = history.visits.length
    stamp.at = now
  }
  // The number describes the arrival, not subsequent clicks on Next or focus changes.
  if (next && stamp.at !== undefined && (now - stamp.at >= windowMs || now < stamp.at)) stamp.count = 0
  const visits = stamp.count ?? 0
  const timer = state.timer
  let context: QuoteContext | undefined
  if (visits >= 5) context = { kind: 'return', visits }
  else if (timer?.phase === 'focus' && timer.startedAt !== null) {
    const elapsed = timer.durationMs - timer.remainingMs + Math.max(0, now - timer.startedAt)
    // Freeze the reading while the user reads or hides this line. Pauses do not count.
    const seconds =
      !entered && !next && current?.focus?.id === timer.id
        ? current.focus.seconds
        : Math.floor(elapsed / 1000)
    stamp.focus = { id: timer.id, seconds }
    context = { kind: 'focus', seconds }
  } else if (state.goal && !state.goal.done) context = { kind: 'goal', title: state.goal.text }
  else if (visits > 1) context = { kind: 'return', visits }
  return { stamp, context, entered }
}
