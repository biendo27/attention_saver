import type { Aggregate, Group, History, Range, Segment } from './types'
import { dayKey, hour, inside, minute } from './dates'

export const duration = (s: Segment) => s.end - s.start
export const wasted = (s: Segment) => s.decision.group === 'wasted'
export function connected(a: Segment | undefined, b: Segment) {
  return !!a && a.chain === b.chain && a.end === b.start
}
export function filterHistory(data: History, range: Range): History {
  return {
    segments: data.segments.filter((s) => inside(s.day, range)),
    totals: data.totals.filter((t) => inside(t.day, range)),
    deliveries: data.deliveries.filter((d) => inside(d.day, range)),
  }
}
export function breakdown(segments: Segment[], totals: Aggregate[] = []) {
  const byGroup: Record<Group, number> = { valuable: 0, wasted: 0, neutral: 0, unclassified: 0 }
  for (const row of segments) byGroup[row.decision.group] += duration(row)
  for (const row of totals) byGroup[row.group] += row.ms
  const tracked = Object.values(byGroup).reduce((a, b) => a + b, 0)
  return { byGroup, tracked, ratio: tracked ? byGroup.wasted / tracked : null }
}
export function metrics({ segments, totals }: History) {
  const all = breakdown(segments, totals)
  let runs = 0,
    run = 0,
    longest = 0,
    focusMs = 0,
    focusCount = 0,
    guardMs = 0,
    playedMs = 0,
    wasteMs = 0
  let last: Segment | undefined
  const visits = new Set<string>()
  let runRows: Segment[] = [],
    longestRows: Segment[] = []
  const interruptions: Segment[] = []
  for (const s of segments) {
    const ms = duration(s)
    visits.add(s.visit)
    if (s.media === 'guard') guardMs += ms
    if (s.media === 'playing') playedMs += ms
    if (wasted(s)) {
      const ongoing = last && wasted(last) && connected(last, s)
      if (!ongoing) {
        runs++
        run = 0
        runRows = []
      }
      run += ms
      wasteMs += ms
      runRows.push(s)
      if (run > longest) {
        longest = run
        longestRows = runRows
      }
      if (s.focusId) {
        if (!ongoing || last?.focusId !== s.focusId) focusCount++
        focusMs += ms
        interruptions.push(s)
      }
    }
    last = s
  }
  return {
    ...all,
    runs,
    longest,
    longestRows,
    average: runs ? wasteMs / runs : 0,
    focusMs,
    focusCount,
    guardMs,
    playedMs,
    visits: visits.size,
    interruptions,
  }
}
export function rank(segments: Segment[], key: (s: Segment) => string) {
  const list = new Map<string, Segment[]>()
  for (const s of segments) {
    const name = key(s)
    if (!list.has(name)) list.set(name, [])
    list.get(name)!.push(s)
  }
  return [...list]
    .map(([name, rows]) => ({
      name,
      rows,
      ...breakdown(rows),
      visits: new Set(rows.map((s) => s.visit)).size,
    }))
    .sort((a, b) => b.byGroup.wasted - a.byGroup.wasted || b.tracked - a.tracked)
}
export function rankSites({ segments, totals }: History) {
  const sites = new Map<string, { rows: Segment[]; summaries: Aggregate[] }>()
  function site(name: string) {
    const group = sites.get(name) ?? { rows: [], summaries: [] }
    sites.set(name, group)
    return group
  }
  for (const s of segments) site(s.page.site).rows.push(s)
  for (const t of totals) site(t.site).summaries.push(t)
  return [...sites]
    .map(([name, { rows, summaries }]) => ({
      name,
      rows,
      ...breakdown(rows, summaries),
      visits: summaries.length ? null : new Set(rows.map((s) => s.visit)).size,
    }))
    .sort((a, b) => b.byGroup.wasted - a.byGroup.wasted || b.tracked - a.tracked)
}
export function daily(data: History) {
  const byDay = new Map<string, { day: string; ms: number; waste: number }>()
  const add = (day: string, group: Group, ms: number) => {
    const row = byDay.get(day) ?? { day, ms: 0, waste: 0 }
    row.ms += ms
    if (group === 'wasted') row.waste += ms
    byDay.set(day, row)
  }
  for (const s of data.segments) add(s.day, s.decision.group, duration(s))
  for (const a of data.totals) add(a.day, a.group, a.ms)
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day))
}
export function heatmap(rows: Segment[]) {
  const cells = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => ({ ms: 0, rows: [] as Segment[] })),
  )
  for (const s of rows) {
    if (!wasted(s)) continue
    for (let time = s.start; time < s.end;) {
      const wall = time - s.offset * minute
      const until = Math.min(s.end, time + hour - (wall % hour))
      const date = new Date(wall)
      const cell = cells[(date.getUTCDay() + 6) % 7][date.getUTCHours()]
      cell.ms += until - time
      cell.rows.push({ ...s, start: time, end: until })
      time = until
    }
  }
  return cells
}
export function previousVisits(segments: Segment[]) {
  const previous = new Map<string, Segment>()
  let last: Segment | undefined
  for (const row of segments) {
    if (last && last.visit !== row.visit && connected(last, row)) previous.set(row.visit, last)
    last = row
  }
  return previous
}
export function comparable(
  data: History,
  prior: History,
  range: Range,
  previous: Range,
  now: number,
  incomplete: string[] = [],
) {
  // Never present partial days, archived summaries or changes of tracking scope as progress.
  if (range.to >= dayKey(now) || data.totals.length || prior.totals.length) return false
  if (incomplete.some((day) => day >= previous.from && day <= range.to)) return false
  const length = 1 + (Date.parse(range.to) - Date.parse(range.from)) / (24 * hour)
  if (
    Date.parse(previous.to) - Date.parse(previous.from) !== Date.parse(range.to) - Date.parse(range.from) ||
    daily(data).length !== length ||
    daily(prior).length !== length
  )
    return false
  return new Set([...data.segments, ...prior.segments].map((s) => s.scopeVersion)).size === 1
}
