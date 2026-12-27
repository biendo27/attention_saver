import { expect, it } from 'vitest'
import {
  initialSettings,
  policy,
  recalculate,
  validateSettings,
  manualDecision,
} from '../../src/insights/rules'
import { tick, type Cursor } from '../../src/insights/tracker'
import { dayKey, minute, hour, shift, midnight, previous, periodRange } from '../../src/insights/dates'
import { daily, metrics, heatmap, breakdown } from '../../src/insights/metrics'
import { patterns, effectiveness } from '../../src/insights/patterns'
import { aggregate } from '../../src/insights/store'
import { exportRows, serialize } from '../../src/insights/export'
import { identify } from '../../src/insights/context'
import { prepareAlerts, spent, thresholds } from '../../src/insights/budgets'
import { searchText } from '../../src/ui/search'
import { areas } from '../../src/insights/types'
import { labels } from '../../src/insights/labels'
import { feedback, formatTime, projection } from '../../src/insights/feedback'
import type { Delivery, History, Rule, Sample, Segment, Settings } from '../../src/insights/types'

const start = midnight('2026-12-10') + 10 * hour
const config = structuredClone(initialSettings)
config.enabled = true
config.notifications = true
const exception: Rule = {
  site: 'facebook.com',
  kind: 'scope',
  value: 'group:team',
  category: 'valuable',
  id: 'team',
  guard: 'inherit',
  feed: 'off',
}
config.rules.push(exception)
const group = identify(new URL('https://web.facebook.com/groups/team'), 'group:team')
const reel = identify(new URL('https://web.facebook.com/reel/1'))
const feed = identify(new URL('https://web.facebook.com/'))
function visit(page = group, settings = config): Sample {
  return {
    page,
    decision: policy(settings)(page).decision,
    document: 'doc',
    navigation: page.page ?? 'other',
    tab: 1,
    media: 'none',
    scopeVersion: 1,
  }
}
function journal(at = start) {
  let cursor: Cursor | undefined
  const segments = new Map<string, Segment>()
  function step(next: Sample | undefined, delay = 0, restart = false) {
    at += delay
    const t = tick(cursor, next, at, restart)
    cursor = t.cursor
    for (const s of t.writes) segments.set(s.id, s)
    return t
  }
  function spend(next: Sample, ms: number) {
    step(next)
    while (ms > 0) {
      const slice = Math.min(ms, 10000)
      step(next, slice)
      ms -= slice
    }
  }
  const data = (): History => ({ segments: [...segments.values()], totals: [], deliveries: [] })
  return { data, step, spend, cursor: () => cursor }
}
it('charges five minutes for ten minutes in a group, five on Reels and twenty in the background', () => {
  const log = journal()
  log.spend(visit(), 10 * minute)
  log.spend(visit(reel), 5 * minute)
  log.step(undefined)
  log.step(undefined, 20 * minute)
  const data = log.data()
  expect(metrics(data)).toMatchObject({
    tracked: 15 * minute,
    ratio: 1 / 3,
    visits: 2,
    runs: 1,
    byGroup: { valuable: 10 * minute, wasted: 5 * minute },
  })
  expect(data.segments).toHaveLength(2)
  expect(30 * minute - spent(config.budgets[0], data.segments)).toBe(25 * minute)
  const edit = { ...data.segments[1], decision: manualDecision(config, 'neutral') }
  expect(metrics({ ...data, segments: [data.segments[0], edit] }).ratio).toBe(0)
  expect(edit.original.group).toBe('wasted')
})
it('keeps manual, exact page, scope, area and site precedence separate from two protection switches', () => {
  const settings = structuredClone(config)
  settings.rules.push({
    ...exception,
    id: 'area',
    kind: 'area',
    value: 'group',
    category: 'neutral',
    feed: 'inherit',
    guard: 'on',
  })
  settings.rules.push({
    ...exception,
    id: 'page',
    kind: 'page',
    value: group.page!,
    category: 'wasted',
    feed: 'on',
    guard: 'off',
  })
  const match = policy(validateSettings(settings))
  expect(match(group)).toMatchObject({
    decision: { group: 'wasted', rule: { id: 'page' } },
    feed: 'on',
    guard: 'off',
  })
  expect(match(group, 'neutral')).toMatchObject({
    decision: { group: 'neutral', manual: true },
    feed: 'on',
    guard: 'off',
  })
  expect(match(identify(new URL('https://www.facebook.com/groups/team'))).guard).toBe('on')
  expect(match(feed).decision.group).toBe('wasted')
  expect(() =>
    validateSettings({ ...settings, rules: [...settings.rules, { ...exception, id: 'new' }] }),
  ).toThrow()
  const log = journal()
  log.spend(visit(), minute)
  const row = log.data().segments[0]
  expect(
    recalculate(settings, [row, { ...row, decision: manualDecision(config, 'neutral') }], 'page'),
  ).toHaveLength(1)
  for (const feedSwitch of ['inherit', 'on', 'off'] as const)
    for (const guard of ['inherit', 'on', 'off'] as const) {
      for (const category of ['valuable', 'wasted', 'neutral', 'unclassified'] as const) {
        const rule = { ...exception, category, feed: feedSwitch, guard }
        const result = policy({ ...config, rules: [rule] })(group)
        expect(result).toMatchObject({
          decision: { group: category },
          feed: feedSwitch,
          guard: category === 'valuable' && guard === 'inherit' ? 'off' : guard,
        })
      }
    }
})
it('splits foreground intervals at midnight and the Focus deadline without double-counting a visit', () => {
  const log = journal(midnight('2026-12-11') - 3000)
  const sample = visit(reel)
  sample.focus = { id: 'focus', until: midnight('2026-12-11') + 1000 }
  log.spend(sample, 6000)
  log.spend({ ...sample, media: 'guard' }, 1000)
  log.spend({ ...sample, media: 'playing' }, 2000)
  const data = log.data()
  expect(daily(data).map((d) => d.ms)).toEqual([3000, 6000])
  expect(metrics(data)).toMatchObject({
    focusMs: 4000,
    focusCount: 1,
    visits: 1,
    guardMs: 1000,
    playedMs: 2000,
    runs: 1,
    longest: 9000,
  })
  expect(
    heatmap(data.segments)
      .flat()
      .reduce((sum, cell) => sum + cell.ms, 0),
  ).toBe(9000)
})
it('does not bridge sleep, a stale event or an uncorroborated worker wake', () => {
  const log = journal()
  const s = visit(reel)
  log.spend(s, 2000)
  log.step(s, 1000, true)
  const stamp = log.cursor()
  expect(tick(stamp, s, start + 500).cursor).toEqual(stamp)
  expect(log.step(s, 40 * minute, true).gap).toBe(true)
  log.spend(s, 3000)
  expect(log.step({ ...s, document: 'other' }, 5000, true).gap).toBe(true)
  log.step(undefined, 2000)
  expect(metrics(log.data())).toMatchObject({ tracked: 8000, visits: 3, runs: 3 })
})
it('only charges observed adjacent waste after an exception and distinguishes returning from clicking', () => {
  const log = journal()
  const work = { ...visit(identify(new URL('https://work.example'))), work: 'goal' }
  log.spend(work, minute)
  log.spend(visit(), 10 * minute)
  log.spend(visit(reel), 5 * minute)
  log.spend(visit(feed), 3 * minute)
  log.spend(work, minute)
  const p = patterns(log.data().segments)
  expect(p.recoveries.map((r) => r.ms)).toEqual([18 * minute])
  expect(p.exits).toHaveLength(1)
  expect(breakdown(p.after).tracked).toBe(8 * minute)
  expect(metrics(log.data())).toMatchObject({ runs: 1, longest: 8 * minute, average: 8 * minute })
  const missing = journal()
  missing.spend(work, minute)
  missing.spend(visit(), minute)
  missing.step(undefined)
  missing.spend(visit(feed), minute)
  missing.spend(work, minute)
  expect(patterns(missing.data().segments)).toMatchObject({
    recoveries: [],
    after: [],
    lost: [],
    answeredVisits: 0,
    missing: 4,
  })
  expect(patterns(missing.data().segments).incomplete).toHaveLength(1)
})
it('does not invent motives or count a split visit twice in the reason denominator', () => {
  const log = journal()
  log.spend(visit(feed), 1000)
  log.spend({ ...visit(feed), media: 'guard' }, 500)
  log.spend(visit(reel), 1000)
  const data = log.data()
  data.segments.slice(0, 2).forEach((s) => (s.reflection = { motive: 'break', unplanned: false }))
  const p = patterns(data.segments)
  expect(p).toMatchObject({ missing: 1, answeredVisits: 1, unplanned: [] })
  expect(p.reasons[0]).toMatchObject({ visits: 1, tracked: 1500 })
})
it('schedules 24 and 30 minutes, deduplicates across restarts and never replays edits', () => {
  const settings: Settings = {
    ...config,
    categories: [{ id: 'short', name: 'Short', group: 'wasted' }],
    budgets: [
      ...config.budgets,
      { kind: 'site', id: 'fb', value: 'facebook.com', minutes: 30 },
      { kind: 'category', id: 'v', value: 'short', minutes: 30 },
    ],
  }
  const log = journal()
  const s = visit(reel)
  s.decision.category = 'short'
  log.step(s)
  expect(thresholds(settings, [], log.cursor()).due).toBe(start + 24 * minute)
  const sent: Delivery[] = []
  for (let i = 1; i <= 31 * 6; i++) {
    log.step(s, 10000, i === 144 || i === 181)
    const rows = log.data().segments
    const increase = rows.map((row) => ({ ...row, start: row.end - 10000 }))
    const result = prepareAlerts(settings, rows, sent, log.cursor(), increase, true)
    if (i === 24 * 6 || i === 30 * 6) {
      expect(result.pending.map((d) => d.channel)).toEqual(['page', 'system'])
      expect(result.pending[0].hits).toHaveLength(3)
      sent.push(...result.pending)
      expect(prepareAlerts(settings, rows, sent, log.cursor(), increase, true).pending).toEqual([])
    } else expect(result.pending).toHaveLength(0)
  }
  const rows = log.data().segments
  expect(metrics(log.data()).byGroup.wasted - 30 * minute).toBe(minute)
  for (const b of settings.budgets) expect(spent(b, rows)).toBe(31 * minute)
  const jumps = prepareAlerts(settings, rows, [], log.cursor(), rows, false)
  expect(jumps.pending).toHaveLength(1)
  expect(jumps.pending[0].hits[0].threshold).toBe(100)
  expect(prepareAlerts(settings, rows, [], log.cursor(), [], true).pending).toEqual([])
  expect(effectiveness(rows, sent).ms).toBe(0)
  sent[0].displayed = start + 24 * minute
  sent[0].action = 'work'
  sent[0].clicked = sent[0].displayed + 1
  expect(effectiveness(rows, sent)).toMatchObject({ ms: 7 * minute, returned: [] })
})
it('keeps old totals minimal, excludes notes, identifiers and formulas from export', () => {
  const log = journal()
  log.spend(visit(), minute)
  const rows = log.data().segments
  rows[0].reflection = { motive: 'work', note: 'never share' }
  const totals = aggregate(rows)
  expect(totals).toEqual([{ day: dayKey(start), site: 'facebook.com', group: 'valuable', ms: minute }])
  const output = exportRows({ ...log.data(), segments: rows, totals })
  for (const format of ['json', 'csv'] as const)
    expect(serialize(output, format)).not.toMatch(/never share|team|work|groups\/|chain|visitId/)
  expect(serialize([{ ...output[0], site: '  =1+1' }], 'csv')).toContain('"\'  =1+1"')
})
it('uses calendar dates through DST, labels projections and honors non-profane settings', () => {
  expect(shift('2026-03-08', 1)).toBe('2026-03-09')
  expect(previous({ from: '2026-03-08', to: '2026-03-14' })).toEqual({ from: '2026-03-01', to: '2026-03-07' })
  expect(formatTime(projection(23 * hour + 48 * minute))).toBe('1237h 36m')
  expect(feedback('limit', 'en', config)).toContain('fucking')
  expect(feedback('limit', 'vi', config)).toContain('mày')
  expect(feedback('review', 'en', { ...config, profanity: false })).not.toMatch(/fuck/)
  expect(feedback('limit', 'en', config, 1)).not.toBe(feedback('limit', 'en', config, 0))
  expect(feedback('limit', 'vi', { ...config, intensity: 0 })).toBe('')
})

