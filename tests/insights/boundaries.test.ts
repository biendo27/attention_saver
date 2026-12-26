import { it, expect, vi, afterEach } from 'vitest'
import { dayKey, hour, minute, midnight, shift } from '../../src/insights/dates'
import { tick, captureTime, type Cursor } from '../../src/insights/tracker'
import { breakdown, comparable, heatmap, metrics, rankSites } from '../../src/insights/metrics'
import { initialSettings, policy, manualDecision } from '../../src/insights/rules'
import { identify } from '../../src/insights/context'
import { prepareAlerts } from '../../src/insights/budgets'
import { patterns, visitEvidence } from '../../src/insights/patterns'
import { serialize, exportRows } from '../../src/insights/export'
import { playbackProbe } from '../../src/insights/playback'
import { tabReply } from '../../src/insights/tab-message'
import { settingsChange } from '../../src/insights/commands'
import { nextReview } from '../../src/insights/alerts'
import type { History, Sample, Segment } from '../../src/insights/types'

const sample = (page = identify(new URL('https://www.facebook.com/'))): Sample => ({
  tab: 1,
  document: 'doc',
  navigation: 'route',
  scopeVersion: 1,
  media: 'none',
  page,
  decision: policy(initialSettings)(page).decision,
})
const start = midnight('2026-01-10') + hour
const cursor = (s = sample(), now = start) => tick(undefined, s, now).cursor!
const history = (segments: Segment[]): History => ({ segments, totals: [], deliveries: [] })
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.unstubAllEnvs()
})
it('bounds a blocked renderer without treating an unanswered notice as delivered or failed', async () => {
  vi.useFakeTimers()
  vi.stubGlobal('chrome', { tabs: { sendMessage: () => new Promise(() => {}) } })
  const reply = tabReply(3, { kind: 'insights-probe' })
  await vi.advanceTimersByTimeAsync(1000)
  await expect(reply).resolves.toBeUndefined()
  expect(vi.getTimerCount()).toBe(0)
})
it('queues a threshold crossed while away and sends only to the next eligible page once', () => {
  const settings = {
    ...initialSettings,
    enabled: true,
    budgets: [
      ...initialSettings.budgets,
      { kind: 'site' as const, id: 'fb', value: 'facebook.com', minutes: 30 },
    ],
  }
  const first = cursor()
  const moved = cursor(sample(identify(new URL('https://www.youtube.com/'))), start + 30 * minute)
  const elapsed = { ...first.tail, end: start + 30 * minute }
  const delta = { ...elapsed, start: elapsed.end - 1000 }
  const away = prepareAlerts(settings, [elapsed], [], undefined, [delta], true)
  expect(away.pending).toEqual([])
  expect(away.waiting).toHaveLength(4)
  const change = prepareAlerts(settings, [elapsed], [], moved, [delta], true)
  expect(change.pending.map((d) => d.hits.map((h) => h.budget.id))).toEqual([['daily'], ['daily']])
  const yesterday = change.pending.map((d) => ({ ...d, day: shift(d.day, -1) }))
  expect(prepareAlerts(settings, [elapsed], yesterday, moved, [delta], true).pending).toHaveLength(2)
  const home = prepareAlerts(settings, [elapsed], change.pending, first, [], true, change.waiting)
  expect(home.pending.map((d) => d.hits.map((h) => h.budget.id))).toEqual([['fb'], ['fb']])
  expect(
    prepareAlerts(settings, [elapsed], [...change.pending, ...home.pending], first, [], true, away.waiting)
      .pending,
  ).toHaveLength(0)
  expect(prepareAlerts(settings, [elapsed], [], first, [], true).pending).toHaveLength(0)
})
it('retains manual choices and notes on every slice spanning midnight or a focus deadline', () => {
  const at = midnight('2026-05-01') - 4000
  const s = { ...sample(), focus: { id: 'focus', until: at + 6000 } }
  const first = cursor(s, at)
  first.tail.decision = manualDecision(initialSettings, 'valuable')
  first.tail.reflection = { motive: 'work', note: 'Private note' }
  const result = tick(first, s, at + 10000)
  expect(result.writes.map((row) => row.decision.group)).toEqual(['valuable', 'valuable', 'valuable'])
  expect(result.writes.every((row) => row.reflection?.motive === 'work')).toBe(true)
  expect(result.cursor?.tail.reflection?.motive).toBe('work')
  expect(breakdown(result.writes).tracked).toBe(10000)
})
it('splits the DST jump and repeated hour at the correct instant without losing or adding time', () => {
  vi.stubEnv('TZ', 'America/New_York')
  for (const [stamp, length] of [
    ['2026-03-08T07:00:00.000Z', 23],
    ['2026-11-01T06:00:00.000Z', 25],
  ] as const) {
    const at = Date.parse(stamp)
    const day = dayKey(at)
    expect(midnight(shift(day, 1)) - midnight(day)).toBe(length * hour)
    const result = tick(cursor(sample(), at - 4000), sample(), at + 6000)
    expect(result.writes.map((s) => s.offset)).toEqual([
      new Date(at - 1).getTimezoneOffset(),
      new Date(at).getTimezoneOffset(),
    ])
    expect(result.writes[0].end).toBe(at)
    const stats = metrics(history(result.writes))
    expect(stats).toMatchObject({ tracked: 10000, runs: 1, visits: 1 })
    expect(
      heatmap(result.writes)
        .flat()
        .reduce((n, c) => n + c.ms, 0),
    ).toBe(10000)
  }
})
it('does not carry a stale date offset across a change of timezone', () => {
  vi.stubEnv('TZ', 'Asia/Bangkok')
  const at = Date.parse('2026-12-24T01:00:00Z')
  const s = sample()
  const a = cursor(s, at)
  const before = tick(a, s, at + 5000)
  vi.stubEnv('TZ', 'America/New_York')
  const after = tick(before.cursor, s, at + 11000)
  const latest = [...new Map([...before.writes, ...after.writes].map((row) => [row.id, row])).values()]
  expect(latest.map((r) => r.day)).toEqual(['2026-12-24', '2026-12-23'])
  expect(metrics(history(latest))).toMatchObject({ tracked: 11000, visits: 1 })
})
it('simulates a 24h log with focus, tab switches, gaps and worker restarts', () => {
  const known = sample()
  const excluded = undefined
  const other = {
    ...known,
    tab: 2,
    navigation: 'new',
    document: 'two',
    decision: manualDecision(initialSettings, 'valuable'),
  }
  const events = [known, other, excluded, known, excluded, other]
  let c: Cursor | undefined
  let logged = 0
  const observed = new Map<string, Segment>()
  const day = midnight('2026-12-14')
  for (let i = 0; i <= 24 * 360; i++) {
    const current = events[Math.floor(i / 30) % events.length]
    const event = tick(c, current, day + i * 10000, i % 87 === 1 && i % 30 !== 0)
    for (const row of event.writes) observed.set(row.id, row)
    c = event.cursor
    if (i < 24 * 360 && current) logged += 10000
  }
  const rows = [...observed.values()]
  expect(breakdown(rows).tracked).toBe(logged)
  expect(rows.every((r, i) => !i || r.start >= rows[i - 1].end)).toBe(true)
  expect(logged).toBe(16 * hour)
})
it('counts exits from exact-page exceptions with or without a matching source', () => {
  const first = cursor(sample(identify(new URL('https://work.example/')))).tail
  first.decision = {
    category: 'valuable',
    group: 'valuable',
    rule: { id: 'home', kind: 'page', value: '/' },
    version: 2,
  }
  const second = { ...cursor().tail, chain: first.chain, start: start + minute, end: start + 2 * minute }
  first.end = second.start
  const data = patterns([first, second])
  expect(data.exits).toHaveLength(1)
  expect(data.after).toEqual([second])
})
it('keeps timezone offsets numeric in CSV and protects user-controlled text', () => {
  const s = cursor().tail
  s.offset = -420
  const data = history([s])
  const rows = exportRows(data)
  expect(serialize(rows, 'csv')).toContain('"-420"')
  rows[0].site = '-1+1'
  expect(serialize(rows, 'csv')).toContain('"\'-1+1"')
})
it('ranks sites with archived time and never invents visits for older totals', () => {
  const s = cursor().tail
  s.end += minute
  const data = history([s])
  data.totals.push({ day: s.day, ms: hour, group: 'wasted', site: 'archive.example' })
  const result = rankSites(data)
  expect(result.map((s) => s.name)).toEqual(['archive.example', 'facebook.com'])
  expect(result[0].visits).toBeNull()
  expect(result[0].byGroup.wasted).toBe(hour)
})
it('reschedules weekly reminders without a duplicate on Sunday', () => {
  const now = midnight('2026-12-27')
  const settings = { ...initialSettings, enabled: true, dailyReview: false, weeklyDay: 0, reviewHour: 20 }
  expect(nextReview(settings, now)).toBe(now + 20 * hour)
  expect(nextReview(settings, now + 20 * hour)).toBe(now + 7 * 24 * hour + 20 * hour)
})

