import { useEffect, useState } from 'react'
import type { AppState, DashboardProps, Timer } from '../core/contracts'
import { focusTotals } from '../core/state-clock'

function deadline(timer: Timer | null) {
  return timer && timer.startedAt !== null ? timer.startedAt + timer.remainingMs : null
}

function watchVisible(update: () => void) {
  document.addEventListener('visibilitychange', update)
  window.addEventListener('pageshow', update)
  update()
  return () => {
    document.removeEventListener('visibilitychange', update)
    window.removeEventListener('pageshow', update)
  }
}

// Only the two clock faces need second-by-second React updates.
export function useCountdownTime(timer: Timer) {
  const [now, setNow] = useState(Date.now)
  const end = deadline(timer)
  useEffect(() => {
    let tick = 0
    function update() {
      window.clearTimeout(tick)
      if (document.hidden || end === null) return
      const time = Date.now()
      setNow(time)
      if (end > time) tick = window.setTimeout(update, (end - time) % 1000 || 1000)
    }
    const stop = watchVisible(update)
    return () => {
      stop()
      window.clearTimeout(tick)
    }
  }, [timer.id, end])
  return now
}

export function useDashboardTime(state: AppState, refresh: DashboardProps['refresh']) {
  const [now, setNow] = useState(Date.now)
  const { timer, day } = state
  const end = deadline(timer)
  const saved = state.focusMs[day] ?? 0
  useEffect(() => {
    let tick = 0
    let lastMinute = -1
    let lastTotal = -1
    let active = true
    let pending = false
    let failures = 0
    function update() {
      window.clearTimeout(tick)
      if (document.hidden || pending || !active) return
      const time = Date.now()
      const minute = Math.floor(time / 60000)
      const total = focusTotals({ timer, focusMs: { [day]: saved } }, time)[day]
      if (minute !== lastMinute || Math.floor(total / 60000) !== lastTotal) {
        setNow(time)
        lastMinute = minute
        lastTotal = Math.floor(total / 60000)
      }
      if (end !== null && time >= end) {
        // Only the worker settles focus time and decides which phase comes next.
        pending = true
        const retry = () => {
          pending = false
          if (active && ++failures <= 3) tick = window.setTimeout(update, 250 * 2 ** (failures - 1))
        }
        void refresh().then((next) => {
          // A coalesced read might have started just before this deadline.
          if (next.timer?.id === timer?.id && deadline(next.timer) === end) retry()
        }, retry)
        return
      }
      let delay = 60000 - (time % 60000)
      // A suspended OS can resume with time still left on a long timeout.
      if (end !== null) delay = Math.min(delay, 1000, end - time, 60000 - (total % 60000))
      tick = window.setTimeout(update, delay)
    }
    const stop = watchVisible(update)
    return () => {
      active = false
      stop()
      window.clearTimeout(tick)
    }
  }, [day, saved, timer?.id, timer?.phase, end, refresh])
  return now
}
