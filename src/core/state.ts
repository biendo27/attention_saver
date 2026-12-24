import type { Action, AppState } from './contracts'
import { advance, newTimer, settle } from './state-clock'
import { check, link, only, preferences, quotes, record, site, string, task, url } from './state-validation'

export { advance, dayKey, nextWake } from './state-clock'
export { restoreState } from './state-restore'

const fields: Record<Action['type'], string[]> = {
  language: ['value'],
  'online-photos': ['enabled'],
  preferences: ['patch'],
  goal: ['day', 'expectedId', 'text', 'url'],
  'goal-edit': ['id', 'text', 'url'],
  'goal-done': ['id', 'done'],
  'goal-clear': ['id'],
  'task-save': ['id', 'patch', 'previous'],
  'task-remove': ['previous'],
  'link-save': ['id', 'patch', 'previous'],
  'link-remove': ['previous'],
  'move-item': ['list', 'id', 'anchor', 'after'],
  notes: ['text', 'previous'],
  start: ['goalId', 'requestId'],
  pause: ['timerId'],
  resume: ['timerId'],
  stop: ['timerId'],
  'skip-break': ['timerId'],
  site: ['siteId', 'patch'],
  'quote-built-in': ['enabled'],
  'quote-list': ['previous', 'list'],
}

const stale = 'Stale action'

function editItem<T extends { id: string }>(
  rows: T[],
  action: Extract<Action, { type: 'task-save' | 'link-save' | 'task-remove' | 'link-remove' }>,
  validate: (value: unknown) => asserts value is T,
  keys: string[],
) {
  const { previous } = action
  if (!('patch' in action)) {
    validate(previous)
    const item = rows.find((row) => row.id === previous.id)
    check(item && Object.entries(previous).every(([key, value]) => item[key as keyof T] === value), stale)
    return rows.filter((row) => row !== item)
  }
  const { id, patch } = action
  string(id, 128)
  only(patch, keys)
  const changed = Object.keys(patch)
  check(changed.length)
  const index = rows.findIndex((row) => row.id === id)
  if (previous === null) {
    check(index < 0, stale)
    const item = { id, ...patch }
    validate(item)
    return [...rows, item]
  }
  only(previous, changed)
  check(changed.every((key) => Object.hasOwn(previous, key)))
  const current = rows[index]
  check(current && Object.entries(previous).every(([key, value]) => current[key as keyof T] === value), stale)
  const updated = { ...current, ...patch }
  validate(updated)
  return rows.with(index, updated)
}

