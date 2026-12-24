// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { restoreState } from '../../src/core/state-restore'
import { advance } from '../../src/core/state-clock'
import { useDashboardTime, useCountdownTime } from '../../src/dashboard/session-clock'
import type { Timer } from '../../src/core/contracts'
import { countdown } from '../../src/dashboard/helpers'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const start = new Date(2026, 5, 10, 12).getTime()
const timer: Timer = { id: 'focus', phase: 'focus', durationMs: 3000, remainingMs: 3000, startedAt: start }
const initial = restoreState({ timer }, start)
const refresh = vi.fn(async () => advance(initial, Date.now()))
const rendered = vi.fn()
const el = document.createElement('div')
let root: ReturnType<typeof createRoot>
function Clock({ value }: { value: Timer }) {
  return countdown(value, useCountdownTime(value))
}
function View({ value = timer }: { value?: Timer }) {
  rendered(useDashboardTime({ ...initial, timer: value }, refresh))
  return <Clock value={value} />
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(start)
  root = createRoot(el)
})
afterEach(() => {
  act(() => root.unmount())
  vi.restoreAllMocks()
  vi.clearAllMocks()
  vi.useRealTimers()
})
it('updates only the clock each second and coalesces simultaneous wake signals', async () => {
  act(() => root.render(<View />))
  const count = rendered.mock.calls.length
  act(() => {
    vi.advanceTimersByTime(2000)
  })
  expect(el.textContent).toBe('00:01')
  expect(rendered).toHaveBeenCalledTimes(count)
  await act(async () => {
    vi.advanceTimersByTime(1000)
    window.dispatchEvent(new Event('pageshow'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(refresh).toHaveBeenCalledTimes(1)
})
it('cancels an old deadline on pause and recovers once after sleeping past the break', async () => {
  act(() => root.render(<View />))
  act(() => root.render(<View value={{ ...timer, startedAt: null }} />))
  act(() => {
    vi.advanceTimersByTime(5000)
  })
  expect(refresh).not.toHaveBeenCalled()
  const visibility = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => root.render(<View />))
  vi.setSystemTime(start + 3600000)
  act(() => {
    window.dispatchEvent(new Event('pageshow'))
  })
  expect(refresh).not.toHaveBeenCalled()
  visibility.mockReturnValue(false)
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
  expect(refresh).toHaveBeenCalledTimes(1)
  expect(await refresh.mock.results[0].value).toMatchObject({ timer: null, focusMs: { [initial.day]: 3000 } })
})
it('bounds automatic retries and allows a later explicit wake', async () => {
  for (let i = 0; i < 4; i++) refresh.mockRejectedValueOnce(new Error('worker restarting'))
  act(() => root.render(<View />))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60000)
  })
  expect(refresh).toHaveBeenCalledTimes(4)
  await act(async () => {
    window.dispatchEvent(new Event('pageshow'))
  })
  expect(refresh).toHaveBeenCalledTimes(5)
})

it('rechecks a read that returned a pre-deadline snapshot', async () => {
  refresh.mockResolvedValueOnce(initial)
  act(() => root.render(<View />))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000)
  })
  expect(refresh).toHaveBeenCalledTimes(2)
})

it('updates focused minutes independently of wall clock minutes', () => {
  const value = { ...timer, startedAt: start - 55000, remainingMs: 120000, durationMs: 120000 }
  act(() => root.render(<View value={value} />))
  act(() => {
    vi.advanceTimersByTime(5000)
  })
  expect(rendered).toHaveBeenLastCalledWith(start + 5000)
  expect(refresh).not.toHaveBeenCalled()
})