it('keeps all reminder contexts bilingual, bounded and varied at each active intensity', () => {
  const contexts = [
    'warning',
    'limit',
    'return',
    'focus',
    'focusReview',
    'review',
    'improved',
    'after',
    'afterReview',
    'returnReview',
    'goal',
  ] as const
  for (const language of ['en', 'vi'] as const)
    for (const kind of contexts)
      for (let intensity = 0; intensity <= 5; intensity++)
        for (const profanity of [false, true]) {
          const pair = [0, 1].map((v) => feedback(kind, language, { intensity, profanity }, v))
          if (!intensity) {
            expect(pair).toEqual(['', ''])
            continue
          }
          expect(pair[0]).not.toBe(pair[1])
          for (const line of pair) {
            expect(line.length).toBeGreaterThan(5)
            expect(line.length).toBeLessThanOrEqual(155)
            expect(line).not.toMatch(/[{}@]/)
            if (!profanity || intensity < 5) expect(line).not.toMatch(/fuck|damn|piss|đéo|mẹ|mày|tao/i)
          }
        }
})

it('distinguishes the last completed week from seven full days across year boundaries', () => {
  const monday = '2026-01-05'
  const week = { from: '2025-12-29', to: '2026-01-04' }
  expect(periodRange('lastWeek', monday)).toEqual(week)
  expect(periodRange('lastSeven', monday)).toEqual(week)
  expect(periodRange('lastWeek', '2026-01-10')).toEqual(week)
  expect(periodRange('lastSeven', '2026-01-10')).toEqual({ from: '2026-01-03', to: '2026-01-09' })
})