function change(state: AppState, action: Action, now: number): Partial<AppState> | null {
  const { goal, timer } = state

  switch (action.type) {
    case 'language':
      check(action.value === 'en' || action.value === 'vi')
      return { language: action.value }
    case 'online-photos':
      check(typeof action.enabled === 'boolean' && state.prefs.showPhoto)
      return { onlinePhotos: action.enabled }
    case 'preferences': {
      const prefs = preferences(state.prefs, action.patch)
      return prefs.showPhoto || !state.onlinePhotos ? { prefs } : { prefs, onlinePhotos: false }
    }
    case 'site': {
      const { siteId, patch } = action
      check(typeof siteId === 'string' && Object.hasOwn(state.sites, siteId))
      const updated = site(state.sites[siteId], patch)
      if (updated.snoozedUntil <= now) updated.snoozedUntil = 0
      return { sites: { ...state.sites, [siteId]: updated } }
    }
    case 'quote-built-in':
      check(typeof action.enabled === 'boolean')
      return { quotes: { ...state.quotes, builtIn: action.enabled } }
    case 'quote-list': {
      const { previous, list } = action
      const { lists, builtIn } = state.quotes
      check(previous !== null || list !== null)
      if (previous !== null) quotes({ builtIn, lists: [previous] })
      if (list !== null) check(record(list) && (!previous || list.id === previous.id))
      const index = lists.findIndex((row) => row.id === (previous ?? list)!.id)
      const current = lists[index]
      if (previous === null) check(!current, stale)
      else
        check(
          current &&
            current.name === previous.name &&
            current.enabled === previous.enabled &&
            current.quotes.length === previous.quotes.length &&
            current.quotes.every(
              (q, i) => q.text === previous.quotes[i].text && q.author === previous.quotes[i].author,
            ),
          stale,
        )
      const next = {
        builtIn,
        lists:
          list === null
            ? lists.filter((row) => row !== current)
            : current
              ? lists.with(index, list)
              : [...lists, list],
      }
      quotes(next)
      return { quotes: next }
    }
    case 'goal':
    case 'goal-edit':
      if (action.type === 'goal-edit') check(goal && goal.id === action.id, stale)
      else check(action.day === state.day && action.expectedId === (goal?.id ?? null), stale)
      string(action.text, 200)
      url(action.url, true)
      return {
        goal: {
          id: 'goal-' + (state.revision + 1),
          text: action.text.trim(),
          url: action.url,
          done: action.type === 'goal-edit' && !!goal?.done,
        },
      }
    case 'goal-done':
      check(goal && goal.id === action.id, stale)
      check(typeof action.done === 'boolean')
      return { goal: { ...goal, done: action.done } }
    case 'goal-clear':
      check(goal && goal.id === action.id, stale)
      return { goal: null }
    case 'notes':
      check(action.previous === state.notes, 'Notes changed elsewhere')
      string(action.text, 50000, true)
      return { notes: action.text }
    case 'task-save':
    case 'task-remove':
      return { tasks: editItem(state.tasks, action, task, ['text', 'done']) }
    case 'link-save':
    case 'link-remove':
      return { links: editItem(state.links, action, link, ['title', 'url']) }
    case 'move-item': {
      // Resolve both IDs against the latest list so another tab's edits survive.
      const { list, id, anchor, after } = action
      check(list === 'tasks' || list === 'links')
      string(id, 128)
      string(anchor, 128)
      check(id !== anchor && typeof after === 'boolean')
      const rows = state[list]
      const from = rows.findIndex((item) => item.id === id)
      const target = rows.findIndex((item) => item.id === anchor)
      check(from >= 0 && target >= 0, stale)
      const to = target + Number(after) - Number(from < target)
      if (from === to) return null
      const ordered = [...rows]
      ordered.splice(from, 1)
      ordered.splice(to, 0, rows[from])
      return { [list]: ordered }
    }
    case 'start': {
      const { requestId: lastStartId, goalId } = action
      string(lastStartId, 128)
      if (lastStartId === state.lastStartId) return null
      check(goalId === (goal?.id ?? null), stale)
      if (!goal || goal.done) return { lastStartId }
      if (timer?.phase === 'focus') {
        return { lastStartId, timer: { ...timer, startedAt: timer.startedAt ?? now } }
      }
      return { lastStartId, timer: newTimer(state, 'focus', now) }
    }
    case 'pause':
    case 'resume':
    case 'stop':
    case 'skip-break':
      check(timer && timer.id === action.timerId, stale)
      if (action.type === 'resume')
        return timer.startedAt === null ? { timer: { ...timer, startedAt: now } } : null
      if (action.type === 'pause') return timer.startedAt === null ? null : settle(state, now)
      check(timer.phase === (action.type === 'stop' ? 'focus' : 'break'), stale)
      return { focusMs: settle(state, now).focusMs, timer: null }
  }
}

export function applyAction(state: AppState, action: Action, now: number): AppState {
  check(record(action) && typeof action.type === 'string' && Object.hasOwn(fields, action.type))
  const keys = fields[action.type]
  only(action, ['type', ...keys])
  check(keys.every((key) => Object.hasOwn(action, key)))
  const current = advance(state, now)
  const patch = change(current, action, now)
  return patch ? { ...current, ...patch, revision: current.revision + 1 } : current
}
