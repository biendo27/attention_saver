import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { findCities, getWeather, requestForecastAccess } from '../../src/browser/weather'

const lookupPermission = { origins: ['https://geocoding-api.open-meteo.com/*'] }
const forecastPermission = { origins: ['https://api.open-meteo.com/*'] }
const city = { name: 'Hanoi', latitude: 21, longitude: 105 }
const permissions = { request: vi.fn(), contains: vi.fn() }
const network = vi.fn()
const conditions = { current: { temperature_2m: 20, weather_code: 2, is_day: 0 } }

beforeEach(() => {
  const cache = {}
  const session = {
    get: async () => cache,
    set: async (patch: object) => Object.assign(cache, patch),
  }
  permissions.request.mockResolvedValue(true)
  permissions.contains.mockResolvedValue(true)
  vi.stubGlobal('chrome', { permissions, storage: { session } })
  vi.stubGlobal('fetch', network)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  vi.useRealTimers()
})

it('asks only for geocoding on submission and sends only the city query', async () => {
  network.mockResolvedValue(
    Response.json({
      results: [
        { ...city, admin1: 'Hanoi', country: 'Vietnam' },
        { ...city, longitude: 190 },
      ],
    }),
  )
  const pending = findCities(' Hà Nội & City ')
  expect(permissions.request).toHaveBeenCalledWith(lookupPermission)
  expect(await pending).toEqual([{ ...city, name: 'Hanoi, Vietnam' }])
  const [url, options] = network.mock.calls[0]
  expect(url.origin + url.pathname).toBe('https://geocoding-api.open-meteo.com/v1/search')
  expect([...url.searchParams]).toEqual([['name', 'Hà Nội & City']])
  expect(options).toMatchObject({ credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
  expect(options.signal).toBeDefined()
})

it('makes no request for empty searches or denied access', async () => {
  expect(await findCities('  ')).toEqual([])
  expect(permissions.request).not.toHaveBeenCalled()
  permissions.request.mockResolvedValue(false)
  await expect(findCities('Hanoi')).rejects.toThrow()
  expect(network).not.toHaveBeenCalled()
})

it('requests only the forecast host on a separate gesture and handles denial or errors', async () => {
  permissions.request.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('unavailable'))
  const denied = requestForecastAccess()
  expect(permissions.request).toHaveBeenCalledWith(forecastPermission)
  expect(await denied).toBe(false)
  expect(await requestForecastAccess()).toBe(false)
  expect(await requestForecastAccess()).toBe(true)
  expect(network).not.toHaveBeenCalled()
})

it('expires each city independently and respects revocation even on cache hits', async () => {
  vi.useFakeTimers()
  network.mockImplementation(async () => Response.json(conditions))
  expect(await getWeather(city)).toEqual({
    temperatureC: 20,
    code: 2,
    isDay: false,
    updatedAt: Date.now(),
    stale: false,
  })
  expect(permissions.contains).toHaveBeenCalledWith(forecastPermission)
  const url = network.mock.calls[0][0]
  expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast')
  expect(Object.fromEntries(url.searchParams)).toEqual({
    latitude: '21',
    longitude: '105',
    current: 'temperature_2m,weather_code,is_day',
  })
  vi.advanceTimersByTime(19 * 60_000)
  await getWeather(city)
  expect(network).toHaveBeenCalledTimes(1)
  await getWeather({ ...city, latitude: 22 })
  vi.advanceTimersByTime(60_000)
  await getWeather(city)
  expect(network).toHaveBeenCalledTimes(3)
  permissions.contains.mockResolvedValue(false)
  await expect(getWeather(city)).rejects.toThrow()
  expect(network).toHaveBeenCalledTimes(3)
  expect(permissions.request).not.toHaveBeenCalled()
})

it('allows retry after an HTTP error or malformed data', async () => {
  network
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ current: { temperature_2m: null } }))
    .mockResolvedValueOnce(Response.json(conditions))
  await expect(getWeather(city)).rejects.toThrow()
  await expect(getWeather(city)).rejects.toThrow()
  await expect(getWeather(city)).resolves.toMatchObject({ temperatureC: 20 })
})

it('retains the original update time and falls back only for the same coordinates', async () => {
  vi.useFakeTimers()
  network.mockResolvedValueOnce(Response.json(conditions)).mockRejectedValue(new Error('offline'))
  const first = await getWeather(city)
  vi.advanceTimersByTime(19 * 60_000)
  expect(await getWeather(city)).toEqual(first)
  vi.advanceTimersByTime(2 * 60_000)
  expect(await getWeather(city)).toEqual({ ...first, stale: true })
  await expect(getWeather({ ...city, longitude: 110 })).rejects.toThrow('offline')
  permissions.contains.mockResolvedValueOnce(true).mockResolvedValue(false)
  await expect(getWeather(city)).rejects.toThrow('Weather unavailable')
})

it('discards a forecast if permission is lost during the request', async () => {
  network.mockResolvedValueOnce(Response.json(conditions))
  permissions.contains.mockResolvedValueOnce(true).mockResolvedValueOnce(false)
  await expect(getWeather(city)).rejects.toThrow('Weather unavailable')
  network.mockRejectedValueOnce(new Error('offline'))
  await expect(getWeather(city)).rejects.toThrow('offline')
})
