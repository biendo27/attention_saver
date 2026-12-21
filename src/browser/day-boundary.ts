import { dayKey, nextDayStart } from '../core/state-clock'

// Alarms can be delayed. Keep open views current even if the worker is asleep.
export function watchDay(refresh: () => Promise<boolean>) {
  let day = dayKey(Date.now())
  let timer = 0
  function schedule() {
    const now = Date.now()
    const current = dayKey(now)
    // Recompute after changes to the system clock or time zone without polling storage.
    timer = window.setTimeout(schedule, Math.min(nextDayStart(now) - now, 60_000))
    if (current === day) return
    const previous = day
    day = current
    void refresh().then((ok) => {
      if (!ok && current === day) day = previous
    })
  }
  schedule()
  return () => window.clearTimeout(timer)
}
