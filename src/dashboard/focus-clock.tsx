import { useLayoutEffect, useRef } from 'react'
import type { Timer } from '../core/contracts'
import { useCountdownTime } from './session-clock'
import { countdown, elapsed } from './helpers'

// Three quarters of a circle, from the lower left to the lower right.
// A unit path length lets the running animation and the paused frame use
// exactly the same fraction, regardless of the rendered size.
const arc = 'M62.114 337.886 A195 195 0 1 1 337.886 337.886'

// Web Animations uses the document timeline, while saved timers use wall time.
function timelineStart(startedAt: number) {
  return performance.now() - Math.max(0, Date.now() - startedAt)
}

export function FocusClock({ timer }: { timer: Timer }) {
  const now = useCountdownTime(timer)
  const path = useRef<SVGPathElement>(null)
  const sweep = useRef<Animation | null>(null)
  const digits = useRef<HTMLDivElement>(null)
  const clock = countdown(timer, now)
  const previous = useRef(clock)
  const { durationMs, remainingMs, startedAt } = timer
  const remaining = (remainingMs - elapsed(timer, now)) / durationMs

  useLayoutEffect(() => {
    if (startedAt === null) return
    const line = path.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    // The saved timer is authoritative. A resumed or restored tab jumps
    // straight to its correct position without replaying the elapsed arc.
    function sync() {
      sweep.current?.cancel()
      sweep.current = null
      if (document.hidden || startedAt === null) return
      if (reduced.matches || Date.now() >= startedAt + remainingMs) {
        // Until the next digit update, display the exact frame we stopped on.
        const left = Math.max(0, remainingMs - Math.max(0, Date.now() - startedAt))
        line.setAttribute('stroke-dashoffset', String(left / durationMs))
        return
      }
      sweep.current = line.animate(
        [{ strokeDashoffset: String(remainingMs / durationMs) }, { strokeDashoffset: '0' }],
        {
          id: 'focus-progress',
          duration: remainingMs,
          easing: 'linear',
          fill: 'both',
        },
      )
      // An automatic start waits for the first paint. Anchor the animation
      // to the instant we sampled the timer, even if that frame is late.
      sweep.current.startTime = timelineStart(startedAt)
    }
    sync()
    reduced.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    return () => {
      sweep.current?.cancel()
      sweep.current = null
      reduced.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
    }
  }, [timer.id, durationMs, remainingMs, startedAt])

  // Sleep can advance wall time without advancing the document timeline.
  // Check on the existing digit tick, without a second timer or a frame loop.
  useLayoutEffect(() => {
    const animation = sweep.current
    if (!animation || startedAt === null) return
    const start = timelineStart(startedAt)
    if (Math.abs(Number(animation.startTime) - start) > 100) animation.startTime = start
  }, [now, startedAt])

  useLayoutEffect(() => {
    const last = previous.current
    previous.current = clock
    if (
      startedAt === null ||
      document.hidden ||
      last === clock ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    // Only soften a one-second change. Do not roll through missed numbers
    // when switching tabs, loading a saved timer or moving to a break.
    const seconds = (s: string) => Number(s.split(':')[0]) * 60 + Number(s.slice(-2))
    if (seconds(last) - seconds(clock) !== 1 || clock.length !== last.length) return
    Array.from(digits.current!.children).forEach((digit, i) => {
      if (clock[i] !== last[i])
        digit.animate(
          [
            { opacity: 0.58, translate: '0 .045em' },
            { opacity: 1, translate: 'none' },
          ],
          {
            id: 'focus-digit',
            duration: 155,
            easing: 'ease-out',
          },
        )
    })
  }, [clock, startedAt])

  return (
    <div className="ad-clock-face">
      <svg
        aria-hidden="true"
        className="ad-arc"
        viewBox="0 0 400 350"
        fill="none"
        stroke="currentColor"
        strokeWidth="6.3"
        strokeLinecap="round"
      >
        <path className="ad-arc-track" d={arc} pathLength="1" strokeDasharray="1" />
        <path
          ref={path}
          className="ad-arc-progress"
          d={arc}
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={remaining}
        />
      </svg>
      <div
        ref={digits}
        className="ad-counter"
        role="timer"
        tabIndex={-1}
        aria-label={clock}
        data-wide={clock.length > 5 || undefined}
      >
        {Array.from(clock, (digit, i) => (
          <span key={i}>{digit}</span>
        ))}
      </div>
    </div>
  )
}
