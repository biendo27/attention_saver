import { facebookClip, facebookHosts } from './context'
import { isVisible } from './proof'
import { address } from './source-address'
import { displayName } from './source-names'

const article = 'article,[role=article]'
const heading = 'h1,h2,h3,[role=heading]'
const unrelated =
  'blockquote,figcaption,p,[role=complementary],[role=comment],form,[contenteditable=true],[data-ad-preview=message],[data-ad-comet-preview=message],[data-pagelet*="Comment"]'
const marker = '[data-video-id],[data-reel-id],[data-videoid]'

// Never climb from a feed item to a page header or from a Reel to the next player.
function playerRoot(video: HTMLVideoElement, dedicated: boolean) {
  if (video.closest(unrelated)) return
  const post = video.closest(article)
  if (post) {
    if (!post.parentElement?.closest(article) && post.querySelectorAll('video').length === 1) return post
    return
  }
  if (!dedicated) return
  for (let el = video.parentElement; el; el = el.parentElement) {
    if (el.matches('body,[role=feed]') || el.querySelectorAll('video').length !== 1) return
    if (el.querySelector(heading)) return el
    if (el.matches('main,[role=main],[role=dialog]')) return
  }
}

function localLink(link: Element, url: URL) {
  const raw = link.getAttribute('href') ?? ''
  if (!/^(?:https?:\/\/[^/]+)?\//i.test(raw) || /[\\\s]/.test(raw)) return
  let target: URL
  try {
    target = new URL(raw, url)
  } catch {
    return
  }
  if (target.origin !== url.origin || target.username || target.password) return
  if (!target.searchParams.has('comment_id') && !target.searchParams.has('reply_comment_id')) return target
}

function owner(root: Element, links: HTMLElement[], url: URL) {
  let row: Element | undefined
  const sources = new Map<string, { scope: string; author: HTMLElement }>()
  for (const link of links) {
    const title = link.closest(heading)
    if (!title || !root.contains(title)) continue
    if (row && row !== title) return
    row = title
    const target = localLink(link, url)
    const page = target && address(target)
    if (!page?.scope || !['group', 'profile'].includes(page.area)) return
    const previous = sources.get(page.area)
    if (previous && previous.scope !== page.scope) return
    sources.set(page.area, { scope: page.scope, author: link })
  }
  // A group post can also name its member in the same author row.
  return sources.get('group') ?? sources.get('profile')
}

function matchesOwner(target: URL, scope: string) {
  const handle = /^\/([^/]+)\/videos\//.exec(target.pathname)?.[1]
  return !handle || scope === 'profile:' + handle.toLowerCase()
}

export function videoSource(video: HTMLVideoElement, url: URL) {
  if (!facebookHosts.includes(url.hostname)) return
  const current = facebookClip(url)
  if (
    !current &&
    (/^\/(?:reels?|watch|videos?|video\.php|[^/]+\/videos)\/.+/.test(url.pathname) ||
      url.searchParams.has('v'))
  )
    return
  const root = playerRoot(video, !!current || /^\/(?:watch|videos|reels)\/?$/.test(url.pathname))
  if (!root) return
  const post = video.closest(article)
  const dialog = video.closest('[role=dialog]')
  const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('a[href]')).filter((link) => {
    if (link.closest(article) !== post || link.closest('[role=dialog]') !== dialog || link.closest(unrelated))
      return false
    // A preloaded neighbor may already have a heading but no video element yet.
    const player = link.closest(marker)
    return (!player || player.contains(video)) && isVisible(link)
  })
  const source = owner(root, links, url)
  if (!source || !matchesOwner(url, source.scope)) return

  let clip = current
  let marked = false
  for (let el = video.closest(marker); el; el = el.parentElement?.closest(marker) ?? null) {
    if (el !== video && el.querySelectorAll('video').length !== 1) return
    for (const key of ['data-video-id', 'data-reel-id', 'data-videoid']) {
      const id = el.getAttribute(key)
      if (id === null) continue
      if (!/^\d{1,22}$/.test(id) || (clip && id !== clip)) return
      clip = id
      marked = true
    }
  }

  let ownerBound = /^\/[^/]+\/videos\//.test(url.pathname)
  let linked = false
  let wrapped = false
  for (const link of links) {
    if (
      !link.contains(video) &&
      !/\/(?:reels?|videos?|video\.php|watch)(?:[/?#]|$)/.test(link.getAttribute('href')!)
    )
      continue
    const target = localLink(link, url)
    const id = target && facebookClip(target)
    if (!id || (clip && id !== clip) || !matchesOwner(target, source.scope)) return
    clip = id
    linked = true
    ownerBound ||= /^\/[^/]+\/videos\//.test(target.pathname)
    wrapped ||= link.contains(video)
  }
  // A timestamp alone can refer to a shared clip in the post body.
  if (!clip || (!current && !linked) || (!marked && !wrapped && !(current && linked))) return
  const { author } = source
  return {
    ...source,
    clip,
    root,
    ownerBound,
    sourceName: displayName(author.innerText ?? author.textContent),
  }
}
