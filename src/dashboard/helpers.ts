import type { Timer, AppState, Action } from '../core/contracts'
import { focusTotals } from '../core/state-clock'
import { url } from '../core/state-validation'
import type { Translate } from './labels'

export type Commands = { t: Translate; run: (action: Action) => Promise<boolean> }

export function greetingPeriod(hour: number) {
  if (hour < 4 || hour >= 17) return 'evening'
  return hour < 12 ? 'morning' : 'afternoon'
}

export function safeUrl(value: string) {
  try {
    url(value)
    return true
  } catch {
    return false
  }
}

export function elapsed(timer: Timer, now: number) {
  return timer.startedAt === null ? 0 : Math.min(timer.remainingMs, Math.max(now - timer.startedAt, 0))
}

export function countdown(timer: Timer, now: number) {
  const seconds = Math.ceil((timer.remainingMs - elapsed(timer, now)) / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

// Step through local calendar dates, including days with clock changes.
export function historyDays(
  { day, focusMs, timer }: Pick<AppState, 'day' | 'focusMs' | 'timer'>,
  now: number,
) {
  const date = new Date(day + 'T12:00:00')
  const totals = focusTotals({ focusMs, timer }, now)
  return Array.from({ length: 7 }, (_, i) => {
    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-')
    const result = {
      date: new Date(date),
      ms: totals[key] ?? 0,
    }
    date.setDate(date.getDate() - 1)
    return result
  })
}
