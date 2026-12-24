import { describe, expect, it } from 'vitest'
import { sites } from '../../src/feeds/catalog'
import type { Action, AppState } from '../../src/core/contracts'
import { advance, applyAction, dayKey, nextWake, restoreState } from '../../src/core/state'

const minute = 60000
const now = new Date(2026, 11, 21, 3, 50).getTime()
const reset = now + 10 * minute
const empty = restoreState(undefined, now)
const draft = {
  type: 'goal',
  day: empty.day,
  expectedId: null,
  text: 'Ship',
  url: 'https://example.org/',
} as const
const planned = applyAction(empty, draft, now)
const start = { type: 'start', goalId: planned.goal!.id, requestId: 'start' } as const
const running = applyAction(planned, start, now)
const timerId = running.timer!.id

describe('editing a daily goal', () => {
  it('preserves completion, rejects stale changes and validates a work link', () => {
    const id = planned.goal!.id
    const done = applyAction(planned, { type: 'goal-done', id, done: true }, now)
    const edit = { type: 'goal-edit', id, text: 'Revised', url: 'https://example.org/doc' } as const
    const updated = applyAction(done, edit, now)
    expect(updated.goal).toMatchObject({ text: edit.text, url: edit.url, done: true })
    expect(() => applyAction(updated, edit, now)).toThrow()
    expect(() => applyAction(done, edit, reset)).toThrow()
    expect(() => applyAction(done, { ...edit, url: 'javascript:alert(0)' }, now)).toThrow()
    expect(() => applyAction(done, { ...edit, text: ' ' }, now)).toThrow()
    expect(applyAction(updated, { ...draft, expectedId: updated.goal!.id }, now).goal?.done).toBe(false)
  })
})

describe('storage', () => {
  it('defaults to English, opt-in sites and catalog region defaults', () => {
    expect(empty.language).toBe('en')
    expect(empty.prefs.theme).toBe('system')
    expect(empty.quotes).toEqual({ builtIn: true, lists: [] })
    for (const { id, regions } of sites) {
      expect(empty.sites[id]).toMatchObject({ enabled: false, theme: 'system', snoozedUntil: 0 })
      for (const region of regions) expect(empty.sites[id].regions[region.id]).toBe(region.defaultOn)
    }
  })

  it('upgrades partial records, round trips live data and rejects future schemas', () => {
    const restored = restoreState(
      {
        schemaVersion: 0,
        goal: 'Focus',
        language: 'vi',
        notes: ' saved ',
        prefs: { name: 'An' },
        sites: { facebook: { enabled: true, regions: { reels: false } } },
      },
      now,
    )
    expect(restored).toMatchObject({
      schemaVersion: 2,
      goal: { text: 'Focus', done: false, url: '' },
      language: 'vi',
      notes: ' saved ',
      prefs: { name: 'An', focusMinutes: 25, breakMinutes: 5, theme: 'system' },
      sites: {
        facebook: {
          enabled: false,
          regions: { reels: false, 'main-feed': true, marketplace: true, gaming: true },
        },
      },
    })
    expect(restoreState(JSON.parse(JSON.stringify(running)), now)).toEqual(running)
    expect(() => restoreState({ ...running, schemaVersion: 3 }, now)).toThrow(/version/)
    expect(() => restoreState({ ...running, timer: { ...running.timer, remainingMs: -1 } }, now)).toThrow()
  })

  it('restores the default theme for existing records and preserves explicit theme overrides', () => {
    const { theme: _, ...prefs } = planned.prefs
    const restored = restoreState({ ...planned, prefs }, now)
    expect(restored.prefs.theme).toBe('system')
    for (const theme of ['dark', 'light', 'system', 'sun'] as const) {
      const updated = applyAction(restored, { type: 'preferences', patch: { theme } }, now)
      expect(restoreState(updated, now).prefs.theme).toBe(theme)
      expect(updated.sites).toEqual(restored.sites)
    }
    expect(() => restoreState({ ...restored, prefs: { ...prefs, theme: 'unknown' } }, now)).toThrow()
  })
})

