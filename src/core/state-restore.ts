import type { AppState, Goal, Timer, QuickLink, Task } from './contracts'
import { sites } from '../feeds/catalog'
import { dayKey } from './state-clock'
import {
  check,
  integer,
  link,
  preferences,
  quotes,
  record,
  site,
  string,
  task,
  url,
} from './state-validation'

const dayPattern = /^\d{4}-\d{2}-\d{2}$/

function restoreTimer(value: unknown): Timer | null {
  if (value == null) return null
  check(record(value))
  const { id, phase, startedAt, durationMs, remainingMs } = value
  string(id, 128)
  check(phase === 'focus' || phase === 'break')
  check(startedAt === null || integer(startedAt, 0, 8.64e15 - 180 * 60000))
  check(integer(durationMs, 1, (phase === 'focus' ? 180 : 60) * 60000))
  check(integer(remainingMs, 1, durationMs))
  const { photoAt } = value
  return {
    id,
    phase,
    startedAt,
    durationMs,
    remainingMs,
    ...(integer(photoAt, 0, 8.64e15) ? { photoAt } : {}),
  }
}

function restoreGoal(value: unknown, revision: number): Goal | null {
  if (value == null) return null
  const source = typeof value === 'string' ? { text: value } : value
  check(record(source))
  const { id = 'goal-' + revision, text, url: destination = '', done = false } = source
  string(id, 128)
  string(text, 200)
  url(destination, true)
  check(typeof done === 'boolean')
  return { id, text, url: destination, done }
}

function collection<T extends Task | QuickLink>(
  value: unknown,
  validate: (row: unknown) => asserts row is T,
): T[] {
  if (value === undefined) return []
  check(Array.isArray(value))
  const ids = new Set<string>()
  for (const row of value) {
    validate(row)
    check(!ids.has(row.id))
    ids.add(row.id)
  }
  return value
}

// Restore separately from advance so the worker can persist any overdue transitions.
// Refuse unsupported data before writing a fresh snapshot over user content.
export function restoreState(raw: unknown, now: number): AppState {
  const data = raw ?? {}
  check(record(data), 'Invalid stored state')
  check(
    data.schemaVersion === undefined ||
      data.schemaVersion === 0 ||
      data.schemaVersion === 1 ||
      data.schemaVersion === 2,
    'Unsupported state version',
  )
  const { revision = 0, day = dayKey(now), language = 'en', notes = '', lastStartId } = data
  check(integer(revision))
  check(typeof day === 'string' && dayPattern.test(day))
  check(language === 'en' || language === 'vi')
  string(notes, 50000, true)
  const result: AppState = {
    schemaVersion: 2,
    revision,
    day,
    language,
    notes,
    ...(data.onlinePhotos === true ? { onlinePhotos: true } : {}),
    prefs: preferences(
      {
        name: '',
        showClock: true,
        clock24: true,
        showGreeting: true,
        showWeather: false,
        city: null,
        celsius: true,
        showQuote: true,
        showPhoto: true,
        theme: 'system',
        focusMinutes: 25,
        breakMinutes: 5,
      },
      data.prefs ?? {},
    ),
    goal: restoreGoal(data.goal, revision),
    tasks: collection(data.tasks, task),
    links: collection(data.links, link),
    timer: restoreTimer(data.timer),
    sites: {},
    focusMs: {},
    quotes: { builtIn: true, lists: [] },
  }
  if (lastStartId !== undefined) {
    string(lastStartId, 128)
    result.lastStartId = lastStartId
  }
  if (data.quotes !== undefined) {
    check(record(data.quotes))
    const restored = { ...result.quotes, ...data.quotes }
    quotes(restored)
    result.quotes = restored
  }
  const history = data.focusMs ?? {}
  check(record(history))
  for (const [key, value] of Object.entries(history)) {
    check(dayPattern.test(key) && integer(value))
    result.focusMs[key] = value
  }
  const saved = data.sites ?? {}
  check(record(saved))
  for (const { id, regions } of sites) {
    result.sites[id] = site(
      {
        enabled: false,
        theme: 'system',
        snoozedUntil: 0,
        regions: Object.fromEntries(regions.map((region) => [region.id, region.defaultOn])),
      },
      saved[id] ?? {},
    )
  }
  // Earlier versions had no notice before requesting site and forecast access.
  // Keep the workspace and choices, but require a new opt-in before processing.
  if (raw != null && data.schemaVersion !== 2) {
    result.prefs.showWeather = false
    for (const preference of Object.values(result.sites)) {
      preference.enabled = false
      preference.snoozedUntil = 0
    }
  }
  return result
}
