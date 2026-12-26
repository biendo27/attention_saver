import type { Delivery, Segment } from './types'
import { connected, duration, rank, wasted } from './metrics'

// A transition counts once per visit. Its evidence includes each segment
// of that visit within the inspected range, including media and Focus splits.
export function visitEvidence(rows: Segment[], starts: Segment[]) {
  const visits = new Set(starts.map((row) => row.visit))
  return rows.filter((row) => visits.has(row.visit))
}

export function patterns(rows: Segment[]) {
  const after: Segment[] = [],
    exits: Segment[] = [],
    lost: Segment[] = [],
    lostPairs: Segment[] = [],
    unplanned: Segment[] = [],
    answered: Segment[] = [],
    reopens: Segment[] = []
  const waiting = new Map<string, { start: number; from: Segment }>()
  const recoveries: { ms: number; from: Segment; to: Segment }[] = []
  const incomplete: Segment[] = []
  const visits = new Set<string>()
  const answeredVisits = new Set<string>()
  const seen = new Set<string>()
  const transitions = new Map<string, Segment[]>()
  let last: Segment | undefined,
    inRun = false
  function disconnect() {
    incomplete.push(...Array.from(waiting.values(), (entry) => entry.from))
    waiting.clear()
    seen.clear()
    last = undefined
    inRun = false
  }
  for (const row of rows) {
    if (!connected(last, row)) disconnect()
    const fresh = !visits.has(row.visit)
    visits.add(row.visit)
    if (row.reflection?.motive) {
      answered.push(row)
      answeredVisits.add(row.visit)
    }
    if (row.reflection?.unplanned) unplanned.push(row)
    if (fresh) {
      if (seen.has(row.page.site) && last?.page.site !== row.page.site) reopens.push(row)
      if (last) {
        const name = last.page.site + ' / ' + last.page.area + ' → ' + row.page.site + ' / ' + row.page.area
        if (!transitions.has(name)) transitions.set(name, [])
        transitions.get(name)!.push(row)
      }
    }
    seen.add(row.page.site)
    if (last?.work && last.work !== row.work) waiting.set(last.work, { start: last.end, from: last })
    const back = row.work && waiting.get(row.work)
    if (back && row.work) {
      recoveries.push({ ms: row.start - back.start, from: back.from, to: row })
      waiting.delete(row.work)
    }
    const source = last?.decision.rule?.kind
    if (
      last &&
      last.decision.group === 'valuable' &&
      ((source === 'page' && (last.page.site !== row.page.site || last.page.page !== row.page.page)) ||
        (source === 'scope' && (last.page.site !== row.page.site || last.page.scope !== row.page.scope)))
    ) {
      exits.push(last)
      if (wasted(row)) {
        inRun = true
        lost.push(last)
        lostPairs.push(last, row)
      }
    }
    if (!wasted(row)) inRun = false
    if (inRun) after.push(row)
    last = row
  }
  disconnect()
  const reasons = rank(answered, (s) => s.reflection!.motive!).sort((a, b) => b.visits - a.visits)
  return {
    after,
    exits,
    lost,
    lostPairs,
    unplanned,
    reopens,
    recoveries,
    incomplete,
    reasons,
    answered,
    answeredVisits: answeredVisits.size,
    missing: visits.size - answeredVisits.size,
    transitions: [...transitions].sort((a, b) => b[1].length - a[1].length),
  }
}
export function effectiveness(rows: Segment[], deliveries: Delivery[]) {
  const first = new Map<string, number>()
  const shown = deliveries.filter((d) => d.channel === 'page' && d.displayed !== undefined)
  for (const d of shown) first.set(d.day, Math.min(d.displayed!, first.get(d.day) ?? Infinity))
  const after = rows
    .filter((s) => wasted(s) && s.end > (first.get(s.day) ?? Infinity))
    .map((s) => {
      const shownAt = first.get(s.day)!
      return s.start >= shownAt ? s : { ...s, start: shownAt }
    })
  const clicked = shown.filter((d) => d.action === 'work' && d.clicked)
  return {
    shown,
    clicked,
    returned: clicked.filter((d) => d.returned),
    after,
    ms: after.reduce((n, s) => n + duration(s), 0),
  }
}