describe('local clock and sessions', () => {
  it('expires unfinished goals exactly at 04:00 and rejects yesterday’s draft', () => {
    expect(dayKey(reset - 1)).toBe('2026-12-20')
    expect(dayKey(reset)).toBe('2026-12-21')
    expect(nextWake(planned, now)).toBe(reset)
    expect(advance(planned, reset - 1)).toBe(planned)
    expect(advance(planned, reset)).toMatchObject({ goal: null, revision: planned.revision + 1 })
    expect(() => applyAction(empty, draft, reset)).toThrow()
  })

  it.each([new Date(2026, 2, 8, 4), new Date(2026, 10, 1, 4)])(
    'uses calendar time through daylight-saving changes on %s',
    (date) => {
      const wake = date.getTime()
      const previous = new Date(date)
      previous.setDate(date.getDate() - 1)
      expect(nextWake(empty, previous.getTime())).toBe(wake)
      expect(dayKey(wake - 1)).toBe(dayKey(previous.getTime()))
      expect(dayKey(wake)).not.toBe(dayKey(wake - 1))
    },
  )

  it('accounts for focus across the boundary once, even on a very late restart', () => {
    const crossed = advance(running, reset)
    expect(crossed.focusMs).toEqual({})
    expect(crossed.timer).toEqual(running.timer)
    expect(nextWake(crossed, reset)).toBe(now + 25 * minute)
    const expected = { '2026-12-20': 10 * minute, '2026-12-21': 15 * minute }
    const rest = advance(crossed, now + 27 * minute)
    expect(rest.focusMs).toEqual(expected)
    expect(rest.timer).toMatchObject({
      phase: 'break',
      startedAt: now + 25 * minute,
      remainingMs: 5 * minute,
    })
    expect(nextWake(rest, now + 27 * minute)).toBe(now + 30 * minute)
    expect(() => applyAction(rest, { type: 'stop', timerId }, now + 28 * minute)).toThrow()
    expect(
      applyAction(rest, { type: 'skip-break', timerId: rest.timer!.id }, now + 28 * minute).timer,
    ).toBeNull()
    const late = now + 48 * 60 * minute
    for (const source of [running, crossed, rest]) {
      const finished = advance(restoreState(source, late), late)
      expect(finished).toMatchObject({ timer: null, goal: null, focusMs: expected })
      expect(advance(finished, late)).toBe(finished)
    }
  })

  it('deduplicates start, resumes only remaining time and excludes pauses', () => {
    expect(applyAction(running, start, now + minute)).toBe(running)
    const again = applyAction(running, { ...start, requestId: 'another' }, now + minute)
    expect(again.timer).toEqual(running.timer)
    const pause = { type: 'pause', timerId } as const
    const paused = applyAction(again, pause, now + 2 * minute)
    expect(paused.timer).toMatchObject({ startedAt: null, remainingMs: 23 * minute })
    expect(paused.focusMs).toEqual({ [empty.day]: 2 * minute })
    expect(applyAction(paused, pause, now + 3 * minute)).toBe(paused)
    expect(advance(paused, now + 9 * minute)).toBe(paused)
    for (const command of [
      { ...start, requestId: 'next' },
      { type: 'resume', timerId },
    ] as const) {
      const resumed = applyAction(paused, command, now + 8 * minute)
      expect(resumed.timer).toMatchObject({
        id: timerId,
        remainingMs: 23 * minute,
        startedAt: now + 8 * minute,
      })
      const stopped = applyAction(resumed, { type: 'stop', timerId }, reset + minute)
      expect(stopped.focusMs).toEqual({ [empty.day]: 4 * minute, [dayKey(reset)]: minute })
      expect(stopped.timer).toBeNull()
      expect(() => applyAction(stopped, pause, reset + minute)).toThrow()
    }
  })

  it('can start fresh during a break and never counts break time', () => {
    const short = applyAction(planned, { type: 'preferences', patch: { focusMinutes: 1 } }, now)
    const rest = advance(applyAction(short, start, now), now + minute)
    const paused = applyAction(rest, { type: 'pause', timerId: rest.timer!.id }, now + 2 * minute)
    const next = applyAction(paused, { ...start, requestId: 'next' }, now + 3 * minute)
    expect(next.timer).toMatchObject({ phase: 'focus', remainingMs: minute, startedAt: now + 3 * minute })
    expect(next.focusMs).toEqual({ [empty.day]: minute })
  })

  it('wakes for the earliest snooze and merges site patches', () => {
    const command = { type: 'site', siteId: 'facebook' } as const
    const enabled = applyAction(empty, { ...command, patch: { enabled: true, theme: 'dark' } }, now)
    const snoozed = applyAction(
      enabled,
      { ...command, patch: { regions: { reels: false }, snoozedUntil: now + minute } },
      now,
    )
    expect(nextWake(snoozed, now)).toBe(now + minute)
    const awake = advance(snoozed, now + minute)
    expect(awake.sites.facebook).toMatchObject({
      snoozedUntil: 0,
      enabled: true,
      theme: 'dark',
      regions: { reels: false, 'main-feed': true },
    })
    expect(nextWake(awake, now + minute)).toBe(reset)
    expect(empty.sites.facebook.enabled).toBe(false)
  })
})

