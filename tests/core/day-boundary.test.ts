// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { watchDay } from '../../src/browser/day-boundary'

afterEach(() => vi.useRealTimers())

it('refreshes open pages at local 04:00 even when the extension alarm is late', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 20, 3, 58, 59, 800))
  const read = vi.fn(async () => true)
  const stop = watchDay(read)
  vi.advanceTimersByTime(60199)
  expect(read).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(read).toHaveBeenCalledOnce()
  vi.advanceTimersByTime(60_000)
  expect(read).toHaveBeenCalledOnce()
  vi.setSystemTime(new Date(2026, 11, 21, 8, 24))
  vi.advanceTimersByTime(60_000)
  expect(read).toHaveBeenCalledTimes(2)
  stop()
  expect(vi.getTimerCount()).toBe(0)
})

it('retries a failed rollover read without relying on a focus event', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 20, 3, 59, 59))
  const read = vi.fn(async () => true).mockResolvedValueOnce(false)
  const stop = watchDay(read)
  await vi.advanceTimersByTimeAsync(1000)
  expect(read).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(60_000)
  expect(read).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(read).toHaveBeenCalledTimes(2)
  stop()
})
