import { channelId, identify, reopen } from './context'
import type { PageContext, Rule, Settings } from './types'

export type Target = Pick<Rule, 'site' | 'kind' | 'value'>

// A canonical address can identify a rule to edit or reopen. It never serves as
// evidence for measurement or for relaxing a filter on a live tab.
export function address(url: URL) {
  const route = identify(url)
  const [, first, second] = url.pathname.split('/')
  let scope: string | undefined
  if (route.site === 'facebook.com') {
    if (route.area === 'group' || (route.area === 'post' && first === 'groups'))
      scope = 'group:' + second.toLowerCase()
    else if (route.area === 'profile' || route.area === 'post')
      scope = 'profile:' + (first === 'profile.php' ? url.searchParams.get('id') : first.toLowerCase())
  } else if (route.site === 'youtube.com' && route.area === 'channel') {
    scope = 'channel:' + channelId(first === 'channel' ? second : first)
  }
  return scope ? identify(url, scope) : route
}

function scopePath(scope: string) {
  const [kind, id, extra] = scope.split(':')
  if (!id || extra !== undefined) return
  if (kind === 'group') return '/groups/' + id
  if (kind === 'profile') return /^\d+$/.test(id) ? '/profile.php?id=' + id : '/' + id
  if (kind === 'channel') return (id.startsWith('@') ? '/' : '/channel/') + id
}

export function targetPage(target: Target): PageContext | undefined {
  if (typeof target.value !== 'string' || target.value.length > 220) return
  const path =
    target.kind === 'page' ? target.value : target.kind === 'scope' ? scopePath(target.value) : undefined
  if (!path || !path.startsWith('/') || path.startsWith('//')) return
  try {
    const url = new URL('https://' + target.site + path)
    if (url.hostname !== target.site || url.username || url.password || url.port) return
    const page = address(url)
    if (target.kind === 'scope' ? page.scope === target.value : page.page === target.value) return page
  } catch {
    // An incomplete address in the editor has no destination yet.
  }
}

export function targetScope(target: Target) {
  return target.kind === 'scope' ? target.value : targetPage(target)?.scope
}

export function savedScopes(settings: Settings) {
  const scopes = new Set<string>()
  if (settings.rememberNames !== false) {
    for (const rule of settings.rules) {
      const scope = targetScope(rule)
      if (scope) scopes.add(scope)
    }
  }
  return scopes
}

export function targetLink(target: Target) {
  const page = targetPage(target)
  if (page && (page.site === 'facebook.com' || page.site === 'youtube.com')) return reopen(page)
}

export function parseSource(input: string) {
  const text = input.trim()
  if (!text || /[\\\s]/u.test(text)) return
  try {
    // Continue accepting keys copied from an older version, without requiring one.
    const path = scopePath(text)
    if (path && /[/?#]/.test(text)) return
    const value = path
      ? (text.startsWith('channel:') ? 'youtube.com' : 'facebook.com') + path
      : text.startsWith('@')
        ? 'youtube.com/' + text
        : text
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value)
    if (url.username || url.password || url.port) return
    const page = address(url)
    if (!page.scope || !['group', 'profile', 'channel'].includes(page.area)) return
    return { site: page.site, kind: 'scope' as const, value: page.scope }
  } catch {
    return
  }
}
