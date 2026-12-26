import { dayKey, tomorrow } from './dates'
import type { Sample, Segment } from './types'

export const heartbeatMs = 10_000
export const continuityMs = heartbeatMs + 5_000
export type Cursor = { at: number; sample: Sample; tail: Segment; session?: string }
export type Tick = { cursor?: Cursor; writes: Segment[]; gap?: boolean }

// A delayed event is stale only if the wall clock itself has not moved
// backwards. A clock correction starts a fresh chain with a recorded gap.
export function captureTime(cursor: Cursor | undefined, at: number, wall: number) {
  if (!cursor || at >= cursor.at) return { now: at, rollback: false }
  if (wall < cursor.at) return { now: wall, rollback: true }
}
function piece(sample: Sample, at: number, chain: string, visit: string): Segment {
  const { page, decision, media, scopeVersion, focus, work } = sample
  return {
    id: crypto.randomUUID(),
    start: at,
    end: at,
    day: dayKey(at),
    offset: new Date(at).getTimezoneOffset(),
    page,
    media,
    scopeVersion,
    chain,
    visit,
    original: decision,
    decision,
    ...(focus && focus.until > at ? { focusId: focus.id } : {}),
    ...(work ? { work } : {}),
  }
}
function continuation(sample: Sample, time: number, tail: Segment) {
  const next = piece(sample, time, tail.chain, tail.visit)
  if (tail.reflection) next.reflection = tail.reflection
  if (tail.decision.manual) next.decision = tail.decision
  return next
}
// getTimezoneOffset can change inside one heartbeat at a DST transition.
// Only search on that rare tick. A user zone change between samples is
// already effective at the previous checkpoint under the new zone.
function offsetBoundary(start: number, end: number) {
  const offset = new Date(start).getTimezoneOffset()
  if (offset === new Date(end).getTimezoneOffset()) return end
  while (end - start > 1) {
    const mid = start + Math.floor((end - start) / 2)
    if (new Date(mid).getTimezoneOffset() === offset) start = mid
    else end = mid
  }
  return end
}
function sameVisit(prev: Sample, next: Sample) {
  return (
    prev.tab === next.tab &&
    prev.document === next.document &&
    prev.navigation === next.navigation &&
    prev.page.site === next.page.site &&
    prev.page.area === next.page.area &&
    prev.page.page === next.page.page &&
    prev.page.scope === next.page.scope
  )
}
function samePiece(prev: Sample, next: Sample, tail: Segment, at: number) {
  return (
    tail.day === dayKey(at) &&
    tail.offset === new Date(at).getTimezoneOffset() &&
    tail.focusId === (next.focus && next.focus.until > at ? next.focus.id : undefined) &&
    prev.media === next.media &&
    prev.work === next.work &&
    prev.scopeVersion === next.scopeVersion &&
    prev.decision.version === next.decision.version &&
    prev.decision.category === next.decision.category &&
    prev.decision.rule?.id === next.decision.rule?.id
  )
}

// Every checkpoint replaces the same segment by id. Only a new observation can
// advance its end. A wake-up is never permission to fill an unobserved interval.
export function tick(
  previous: Cursor | undefined,
  next: Sample | undefined,
  at: number,
  restarting = false,
  observedAt = at,
): Tick {
  if (previous && at < previous.at) return { cursor: previous, writes: [] }
  // Chrome may report a transient blur while activating a tab. With no
  // existing visit, begin only when the foreground check actually ran.
  if (!previous && next) at = Math.max(at, observedAt)
  // A queued event identifies when the previous page ended, not when a
  // different document first became visible. Keep fast tab switches connected.
  if (
    previous &&
    next &&
    observedAt - at > 250 &&
    (!sameVisit(previous.sample, next) || observedAt - previous.at > continuityMs)
  ) {
    const ended = tick(previous, undefined, at, restarting)
    const fresh = tick(undefined, next, observedAt)
    return { ...fresh, writes: ended.writes, gap: true }
  }
  const writes: Segment[] = []
  const gap =
    !!previous &&
    (at - previous.at > continuityMs || (restarting && (!next || !sameVisit(previous.sample, next))))
  const before = gap ? undefined : previous
  let tail = before?.tail
  if (before && tail) {
    let start = before.at
    if (tail.offset !== new Date(start).getTimezoneOffset()) tail = continuation(before.sample, start, tail)
    while (start < at) {
      const focusEnd = before.sample.focus?.until
      const end = Math.min(
        offsetBoundary(start, at),
        tomorrow(start),
        focusEnd && focusEnd > start ? focusEnd : Infinity,
      )
      tail = { ...tail, end }
      writes.push(tail)
      if (end < at) tail = continuation(before.sample, end, tail)
      start = end
    }
  }
  if (!next) return { writes, gap }
  if (!tail || !before || !sameVisit(before.sample, next)) {
    tail = piece(next, at, tail?.chain ?? crypto.randomUUID(), crypto.randomUUID())
  } else if (!samePiece(before.sample, next, tail, at)) {
    tail = continuation(next, at, tail)
  }
  return { writes, cursor: { at, sample: next, tail }, gap }
}
