import { createContext, useContext, useEffect, useState } from 'react'
import { dayKey, previous, shift } from '../dates'
import { comparable, daily, filterHistory, metrics, previousVisits, rankSites, wasted } from '../metrics'
import { effectiveness } from '../patterns'
import { insights, type Change, type InsightStatus } from '../protocol'
import type { Labels } from '../labels'
import type { History, PageContext, Range, Rule, Segment, Settings } from '../types'

export const pages = ['overview', 'activity', 'patterns', 'review', 'budgets', 'settings'] as const
export type View = (typeof pages)[number]
export type Selection = {
  title: string
  rows: Pick<Segment, 'id' | 'start' | 'end'>[]
  compared?: Range
}
export type RuleEdit = { rule?: Rule; page?: PageContext }
export type RuleOrigin = { query: string; browse: number; matches: number; top: number; id?: string }
export type Report = Labels & {
  status: InsightStatus
  generation: number
  settings: Settings
  data: History
  stats: ReturnType<typeof metrics>
  summaries: ReturnType<typeof summaries>
  prior: History
  comparison?: number
  today: string
  range: Range
  busy: boolean
  target?: { type: 'alert' | 'visit'; id: string }
  go: (view: View) => void
  inspect: (title: string, rows: Segment[], combined?: Range) => void
  ruleOrigin?: RuleOrigin
  edit: (options: RuleEdit, origin?: RuleOrigin) => void
  save: (settings: Settings, options?: Omit<Change, 'settings'>) => Promise<void>
  run: (fn: () => Promise<void>) => Promise<void>
  changed: () => void
  reload: () => void
}
export const ReportContext = createContext<Report | null>(null)
export const useReport = () => useContext(ReportContext)!

function reviewSummary({ segments, deliveries }: History) {
  const unanswered = segments.filter((s) => !s.reflection?.motive && !s.reflection?.skipped)
  return { ...effectiveness(segments, deliveries), unanswered }
}

// Derive rows on demand and share them only within the current snapshot.
// Loading another range or erasing history releases the derived rows with it.
function summaries(data: History) {
  let sites: ReturnType<typeof rankSites> | undefined
  let days: ReturnType<typeof daily> | undefined
  let visits: ReturnType<typeof previousVisits> | undefined
  let waste: Segment[] | undefined
  let review: ReturnType<typeof reviewSummary> | undefined
  return {
    get waste() {
      return (waste ??= data.segments.filter(wasted))
    },
    get review() {
      return (review ??= reviewSummary(data))
    },
    get sites() {
      return (sites ??= rankSites(data))
    },
    get previous() {
      return (visits ??= previousVisits(data.segments))
    },
    get days() {
      return (days ??= daily(data))
    },
  }
}

// Keep each message small. Old ranges have only day/site summaries. Read the
// detailed portion in weekly batches and stop as soon as a different view wins.
export async function readRange(range: Range, cancelled = () => false) {
  const all: History = { segments: [], totals: [], deliveries: [] }
  let generation: number | undefined
  const cutoff = shift(dayKey(Date.now()), -90)
  let from = range.from
  while (from <= range.to && !cancelled()) {
    const last = from <= cutoff ? cutoff : shift(from, 6)
    const to = last < range.to ? last : range.to
    const part = await insights({ op: 'query', range: { from, to } })
    if (generation !== undefined && generation !== part.generation) throw Error('Conflict')
    generation = part.generation
    for (const item of part.segments) all.segments.push(item)
    for (const item of part.totals) all.totals.push(item)
    for (const item of part.deliveries) all.deliveries.push(item)
    if (to === range.to) break
    from = shift(to, 1)
  }
  if (generation === undefined) throw Error('No range')
  return { ...all, generation }
}
// Only tracking and deletion controls are offered if history is unreadable.
export function unavailableHistory(generation: number) {
  const data: History = { segments: [], totals: [], deliveries: [] }
  return {
    data,
    prior: data,
    comparison: undefined,
    stats: metrics(data),
    summaries: summaries(data),
    generation,
  }
}
export function incompleteDays(status: InsightStatus | undefined) {
  return status ? [...status.gaps, ...status.partial] : []
}
async function details(range: Range, incomplete: string[], cancelled: () => boolean) {
  const before = previous(range)
  const now = Date.now()
  const from = range.to < dayKey(now) && range.from >= shift(dayKey(now), -89) ? before.from : range.from
  const full = await readRange({ from, to: range.to }, cancelled)
  const data = filterHistory(full, range)
  const prior = filterHistory(full, before)
  const stats = metrics(data)
  const comparison = comparable(data, prior, range, before, now, incomplete)
    ? stats.byGroup.wasted - metrics(prior).byGroup.wasted
    : undefined
  return { data, prior, comparison, stats, summaries: summaries(data), generation: full.generation }
}
export function useHistory(
  range: Range,
  version: number,
  today: string,
  status: InsightStatus | undefined,
  refresh: number,
  enabled: boolean,
) {
  const [last, set] = useState<{ key: string; value?: Awaited<ReturnType<typeof details>> }>()
  const incomplete = incompleteDays(status)
  const key = [range.from, range.to, version, today, status?.generation, incomplete.join(',')].join('/')
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void details(range, incomplete, () => cancelled).then(
      (value) => {
        if (!cancelled) set({ key, value })
      },
      () => {
        if (!cancelled) set({ key })
      },
    )
    return () => {
      cancelled = true
    }
  }, [range.from, range.to, key, refresh, enabled])
  return enabled && last?.key === key ? last : undefined
}
