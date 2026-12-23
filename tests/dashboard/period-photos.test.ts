import { expect, it } from 'vitest'
import { catalog, slotKey } from '../../src/browser/photo-cache'
import { nextPhotoRefresh, periods, photoSlot } from '../../src/core/photo-period'
import { applyAction, restoreState } from '../../src/core/state'

it('keeps the night across the goal reset and schedules the next local morning', () => {
  const at = (day: number, hour: number) => new Date(2026, 2, day, hour)
  const evening = photoSlot(at(7, 20))
  expect(photoSlot(at(8, 4))).toEqual(evening)
  expect(evening.end).toBe(at(8, 5).getTime())
  expect(nextPhotoRefresh(at(7, 20))).toBe(evening.end)
  expect(nextPhotoRefresh(at(8, 4))).toBe(evening.end)
  expect(nextPhotoRefresh(at(8, 5))).toBe(at(9, 5).getTime())
  expect(photoSlot(at(8, 5)).day).toBe(evening.day + 1)
  expect([5, 11, 17, 20].map((hour) => photoSlot(at(8, hour)).period)).toEqual(periods)
})

it('reuses only the previous week’s cache keys and leaves existing profiles opted out', () => {
  const slots = Array.from({ length: 35 }, (_, day) => periods.map((period) => slotKey(day, period))).flat()
  expect(new Set(slots).size).toBe(28)
  const saved = restoreState(undefined, Date.now())
  expect(saved.onlinePhotos).toBeFalsy()
  const enabled = applyAction(saved, { type: 'online-photos', enabled: true }, Date.now())
  expect(enabled.prefs).toEqual(saved.prefs)
  expect(restoreState(enabled, Date.now()).onlinePhotos).toBe(true)
  expect(
    applyAction(enabled, { type: 'preferences', patch: { showPhoto: false } }, Date.now()).onlinePhotos,
  ).toBe(false)
})

it('keeps the original scene on pause, restore and resume across noon', () => {
  const start = new Date(2026, 2, 7, 10, 58).getTime()
  const base = restoreState(undefined, start)
  const state = applyAction(
    { ...base, onlinePhotos: true },
    { type: 'goal', day: base.day, expectedId: null, text: 'Read', url: '' },
    start,
  )
  const running = applyAction(state, { type: 'start', requestId: 'first', goalId: state.goal!.id }, start)
  const timerId = running.timer!.id
  const paused = applyAction(running, { type: 'pause', timerId }, start + 60000)
  const later = start + 300000
  const reopened = restoreState(paused, later)
  expect(reopened.timer?.photoAt).toBe(start)
  const resumed = applyAction(reopened, { type: 'resume', timerId }, later)
  expect(resumed.timer?.startedAt).toBe(later)
  expect(resumed.timer?.photoAt).toBe(start)
})

it('rejects missing periods, duplicate IDs, nonnumeric paths and empty credits', () => {
  const rows = Object.fromEntries(
    periods.map((p, i) => [
      p,
      Array.from({ length: 7 }, (_, j) => ({
        id: i * 7 + j + 1,
        credit: 'Artist',
        caption: { en: 'Lake', vi: 'Hồ' },
      })),
    ]),
  )
  expect(catalog(rows)).toEqual(rows)
  expect(() => catalog({ ...rows, night: [] })).toThrow()
  for (const patch of [{ id: 2 }, { id: '../file' }, { credit: ' ' }, { caption: { en: 'Lake' } }]) {
    expect(() =>
      catalog({ ...rows, morning: [{ ...rows.morning[0], ...patch }, ...rows.morning.slice(1)] }),
    ).toThrow()
  }
})
