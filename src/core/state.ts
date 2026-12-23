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
  'task-save': ['task'],
  'task-remove': ['id'],
  'link-save': ['link'],
  'link-remove': ['id'],
  'move-item': ['list', 'id', 'anchor', 'after'],
  notes: ['text', 'previous'],
  start: ['goalId', 'requestId'],
  pause: ['timerId'],
  resume: ['timerId'],
  stop: ['timerId'],
  'skip-break': ['timerId'],
  site: ['siteId', 'patch'],
  quotes: ['value'],
}

function upsert<T extends { id: string }>(rows: T[], item: T) {
  return rows.some((row) => row.id === item.id)
    ? rows.map((row) => (row.id === item.id ? item : row))
    : [...rows, item]
}

function change(state: AppState, action: Action, now: number): Partial<AppState> | null {
  const { goal, timer } = state
  const stale = 'Stale action'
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
    case 'quotes':
      quotes(action.value)
      return { quotes: action.value }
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
      task(action.task)
      return { tasks: upsert(state.tasks, action.task) }
    case 'link-save':
      link(action.link)
      return { links: upsert(state.links, action.link) }
    case 'task-remove':
      string(action.id, 128)
      return { tasks: state.tasks.filter((item) => item.id !== action.id) }
    case 'link-remove':
      string(action.id, 128)
      return { links: state.links.filter((item) => item.id !== action.id) }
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
