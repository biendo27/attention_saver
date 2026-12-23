import type { AppState, Timer } from './contracts'

function boundary(now: number, offset: number) {
  const date = new Date(now)
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offset - Number(date.getHours() < 4),
    4,
  )
}

export function dayKey(now: number) {
  const date = boundary(now, 0)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function nextDayStart(now: number) {
  return boundary(now, 1).getTime()
}

export function nextWake(state: AppState, now: number) {
  let wake = nextDayStart(now)
  for (const site of Object.values(state.sites)) {
    if (site.snoozedUntil > now) wake = Math.min(wake, site.snoozedUntil)
  }
  const timer = state.timer
  if (timer && timer.startedAt !== null) wake = Math.min(wake, timer.startedAt + timer.remainingMs)
  return wake
}

export function newTimer(state: AppState, phase: Timer['phase'], startedAt: number): Timer {
  const durationMs = state.prefs[phase === 'focus' ? 'focusMinutes' : 'breakMinutes'] * 60000
  return {
    phase,
    ...(phase === 'focus' && state.onlinePhotos ? { photoAt: startedAt } : {}),
    id: phase + '-' + (state.revision + 1),
    startedAt,
    durationMs,
    remainingMs: durationMs,
  }
}

// The live chart and the persisted totals must split a session at the same local boundary.
export function focusTotals(state: Pick<AppState, 'focusMs' | 'timer'>, now: number) {
  const { timer } = state
  if (timer?.phase !== 'focus' || timer.startedAt === null) return state.focusMs
  const end = Math.min(timer.startedAt + timer.remainingMs, now)
  const focusMs = { ...state.focusMs }
  let cursor = timer.startedAt
  while (cursor < end) {
    const day = dayKey(cursor)
    const until = Math.min(end, nextDayStart(cursor))
    focusMs[day] = (focusMs[day] ?? 0) + until - cursor
    cursor = until
  }
  return focusMs
}

export function settle(state: AppState, now: number): AppState {
  const timer = state.timer
  if (!timer || timer.startedAt === null) return state
  const remainingMs = Math.max(0, timer.remainingMs - Math.max(0, now - timer.startedAt))
  return { ...state, focusMs: focusTotals(state, now), timer: { ...timer, startedAt: null, remainingMs } }
}

export function advance(state: AppState, now: number): AppState {
  let result = state
  const day = dayKey(now)
  if (day !== state.day) result = { ...result, day, goal: null }
  for (const [id, site] of Object.entries(state.sites)) {
    if (site.snoozedUntil && site.snoozedUntil <= now) {
      result = { ...result, sites: { ...result.sites, [id]: { ...site, snoozedUntil: 0 } } }
    }
  }
  const timer = state.timer
  if (timer && timer.startedAt !== null) {
    const end = timer.startedAt + timer.remainingMs
    if (now >= end) {
      result = settle(result, end)
      // Anchor the break to the scheduled deadline even if the worker slept.
      const rest = newTimer(state, 'break', end)
      result.timer = timer.phase === 'focus' && now < end + rest.durationMs ? rest : null
    }
  }
  return result === state ? state : { ...result, revision: state.revision + 1 }
}