it('identifies exactly the longest run and both endpoints of an observed source exit', () => {
  const a = cursor().tail
  const row = (n: number, minutes: number): Segment => ({
    ...a,
    id: String(n),
    visit: String(n),
    start: start + n * minute,
    end: start + (n + minutes) * minute,
  })
  const source = row(2, 1)
  source.decision = {
    category: 'valuable',
    group: 'valuable',
    version: 0,
    rule: { id: 'specific', kind: 'page', value: '/' },
  }
  source.page = identify(new URL('https://web.facebook.com/groups/team'), 'group:team')
  const rows = [row(0, 2), source, row(3, 4), row(7, 4)]
  expect(metrics(history(rows))).toMatchObject({ longest: 8 * minute, longestRows: rows.slice(2) })
  expect(patterns(rows).lostPairs).toEqual([source, rows[2]])
})

it('retries only an explicitly unsent channel once and never replays an old policy', () => {
  const cfg = { ...initialSettings, enabled: true }
  const visit = cursor(sample(), start + 24 * minute)
  const spent = { ...visit.tail, start, end: visit.at }
  const first = prepareAlerts(cfg, [spent], [], visit, [spent], true, [], 8)
  expect(first.pending).toHaveLength(2)
  const later = { ...visit, at: visit.at + 10_000 }
  const noRetry = (items: typeof first.pending, generation = 8) =>
    prepareAlerts(cfg, [spent], items, later, [], true, [], generation).pending
  expect(noRetry(first.pending)).toEqual([])
  const [page, system] = first.pending
  const rejected = { ...system, failed: true }
  const retry = noRetry([page, rejected])
  expect(retry).toHaveLength(1)
  expect(retry[0]).toMatchObject({
    id: system.id,
    channel: 'system',
    requested: system.requested,
    retried: later.at,
    failed: false,
  })
  expect(noRetry([page, { ...retry[0], failed: true }])).toEqual([])
  expect(noRetry([rejected], 9)).toEqual([])
  for (const field of ['displayed', 'accepted', 'clicked'])
    expect(noRetry([{ ...rejected, [field]: later.at }])).toEqual([])
  expect(prepareAlerts(cfg, [spent], [rejected], later, [], false, [], 8).pending).toEqual([])
  expect(prepareAlerts(cfg, [], [rejected], later, [], true, [], 8).pending).toEqual([])
  const limit = { ...spent, end: start + 30 * minute }
  const next = prepareAlerts(
    cfg,
    [limit],
    [rejected],
    { ...later, at: limit.end },
    [{ ...limit, start: spent.end }],
    true,
    [],
    8,
  )
  expect(next.pending.every((r) => r.hits.length === 1 && r.hits[0].threshold === 100)).toBe(true)
  expect(noRetry([rejected, ...next.pending])).toEqual([])
})