describe('serialized writes', () => {
  it('rejects stale goal and notes writes, including start after an edit', () => {
    const edited = applyAction(planned, { ...draft, expectedId: planned.goal!.id, text: 'New' }, now)
    expect(edited.goal!.id).not.toBe(planned.goal!.id)
    expect(() => applyAction(edited, start, now)).toThrow()
    expect(() => applyAction(edited, draft, now)).toThrow()
    expect(() => applyAction(edited, { type: 'goal-clear', id: planned.goal!.id }, now)).toThrow()
    const notes = applyAction(edited, { type: 'notes', previous: '', text: '  preserve\n' }, now)
    expect(() => applyAction(notes, { type: 'notes', previous: '', text: 'other' }, now)).toThrow()
    expect(notes.notes).toBe('  preserve\n')
  })

  it('records return requests without starting if the goal is absent or done', () => {
    const done = applyAction(planned, { type: 'goal-done', id: planned.goal!.id, done: true }, now)
    for (const state of [empty, done]) {
      expect(applyAction(state, { ...start, goalId: state.goal?.id ?? null }, now)).toMatchObject({
        timer: null,
        lastStartId: start.requestId,
      })
    }
  })

  it('merges independent fields and refuses obsolete drafts and removals', () => {
    const task = { id: 'item', text: 'Write', done: false }
    const link = { id: 'item', title: 'Docs', url: draft.url }
    let state = applyAction(
      empty,
      { type: 'task-save', id: task.id, previous: null, patch: { text: task.text, done: false } },
      now,
    )
    state = applyAction(
      state,
      { type: 'link-save', id: link.id, previous: null, patch: { title: link.title, url: link.url } },
      now,
    )
    const rename = {
      type: 'task-save',
      id: task.id,
      previous: { text: task.text },
      patch: { text: 'Send' },
    } as const
    state = applyAction(
      state,
      { type: 'task-save', id: task.id, previous: { done: false }, patch: { done: true } },
      now,
    )
    state = applyAction(state, rename, now)
    expect(state.tasks).toEqual([{ ...task, text: 'Send', done: true }])
    expect(() => applyAction(state, rename, now)).toThrow('Stale')
    expect(() => applyAction(state, { type: 'task-remove', previous: task }, now)).toThrow('Stale')
    state = applyAction(state, { type: 'task-remove', previous: state.tasks[0] }, now)
    expect(() => applyAction(state, rename, now)).toThrow('Stale')
    state = applyAction(
      state,
      { type: 'link-save', id: link.id, previous: { url: link.url }, patch: { url: 'https://new.org' } },
      now,
    )
    state = applyAction(
      state,
      { type: 'link-save', id: link.id, previous: { title: 'Docs' }, patch: { title: 'New' } },
      now,
    )
    expect(state.links).toEqual([{ ...link, title: 'New', url: 'https://new.org' }])
    state = applyAction(state, { type: 'link-remove', previous: state.links[0] }, now)
    expect(state).toMatchObject({ tasks: [], links: [] })
  })

  it('protects the opened quote list and merges independent lists under the combined limits', () => {
    const q = { text: 'Go', author: '' }
    const a = { id: 'a', name: 'A', enabled: true, quotes: Array(10).fill(q) }
    const b = { ...a, id: 'b' }
    const initial = { ...empty, quotes: { builtIn: true, lists: [a, b] } }
    const save = {
      type: 'quote-list',
      previous: a,
      list: { ...a, quotes: a.quotes.with(0, { ...q, text: 'Stop' }) },
    } as const
    for (const list of [
      null,
      { ...a, name: 'Renamed' },
      { ...a, enabled: false },
      { ...a, quotes: [...a.quotes, q] },
    ]) {
      const updated = applyAction(initial, { type: 'quote-list', previous: a, list }, now)
      expect(() => applyAction(updated, save, now)).toThrow('Stale')
    }
    const other = { ...b, name: 'New B', quotes: Array(1990).fill(q) }
    const changed = applyAction(initial, { type: 'quote-list', previous: b, list: other }, now)
    const toggled = applyAction(changed, { type: 'quote-built-in', enabled: false }, now)
    expect(applyAction(toggled, save, now).quotes).toEqual({ builtIn: false, lists: [save.list, other] })
    expect(() => applyAction(changed, { ...save, list: { ...a, quotes: [...a.quotes, q] } }, now)).toThrow()
    expect(() => applyAction(initial, { ...save, previous: null }, now)).toThrow()
    const full = {
      ...empty,
      quotes: { builtIn: true, lists: Array.from({ length: 50 }, (_, id) => ({ ...a, id: String(id) })) },
    }
    expect(() => applyAction(full, { ...save, previous: null }, now)).toThrow()
  })

  it('moves by ID without copying an old title, reviving removed items or touching the other list', () => {
    const ids = ['a', 'b', 'c']
    const tasks = ids.map((id) => ({ id, text: id, done: false }))
    const links = ids.map((id) => ({ id, title: id, url: draft.url + id }))
    const initial = { ...planned, tasks, links }
    const place = { type: 'move-item', list: 'tasks', id: 'a', anchor: 'c', after: true } as const
    const edit = { ...tasks[0], text: 'Revised elsewhere', done: true }
    const changed = applyAction(
      initial,
      {
        type: 'task-save',
        id: 'a',
        previous: { text: 'a', done: false },
        patch: { text: edit.text, done: true },
      },
      now,
    )
    const ordered = applyAction(changed, place, now)
    expect(ordered.tasks).toEqual([tasks[1], tasks[2], edit])
    expect(ordered.links).toBe(links)
    expect(ordered.goal).toBe(planned.goal)
    expect(applyAction(ordered, place, now)).toBe(ordered)
    const next = applyAction(ordered, { ...place, list: 'links', id: 'c', anchor: 'b', after: false }, now)
    expect(next.links).toEqual([links[0], links[2], links[1]])
    expect(next.tasks).toBe(ordered.tasks)
    expect(initial.tasks).toEqual(tasks)
    const removed = applyAction(next, { type: 'task-remove', previous: tasks[2] }, now)
    expect(() => applyAction(removed, place, now)).toThrow()
    expect(removed.tasks).toEqual([tasks[1], edit])
    for (const invalid of [
      { list: 'notes' },
      { anchor: 'a' },
      { after: 1 },
      { id: '' },
      { text: 'override' },
    ])
      expect(() => applyAction(initial, { ...place, ...invalid } as Action, now)).toThrow()
  })

  it('rejects malformed messages atomically', () => {
    const list = { id: 'a', name: 'Words', enabled: true, quotes: [{ text: 'Go', author: '' }] }
    const value = { builtIn: false, lists: [list] }
    expect(applyAction(empty, { type: 'quote-list', previous: null, list }, now).quotes.lists).toEqual([list])
    for (const action of [
      null,
      {},
      { type: 'constructor' },
      { type: 'language', value: 'en', notes: 'overwrite' },
      ...[
        'javascript:alert(1)',
        'file:///etc',
        '/relative',
        'https://a:b@host',
        'https://host/' + 'x'.repeat(2048),
      ].map((url) => ({ ...draft, url })),
      { ...draft, text: 'x'.repeat(201) },
      { type: 'notes', previous: '', text: 'x'.repeat(50001) },
      ...[
        { focusMinutes: 0 },
        { focusMinutes: 181 },
        { breakMinutes: 60.5 },
        { showClock: 'true' },
        { theme: true },
        { theme: 'unknown' },
        { unknown: true },
        { city: { name: 'X', latitude: 91, longitude: 0 } },
      ].map((patch) => ({ type: 'preferences', patch })),
      { type: 'site', siteId: '__proto__', patch: {} },
      { type: 'site', siteId: 'youtube', patch: { regions: { unknown: true } } },
      { type: 'quotes', value },
      { type: 'task-save', task: { id: 'a', text: 'A', done: false } },
      { type: 'link-save', id: 'a', patch: { title: 'A', url: draft.url } },
      { type: 'quote-list', list },
      { type: 'quotes', value: { ...value, lists: [{ ...list, quotes: Array(2001).fill(list.quotes[0]) }] } },
    ])
      expect(() => applyAction(empty, action as Action, now)).toThrow()
  })
})
