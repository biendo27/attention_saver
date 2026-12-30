import type { PageContext } from './types'

export const facebookHosts = ['facebook.com', 'www.facebook.com', 'web.facebook.com', 'm.facebook.com']
export const youtubeHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com']
const reserved = new Set([
  'groups',
  'feed',
  'feeds',
  'discover',
  'join',
  'create',
  'search',
  'watch',
  'marketplace',
  'events',
  'friends',
  'login',
  'logout',
  'notifications',
  'messages',
  'settings',
  'reels',
  'reel',
  'share',
  'shares',
  'stories',
  'video',
  'videos',
  'photo',
  'photos',
  'pages',
  'gaming',
  'saved',
  'help',
  'permalink.php',
  'story.php',
  'profile.php',
  'me',
  'people',
  'hashtag',
  'policies',
  'privacy',
  'business',
  'ads',
  'plugins',
  'redirect',
  'l.php',
  'checkpoint',
])
const fbName = /^[a-z0-9][a-z0-9.\-]{0,79}$/i
const number = /^\d{1,22}$/
const postId = /^(?:\d{1,22}|pfbid[A-Za-z0-9]{10,100})$/
// Only handles fold case. Channel IDs and video IDs remain byte-exact.
export function channelId(raw: string) {
  if (!raw) return
  if (/^UC[\w-]{22}$/.test(raw)) return raw
  if (!raw.startsWith('@')) return
  try {
    const id = decodeURIComponent(raw).toLowerCase().normalize('NFC')
    if (/^@[\p{L}\p{N}][\p{L}\p{N}\p{M}._·-]{1,28}[\p{L}\p{N}\p{M}]$/u.test(id)) return id
  } catch {
    /* Invalid percent encoding is not an identity. */
  }
}
const videoId = /^[\w-]{11}$/
function safeName(name: string) {
  return fbName.test(name) && !name.includes('..') && !reserved.has(name.toLowerCase())
}
export function siteKey(host: string) {
  const lower = host.toLowerCase().replace(/\.$/, '')
  if (facebookHosts.includes(lower)) return 'facebook.com'
  if (youtubeHosts.includes(lower)) return 'youtube.com'
  return lower.replace(/^www\./, '')
}
export function domain(input: string) {
  const s = input.trim().toLowerCase().replace(/\.$/, '')
  if (!s || s.length > 253 || /[\s\\/:?#@%*\[\]]/u.test(s)) return ''
  try {
    const host = new URL('https://' + s).hostname
    return host.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) ? host : ''
  } catch {
    return ''
  }
}
export function eligible(url: URL) {
  return (
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    !url.username &&
    !url.password &&
    !!domain(url.hostname) &&
    url.hostname !== 'chromewebstore.google.com' &&
    !(url.hostname === 'chrome.google.com' && url.pathname.startsWith('/webstore'))
  )
}
export function matchesHost(host: string, site: string) {
  return host === site || host.endsWith('.' + site)
}
export function allowed(
  host: string,
  config: { enabled: boolean; mode: 'all' | 'selected'; include: string[]; exclude: string[] },
) {
  host = host.toLowerCase().replace(/\.$/, '')
  return (
    config.enabled &&
    !config.exclude.some((s) => matchesHost(host, s)) &&
    (config.mode === 'all' || config.include.some((s) => matchesHost(host, s)))
  )
}

export function facebookClip(url: URL) {
  if (!facebookHosts.includes(url.hostname) || url.username || url.password) return
  const path = url.pathname.replace(/\/$/, '')
  const ids = url.searchParams.getAll('v')
  if (path === '/watch' || path === '/video.php')
    return ids.length === 1 && number.test(ids[0]) ? ids[0] : undefined
  const match = /^\/(?:(?:reels?|videos)|([^/]+)\/videos)\/(\d{1,22})$/.exec(path)
  if (!match || (match[1] && !safeName(match[1]))) return
  if (ids.length && (ids.length !== 1 || ids[0] !== match[2])) return
  return match[2]
}

function videoScope(proof?: string) {
  if (typeof proof !== 'string') return false
  const [kind, id, extra] = proof.split(':')
  if (extra !== undefined || !id || id !== id.toLowerCase() || !safeName(id) || id.endsWith('.php'))
    return false
  return kind === 'group' || (kind === 'profile' && (!/^\d+$/.test(id) || number.test(id)))
}

// A content script supplies only corroborating IDs, never a path to persist.
// The worker rebuilds the page from the browser's current URL.
export function identify(url: URL, proof?: string, via?: string, clipId?: string): PageContext {
  const site = siteKey(url.hostname)
  const area = (area: PageContext['area'], page?: string): PageContext => ({
    site,
    area,
    verified: false,
    ...(page ? { page } : {}),
  })
  const verified = (kind: PageContext['area'], scope: string, page: string): PageContext =>
    proof === scope ? { site, area: kind, scope, page, verified: true } : area(kind)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const [, first, second, third, fourth] = path.split('/')
  const len = path.split('/').length - 1
  if (facebookHosts.includes(url.hostname)) {
    const feed = path === '/' || path === '/home.php' || first === 'feeds'
    if (
      typeof clipId === 'string' &&
      number.test(clipId) &&
      via === undefined &&
      videoScope(proof) &&
      (feed ||
        facebookClip(url) === clipId ||
        (['/watch', '/videos', '/reels'].includes(path) && !url.searchParams.has('v')))
    ) {
      const reels = first === 'reel' || first === 'reels'
      const owner = path.match(/^\/([^/]+)\/videos\//)
      if (!owner || proof === 'profile:' + owner[1].toLowerCase())
        return {
          site,
          area: feed ? 'feed' : reels ? 'reels' : 'videos',
          ...(path === '/' ? { page: '/' } : {}),
          ...(reels && second ? { page: '/reel/' + clipId } : {}),
          scope: proof,
          clip: clipId,
          verified: true,
        }
    }
    if (feed) return area('feed', path === '/' ? '/' : undefined)
    if (first === 'reel' || first === 'reels') {
      const clip = len === 2 && number.test(second) ? '/reel/' + second : undefined
      // A handoff from a source page requires its canonical path.
      if (clip && proof && via?.startsWith('/') && via.length <= 220) {
        const source = identify(new URL('https://www.facebook.com' + via), proof)
        if (source.verified && source.page === via && source.scope === proof)
          return { ...verified('reels', proof, clip), via }
      }
      return area('reels', clip)
    }
    if (['watch', 'videos', 'video'].includes(first)) return area('videos')
    if (first === 'messages') return area('messages')
    if (first === 'search') return area('search')
    if (first === 'groups') {
      if (third === 'user' || third === 'members') return area('member')
      if (!second || !safeName(second)) return area('groups')
      const id = second.toLowerCase()
      if (len === 2) return verified('group', 'group:' + id, '/groups/' + id)
      if (len === 4 && ['posts', 'permalink'].includes(third) && postId.test(fourth))
        return verified('post', 'group:' + id, '/groups/' + id + '/posts/' + fourth)
      return area('groups')
    }
    if (path === '/profile.php') {
      const ids = url.searchParams.getAll('id')
      if (ids.length === 1 && number.test(ids[0]))
        return verified('profile', 'profile:' + ids[0], '/profile.php?id=' + ids[0])
    }
    if (safeName(first)) {
      const id = first.toLowerCase()
      if (len === 1) return verified('profile', 'profile:' + id, '/' + id)
      if (len === 3 && second === 'posts' && postId.test(third))
        return verified('post', 'profile:' + id, '/' + id + '/posts/' + third)
    }
    return area('page')
  }
  if (youtubeHosts.includes(url.hostname)) {
    if (path === '/') return area('home', '/')
    if (first === 'shorts')
      return area('shorts', len === 2 && videoId.test(second) ? '/shorts/' + second : undefined)
    if (first === 'results') return area('search')
    if (path === '/watch') {
      const ids = url.searchParams.getAll('v')
      if (ids.length !== 1 || !videoId.test(ids[0])) return area('watch')
      const page = '/watch?v=' + ids[0]
      return proof?.startsWith('channel:') && channelId(proof.slice(8)) === proof.slice(8)
        ? verified('watch', proof, page)
        : area('watch', page)
    }
    const id = channelId(first === 'channel' ? second : first)
    if (
      id &&
      ((len === 1 && id.startsWith('@')) || (len === 2 && first === 'channel' && id.startsWith('UC')))
    )
      return verified('channel', 'channel:' + id, (first === 'channel' ? '/channel/' : '/') + id)
  }
  return path === '/' ? area('home', url.href === 'https://' + site + '/' ? '/' : undefined) : area('page')
}

export function reopen(context: PageContext) {
  if (!context.page || domain(context.site) !== context.site) return
  const host = ['facebook.com', 'youtube.com'].includes(context.site) ? 'www.' + context.site : context.site
  const url = new URL('https://' + host + context.page)
  const check = identify(url, context.scope)
  if (
    url.hostname === host &&
    check.page === context.page &&
    check.site === context.site &&
    check.area === context.area
  )
    return url.href
}

export function samePage(a: PageContext, b: PageContext) {
  return (
    a.site === b.site &&
    a.area === b.area &&
    a.page === b.page &&
    a.via === b.via &&
    a.clip === b.clip &&
    a.scope === b.scope &&
    a.verified === b.verified
  )
}