it('distinguishes out-of-order callbacks from a backward correction of the wall clock', () => {
  const old = cursor()
  expect(captureTime(old, start - 1000, start)).toBeUndefined()
  expect(captureTime(old, start - hour, start - hour)).toEqual({ now: start - hour, rollback: true })
  expect(captureTime(old, start + 1000, start + 1500)).toEqual({ now: start + 1000, rollback: false })
})

it('does not treat a future-only relabel as progress or cosmetic changes as a new measurement scope', () => {
  const active = { ...initialSettings, enabled: true, scopeVersion: 1 }
  const rules = active.rules.map((r) => ({ ...r, category: 'valuable' }))
  expect(settingsChange({ settings: { ...active, rules } }, active).settings.scopeVersion).toBe(2)
  expect(settingsChange({ settings: { ...active, warning: 70 } }, active).settings.scopeVersion).toBe(1)
  expect(
    settingsChange({ settings: { ...initialSettings, rules } }, initialSettings).settings.scopeVersion,
  ).toBe(0)
})

it('counts a reopened visit once with its entire transition evidence', () => {
  const one = { ...cursor().tail, end: start + minute }
  const two = {
    ...one,
    id: 'next',
    visit: 'second',
    page: identify(new URL('https://www.youtube.com/')),
    start: one.end,
    end: one.end + minute,
  }
  const first = { ...one, id: 'start', visit: 'third', start: two.end, end: two.end + 5000 }
  const media = {
    ...first,
    id: 'media',
    media: 'playing' as const,
    start: first.end,
    end: first.end + 20 * minute,
  }
  const rows = [one, two, first, media]
  const p = patterns(rows)
  expect(p.reopens).toEqual([first])
  const destinations = p.transitions.find(([, rows]) => rows[0] === first)![1]
  expect(destinations).toHaveLength(1)
  expect(visitEvidence(rows, destinations)).toEqual([first, media])
  expect(breakdown(visitEvidence(rows, p.reopens)).tracked).toBe(20 * minute + 5000)
})

