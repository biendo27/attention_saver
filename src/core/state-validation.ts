import type { Preferences, QuickLink, Quotes, SitePreference, Task } from './contracts'

export function check(valid: unknown, message = 'Invalid input'): asserts valid {
  if (!valid) throw new Error(message)
}

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function only(value: unknown, keys: string[]) {
  check(record(value) && Object.keys(value).every((key) => keys.includes(key)))
}

export function string(value: unknown, max: number, empty = false): asserts value is string {
  check(typeof value === 'string' && value.length <= max && (empty || value.trim()))
}

export function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

export function url(value: unknown, optional = false): asserts value is string {
  if (optional && value === '') return
  string(value, 2048)
  check(/^https?:\/\/[^/\\\s]/i.test(value) && !/[\x00-\x1f\\]/.test(value))
  const parsed = new URL(value)
  check(!parsed.username && !parsed.password)
}

export function task(value: unknown): asserts value is Task {
  only(value, ['id', 'text', 'done'])
  check(record(value) && typeof value.done === 'boolean')
  string(value.id, 128)
  string(value.text, 300)
}

export function link(value: unknown): asserts value is QuickLink {
  only(value, ['id', 'title', 'url'])
  check(record(value))
  string(value.id, 128)
  string(value.title, 80)
  url(value.url)
}

export function quotes(value: unknown): asserts value is Quotes {
  only(value, ['builtIn', 'lists'])
  check(record(value) && typeof value.builtIn === 'boolean')
  check(Array.isArray(value.lists) && value.lists.length <= 50)
  const ids = new Set<string>()
  let count = 0
  for (const list of value.lists) {
    only(list, ['id', 'name', 'enabled', 'quotes'])
    string(list.id, 128)
    check(!ids.has(list.id))
    ids.add(list.id)
    string(list.name, 80)
    check(typeof list.enabled === 'boolean' && Array.isArray(list.quotes))
    count += list.quotes.length
    check(count <= 2000)
    for (const quote of list.quotes) {
      only(quote, ['text', 'author'])
      string(quote.text, 500)
      string(quote.author, 120, true)
    }
  }
}

export function preferences(current: Preferences, patch: unknown): Preferences {
  check(record(patch))
  only(patch, Object.keys(current))
  for (const [key, value] of Object.entries(patch)) {
    switch (key) {
      case 'name':
        string(value, 60, true)
        break
      case 'focusMinutes':
        check(integer(value, 1, 180))
        break
      case 'breakMinutes':
        check(integer(value, 1, 60))
        break
      case 'theme':
        check(value === 'system' || value === 'dark' || value === 'light' || value === 'sun')
        break
      case 'city':
        if (value === null) break
        only(value, ['name', 'latitude', 'longitude'])
        check(record(value))
        string(value.name, 300)
        check(typeof value.latitude === 'number' && Math.abs(value.latitude) <= 90)
        check(typeof value.longitude === 'number' && Math.abs(value.longitude) <= 180)
        break
      default:
        check(typeof value === 'boolean')
    }
  }
  return { ...current, ...patch }
}

export function site(current: SitePreference, patch: unknown): SitePreference {
  check(record(patch))
  only(patch, Object.keys(current))
  for (const [key, value] of Object.entries(patch)) {
    switch (key) {
      case 'enabled':
        check(typeof value === 'boolean')
        break
      case 'theme':
        check(value === 'system' || value === 'dark' || value === 'light')
        break
      case 'snoozedUntil':
        check(integer(value))
        break
      case 'regions':
        only(value, Object.keys(current.regions))
        check(record(value) && Object.values(value).every((flag) => typeof flag === 'boolean'))
        break
    }
  }
  return {
    ...current,
    ...patch,
    regions: { ...current.regions, ...(patch.regions as Record<string, boolean>) },
  }
}
