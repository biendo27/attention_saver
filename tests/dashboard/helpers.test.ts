import { expect, it } from 'vitest'
import { countdown, greetingPeriod, historyDays, safeUrl } from '../../src/dashboard/helpers'
import type { Timer } from '../../src/core/contracts'

const timer: Timer = {
  id: 'focus',
  phase: 'focus',
  durationMs: 1500000,
  remainingMs: 61000,
  startedAt: 9000,
}

it('computes countdown from the remaining snapshot and clamps delayed or early clocks', () => {
  expect(countdown(timer, 10000)).toBe('01:00')
  expect(countdown(timer, 9999)).toBe('01:01')
  expect(countdown(timer, 90000)).toBe('00:00')
  expect(countdown(timer, 0)).toBe('01:01')
  expect(countdown({ ...timer, startedAt: null }, 100000)).toBe('01:01')
})
it('includes only the current focus segment and rolls across calendar boundaries', () => {
  const start = new Date(2024, 2, 1, 12).getTime()
  const state = {
    day: '2024-03-01',
    timer: { ...timer, startedAt: start },
    focusMs: { '2024-03-01': 1000, '2024-02-29': 4000 },
  }
  const days = historyDays(state, start + 4000)
  expect(days.map((day) => day.ms)).toEqual([5000, 4000, 0, 0, 0, 0, 0])
  expect(historyDays({ ...state, timer: { ...timer, phase: 'break' } }, 13000)[0].ms).toBe(1000)
  expect(historyDays({ ...state, timer: { ...timer, startedAt: null } }, 13000)[0].ms).toBe(1000)
  expect(historyDays(state, start + 90000)[0].ms).toBe(62000)
  const cutoff = new Date(2024, 2, 1, 4).getTime()
  const crossing = historyDays({ ...state, timer: { ...timer, startedAt: cutoff - 30000 } }, cutoff + 10000)
  expect(crossing.slice(0, 2).map((day) => day.ms)).toEqual([11000, 34000])
})
it('allows only absolute web URLs without credentials', () => {
  for (const value of [
    'file:///a',
    'https://',
    'javascript:void(0)',
    'https://user@example.com',
    '//example.com',
    'https://example.com/' + 'a'.repeat(2048),
  ])
    expect(safeUrl(value)).toBe(false)
  for (const value of ['https://example.com/?id=2', 'http://localhost:8080/'])
    expect(safeUrl(value)).toBe(true)
})

it('changes greetings with the local day at 04:00, noon and 17:00', () => {
  expect([0, 3, 4, 11, 12, 16, 17, 23].map(greetingPeriod)).toEqual([
    'evening',
    'evening',
    'morning',
    'morning',
    'afternoon',
    'afternoon',
    'evening',
    'evening',
  ])
})