it('never attributes a delayed event to a newly focused page before it was seen', () => {
  const late = start + 3000
  const first = tick(undefined, sample(), start, false, late)
  expect(first.cursor?.tail.start).toBe(late)
  const moved = sample(identify(new URL('https://www.youtube.com/')))
  const previous = cursor(sample(), start - 1000)
  const next = tick(previous, moved, start, false, late)
  expect(next.writes[0].end).toBe(start)
  expect(next.cursor?.tail.start).toBe(late)
  expect(next.gap).toBe(true)
  expect(next.cursor?.tail.chain).not.toBe(previous.tail.chain)
  expect(tick(next.cursor, moved, start + 2500)).toEqual({ cursor: next.cursor, writes: [] })
})

it('suppresses progress for gaps in either period, without invalidating unrelated weeks', () => {
  const current = { from: '2026-01-11', to: '2026-01-17' }
  const prior = { from: '2026-01-04', to: '2026-01-10' }
  const week = (from: string) =>
    history(
      Array.from({ length: 7 }, (_, i) => {
        const at = midnight(shift(from, i)) + hour
        return { ...cursor(sample(), at).tail, end: at + minute }
      }),
    )
  const check = (gaps: string[]) =>
    comparable(week(current.from), week(prior.from), current, prior, midnight('2026-01-18'), gaps)
  expect(check([])).toBe(true)
  expect(check(['2026-01-04'])).toBe(false)
  expect(check(['2026-01-11', '2026-01-12'])).toBe(false)
  expect(check(['2026-01-03', '2026-01-18'])).toBe(true)
})

it('retains queued budget warnings through copy changes but drops them on a changed budget or channel', () => {
  const before = { ...initialSettings, enabled: true }
  const reset = (change: Partial<typeof before>) =>
    settingsChange({ settings: { ...before, ...change } }, before).resetWaiting
  expect(reset({ profanity: false })).toBe(false)
  expect(reset({ warning: 50 })).toBe(true)
  expect(reset({ onPage: false })).toBe(true)
})

it('keeps hands-free playback through probes in one frame but stops on stalls, pause and hidden video', () => {
  vi.useFakeTimers()
  const probe = playbackProbe()
  const video = {
    currentTime: 3,
    readyState: 4,
    paused: false,
    ended: false,
    seeking: false,
  } as HTMLVideoElement
  const moving = () => probe(video, () => true)
  expect(moving()).toBe(false)
  video.currentTime += 0.03
  expect(moving()).toBe(true)
  vi.advanceTimersByTime(5)
  expect(moving()).toBe(true)
  vi.advanceTimersByTime(1000)
  expect(moving()).toBe(false)
  video.currentTime += 0.03
  expect(moving()).toBe(true)
  expect(probe(video, () => false)).toBe(false)
  expect(moving()).toBe(false)
  video.currentTime += 0.03
  expect(moving()).toBe(true)
  Object.assign(video, { paused: true })
  expect(moving()).toBe(false)
})
