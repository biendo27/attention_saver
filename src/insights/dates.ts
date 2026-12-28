import type { Range } from './types'
export const minute = 60_000
export const hour = 60 * minute
export const dayMs = 24 * hour
export const dayKey = (time: number, offset = new Date(time).getTimezoneOffset()) =>
  new Date(time - offset * minute).toISOString().slice(0, 10)
export const shift = (day: string, n: number) =>
  new Date(Date.parse(day + 'T00:00:00Z') + n * dayMs).toISOString().slice(0, 10)
export const midnight = (day: string) => new Date(day + 'T00:00:00').getTime()
export const tomorrow = (now: number) => midnight(shift(dayKey(now), 1))
export const validDay = (date: string) =>
  /^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && shift(date, 0) === date
export const inside = (day: string, range: Range) => day >= range.from && day <= range.to
export type Period = 'today' | 'yesterday' | 'week' | 'lastSeven' | 'lastWeek' | 'month' | 'custom'
export function periodRange(which: Exclude<Period, 'custom'>, today: string): Range {
  if (which === 'lastSeven' || which === 'lastWeek') {
    const to = shift(which === 'lastSeven' ? today : periodRange('week', today).from, -1)
    return { from: shift(to, -6), to }
  }
  const end = which === 'yesterday' ? shift(today, -1) : today
  const start =
    which === 'week'
      ? shift(end, -((new Date(end).getUTCDay() + 6) % 7))
      : which === 'month'
        ? end.slice(0, 8) + '01'
        : end
  return { from: start, to: end }
}
export function previous(range: Range): Range {
  const size = (Date.parse(range.to) - Date.parse(range.from)) / dayMs + 1
  return { from: shift(range.from, -size), to: shift(range.from, -1) }
}
export function localClock(ms: number, offset: number) {
  return new Date(ms - offset * minute).toISOString().slice(11, 19)
}
