import { describe, expect, it } from 'vitest'
import type { City } from '../../src/core/contracts'
import { themeAt } from '../../src/core/theme'

const hanoi = { name: 'Hanoi', latitude: 21.0278, longitude: 105.8342 }
const honolulu = { name: 'Honolulu', latitude: 21.3099, longitude: -157.8581 }
const tromso = { name: 'Tromsø', latitude: 69.6492, longitude: 18.9553 }
const now = Date.parse('2026-03-20T00:00:00Z')

function solar(city: City, time: number) {
  return themeAt({ theme: 'sun', city }, time)
}

describe('theme planning', () => {
  it.each(['system', 'light', 'dark'] as const)(
    'keeps the %s preference independent of location',
    (theme) => {
      expect(themeAt({ theme, city: null }, now)).toEqual({ theme })
      expect(themeAt({ theme, city: hanoi }, now)).toEqual({ theme })
    },
  )

  it('uses the system theme when solar mode has no selected location', () => {
    expect(themeAt({ theme: 'sun', city: null }, now)).toEqual({ theme: 'system' })
  })

  // These UTC fixtures use the pinned solar library for the named coordinates.
  // Both locations have sunrise after sunset in a UTC calendar window.
  it.each([
    {
      city: hanoi,
      firstSunset: '2026-03-20T11:07:37.356Z',
      sunrise: '2026-03-20T23:00:12.732Z',
      nextSunset: '2026-03-21T11:07:56.040Z',
    },
    {
      city: honolulu,
      firstSunset: '2026-03-20T04:42:18.674Z',
      sunrise: '2026-03-20T16:35:12.933Z',
      nextSunset: '2026-03-21T04:42:37.931Z',
    },
  ])('plans the same transition on either side of UTC midnight for $city.name', (fixture) => {
    const { city } = fixture
    const firstSunset = Date.parse(fixture.firstSunset)
    const sunrise = Date.parse(fixture.sunrise)
    const nextSunset = Date.parse(fixture.nextSunset)

    expect(solar(city, firstSunset - 1000)).toEqual({ theme: 'light', next: firstSunset, event: 'sunset' })
    expect(solar(city, firstSunset)).toEqual({ theme: 'dark', next: sunrise, event: 'sunrise' })
    expect(solar(city, sunrise - 1)).toEqual({ theme: 'dark', next: sunrise, event: 'sunrise' })
    expect(solar(city, sunrise)).toEqual({ theme: 'light', next: nextSunset, event: 'sunset' })
    expect(solar(city, Date.parse('2026-03-20T23:59:59.999Z'))).toEqual({
      theme: 'light',
      next: nextSunset,
      event: 'sunset',
    })
    expect(solar(city, Date.parse('2026-03-21T00:00:00.000Z'))).toEqual({
      theme: 'light',
      next: nextSunset,
      event: 'sunset',
    })
    expect(solar(city, nextSunset - 1)).toEqual({ theme: 'light', next: nextSunset, event: 'sunset' })
    expect(solar(city, nextSunset).theme).toBe('dark')
  })

  it('keeps the first sunset when two sunsets fall on the same UTC date', () => {
    const nyc = { name: 'New York', latitude: 40.71, longitude: -74 }
    const sunset = Date.parse('2026-08-11T00:00:33.676Z')
    expect(solar(nyc, Date.parse('2026-08-10T16:00:00Z'))).toEqual({
      theme: 'light',
      next: sunset,
      event: 'sunset',
    })
    expect(solar(nyc, sunset - 1).theme).toBe('light')
    expect(solar(nyc, sunset).theme).toBe('dark')
  })

  it('plans sunrise before sunset when both occur in the same UTC day', () => {
    const sunrise = Date.parse('2026-03-20T04:43:54.429Z')
    const sunset = Date.parse('2026-03-20T17:01:35.845Z')
    expect(solar(tromso, sunrise - 1)).toEqual({ theme: 'dark', next: sunrise, event: 'sunrise' })
    expect(solar(tromso, sunrise)).toEqual({ theme: 'light', next: sunset, event: 'sunset' })
    expect(solar(tromso, sunset - 1)).toEqual({ theme: 'light', next: sunset, event: 'sunset' })
    const after = solar(tromso, sunset)
    expect(after).toMatchObject({ theme: 'dark', event: 'sunrise' })
    expect(after.next).toBeGreaterThan(sunset)
  })

  it.each([
    ['2026-06-21T12:00:00Z', '2026-06-22T00:00:00Z', 'light'],
    ['2026-12-21T12:00:00Z', '2026-12-22T00:00:00Z', 'dark'],
  ])('uses the correct polar theme on %s and schedules a future check', (time, next, theme) => {
    expect(solar(tromso, Date.parse(time))).toEqual({ theme, next: Date.parse(next) })
    expect(solar(tromso, Date.parse(next) - 1)).toEqual({ theme, next: Date.parse(next) })
  })

  it('stays light after the final sunrise before the midnight sun season', () => {
    const sunrise = Date.parse('2026-05-17T22:51:16.356Z')
    const next = Date.parse('2026-05-18T00:00:00Z')
    expect(solar(tromso, sunrise - 1)).toEqual({ theme: 'dark', next: sunrise, event: 'sunrise' })
    expect(solar(tromso, sunrise)).toEqual({ theme: 'light', next })
    expect(solar(tromso, next - 1)).toEqual({ theme: 'light', next })
  })

  it('stays dark after the final sunset before polar night', () => {
    const sunset = Date.parse('2026-11-27T10:41:59.723Z')
    const next = Date.parse('2026-11-28T00:00:00Z')
    expect(solar(tromso, sunset - 1)).toEqual({ theme: 'light', next: sunset, event: 'sunset' })
    expect(solar(tromso, sunset)).toEqual({ theme: 'dark', next })
    expect(solar(tromso, next - 1)).toEqual({ theme: 'dark', next })
  })
})
