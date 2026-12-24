import type { City, DashboardProps } from '../core/contracts'
import { forecastOrigin, lookupOrigin } from '../core/protocol'

export async function requestForecastAccess() {
  try {
    return await chrome.permissions.request({ origins: [forecastOrigin] })
  } catch {
    return false
  }
}

const lifetime = 20 * 60_000

async function request(url: URL) {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
  })
  if (!response.ok) throw new Error('Weather service unavailable')
  return response.json()
}

function validCoordinates({ latitude, longitude }: City) {
  return (
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  )
}

export async function findCities(query: string): Promise<City[]> {
  if (!query.trim()) return []
  if (!(await chrome.permissions.request({ origins: [lookupOrigin] }))) {
    throw new Error('Weather access denied')
  }
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search')
  url.searchParams.set('name', query.trim())
  const { results = [] } = await request(url)
  if (!Array.isArray(results)) throw new Error('Invalid search response')
  return results.flatMap((place) => {
    if (!place || typeof place.name !== 'string' || !place.name.trim() || !validCoordinates(place)) return []
    const labels = [place.name, place.admin1, place.country].filter((s) => typeof s === 'string' && s.trim())
    return [{ name: [...new Set(labels)].join(', '), latitude: place.latitude, longitude: place.longitude }]
  })
}

type Weather = Awaited<ReturnType<DashboardProps['getWeather']>>
type Cached = { time: number; data: Omit<Weather, 'stale' | 'updatedAt'> }

async function checkAccess() {
  if (!(await chrome.permissions.contains({ origins: [forecastOrigin] })))
    throw new Error('Weather unavailable')
}

function validCache(cached: Cached | undefined): cached is Cached {
  return (
    !!cached &&
    Number.isFinite(cached.time) &&
    cached.time > 0 &&
    cached.time <= Date.now() &&
    Number.isFinite(cached.data?.temperatureC) &&
    Number.isInteger(cached.data.code) &&
    typeof cached.data.isDay === 'boolean'
  )
}

export async function getWeather(city: City): Promise<Weather> {
  if (!validCoordinates(city)) throw new Error('Weather unavailable')
  await checkAccess()
  const { latitude, longitude } = city
  const key = `weather:${latitude},${longitude}`
  const stored = await chrome.storage.session.get(key).catch(() => ({}))
  const cached = (stored as Record<string, Cached>)[key]
  if (validCache(cached) && Date.now() - cached.time < lifetime) {
    await checkAccess()
    return { ...cached.data, updatedAt: cached.time, stale: false }
  }
  if (typeof document !== 'undefined' && document.hidden) throw new Error('Hidden tab')
  let data: Cached['data']
  try {
    data = await forecast(latitude, longitude)
  } catch (error) {
    if (!validCache(cached)) throw error
    await checkAccess()
    return { ...cached.data, updatedAt: cached.time, stale: true }
  }
  await checkAccess()
  const updatedAt = Date.now()
  // A full session cache should not prevent displaying fresh conditions.
  await chrome.storage.session.set({ [key]: { time: updatedAt, data } }).catch(() => {})
  return { ...data, updatedAt, stale: false }
}

async function forecast(latitude: number, longitude: number) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,weather_code,is_day',
  }).toString()
  const { current } = await request(url)
  if (
    !Number.isFinite(current?.temperature_2m) ||
    !Number.isInteger(current.weather_code) ||
    ![0, 1].includes(current.is_day)
  )
    throw new Error('Invalid weather response')
  return {
    temperatureC: current.temperature_2m,
    code: current.weather_code,
    isDay: current.is_day === 1,
  }
}