it('keeps Vietnamese date ranges unambiguous and reads balances in the right order', () => {
  const vi = labels('vi', initialSettings)
  const en = labels('en', initialSettings)
  const date = (from: string, to: string) => vi.dates({ from, to })
  expect(date('2026-12-01', '2026-12-01')).toBe('01/12/2026')
  expect(date('2026-12-01', '2026-12-07')).toBe('01–07/12/2026')
  expect(date('2026-11-30', '2026-12-06')).toBe('30/11 – 06/12/2026')
  expect(date('2026-12-28', '2027-01-03')).toBe('28/12/2026 – 03/01/2027')
  expect(vi.balance(25 * minute, 30 * minute)).toBe('Còn 5 phút hôm nay')
  expect(vi.balance(30 * minute, 30 * minute)).toBe('Đã đạt hạn mức')
  expect(vi.balance(35 * minute, 30 * minute)).toBe('Vượt hạn mức 5 phút')
  expect(en.balance(30 * minute, 30 * minute)).toBe('Budget reached')
  expect(vi.change(5 * minute)).toBe('Lãng phí nhiều hơn 5 phút')
  expect(vi.change(-5 * minute)).toBe('Lãng phí ít hơn 5 phút')
  expect(vi.change(0)).toBe('Không đổi')
})

it('searches exactly the displayed activity labels in either language, including verified handles', () => {
  const channel = 'UC' + 'aB'.repeat(11)
  const handle = identify(new URL('https://youtube.com/@Đức.Trần'), 'channel:@đức.trần')
  const mixed = identify(new URL('https://youtube.com/channel/' + channel), 'channel:' + channel)
  expect(handle.verified && mixed.verified).toBe(true)
  for (const language of ['vi', 'en'] as const) {
    const copy = labels(language, initialSettings)
    const pages = areas.map((area) => ({ area, site: 'example.org', verified: false }))
    const legacy = ['first.example', 'second.example'].map((site) => ({ ...pages[0], site, scope: '' }))
    const entries = [...pages, group, handle, mixed, ...legacy].map((page) => ({ page }))
    expect(copy.searchPages(entries)).toEqual(entries.map(({ page }) => searchText(copy.page(page))))
    expect(copy.searchPages([{ page: handle }])[0]).toContain('@duc.tran')
    expect(copy.page(mixed)).toContain('YouTube')
    expect(copy.page(mixed)).not.toContain(channel)
    expect(mixed.scope).toBe('channel:' + channel)
  }
})

it('defaults to opening videos only inside a verified valuable Facebook source and respects explicit controls', () => {
  const inherited: Rule = { ...exception, feed: 'inherit' }
  const decide = (rule: Rule) => policy({ ...config, rules: [...initialSettings.rules, rule] })
  const match = decide(inherited)
  for (const target of [
    group,
    identify(new URL('https://web.facebook.com/groups/team/posts/12'), 'group:team'),
  ]) {
    expect(match(target)).toMatchObject({ guard: 'off', feed: 'inherit' })
    expect(decide({ ...inherited, guard: 'on' })(target)).toMatchObject({ guard: 'on', feed: 'inherit' })
  }
  for (const target of [
    feed,
    reel,
    identify(new URL('https://web.facebook.com/groups/team')),
    identify(new URL('https://web.facebook.com/groups/other'), 'group:other'),
  ]) {
    expect(match(target)).toMatchObject({ guard: 'inherit', feed: 'inherit' })
  }
  expect(match(feed, 'valuable').guard).toBe('inherit')
  expect(decide({ ...inherited, kind: 'area', value: 'group' })(group).guard).toBe('inherit')
  const person = identify(new URL('https://web.facebook.com/person'), 'profile:person')
  expect(decide({ ...inherited, value: 'profile:person' })(person).guard).toBe('off')
  expect(decide({ ...inherited, kind: 'page', value: '/person' })(person).guard).toBe('off')
})
