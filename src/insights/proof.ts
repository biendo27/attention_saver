import { channelId, facebookHosts, identify, youtubeHosts } from './context'

function href(link: Element, base: URL) {
  const raw = link.getAttribute('href')
  if (!raw) return
  try {
    const parsed = new URL(raw, base)
    if (parsed.origin === base.origin && !parsed.username && !parsed.password) return parsed
  } catch {
    /* A malformed or external link cannot corroborate identity. */
  }
}

// Style changes can retire a SPA's previous header without removing it.
export const proofAttributes = [
  'aria-selected',
  'role',
  'hidden',
  'aria-hidden',
  'inert',
  'href',
  'video-id',
  'page-subtype',
  'content',
  'style',
  'class',
  'id',
]
export function proofChanged(records: MutationRecord[]) {
  return records.some((r) => {
    // Counters in a feed can replace a text node every frame. Identity uses
    // elements and attributes, never the contents of a nonempty text node.
    // Preserve structural edits, :empty transitions and stylesheet changes.
    if (
      r.type === 'childList' &&
      r.addedNodes.length === 1 &&
      r.removedNodes.length === 1 &&
      r.addedNodes[0] instanceof Text &&
      r.addedNodes[0].length &&
      r.removedNodes[0] instanceof Text &&
      r.removedNodes[0].length &&
      r.target instanceof Element &&
      r.target.localName !== 'style'
    )
      return false
    if (r.attributeName !== 'style' && r.attributeName !== 'class') return true
    const el = r.target as Element
    const evidence = 'a[href],h1,[role="dialog"],[role="main"],ytd-watch-flexy,ytd-browse'
    return el.matches(evidence) || !!el.querySelector(evidence)
  })
}
function isVisible(node: Element) {
  if (node.closest('[hidden],[aria-hidden="true"],[inert]')) return false
  if (node.checkVisibility)
    return node.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
      checkOpacity: true,
      checkVisibilityCSS: true,
    })
  const view = node.ownerDocument.defaultView
  if (view) {
    for (let el: Element | null = node; el; el = el.parentElement) {
      const style = view.getComputedStyle(el)
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.visibility === 'collapse' ||
        style.opacity === '0'
      )
        return false
    }
  }
  return true
}
function visible(root: ParentNode, selector: string) {
  return Array.from(root.querySelectorAll(selector)).filter(isVisible)
}

function facebook(url: URL, doc: Document) {
  const area = identify(url).area
  if (!['group', 'profile', 'post'].includes(area)) return
  const dialogs = visible(doc, '[role="dialog"]').filter((d) => !visible(d, '[role="dialog"]').length)
  const roots = dialogs.length ? dialogs : visible(doc, '[role="main"]')
  if (roots.length !== 1) return
  const main = roots[0]
  if (area === 'group' || area === 'profile') {
    if (dialogs.length || !visible(main, 'h1').length) return
    const tabs = visible(main, '[role="tablist"] [role="tab"][aria-selected="true"][href]').filter(
      (a) => !a.closest('[role="feed"],[role="article"]'),
    )
    if (tabs.length !== 1) return
    const selected = href(tabs[0], url)
    if (!selected || identify(selected).area !== area) return
    const id =
      selected.pathname === '/profile.php'
        ? selected.searchParams.get('id')
        : selected.pathname.split('/')[area === 'group' ? 2 : 1]
    if (!id) return
    const scope = area + ':' + id.toLowerCase()
    return identify(selected, scope).page === identify(url, scope).page
      ? identify(url, scope).scope
      : undefined
  }
  if (area !== 'post' || (!dialogs.length && main.querySelector('[role="feed"]'))) return
  // An author, shared card or comment somewhere inside a feed is not a source.
  const outsideComments = (selector: string) =>
    visible(main, selector).filter((a) => !a.closest('[role="article"],[role="feed"],blockquote'))
  const sources = outsideComments('h3 a[href], h2 a[href], [role="heading"] a[href]')
    .map((a) => href(a, url))
    .filter((u): u is URL => !!u && ['group', 'profile'].includes(identify(u).area))
  const source = sources[0]
  if (!source) return
  const kind = identify(source).area
  const id =
    source.pathname === '/profile.php'
      ? source.searchParams.get('id')
      : source.pathname.split('/')[kind === 'group' ? 2 : 1]
  if (!id) return
  const scope = kind + ':' + id.toLowerCase()
  const page = identify(url, scope)
  if (
    !page.verified ||
    !identify(source, scope).verified ||
    sources.some((s) => !identify(s, scope).verified)
  )
    return
  const posts = outsideComments('a[href*="/posts/"], a[href*="/permalink/"]')
    .map((a) => href(a, url))
    .filter(
      (u): u is URL => !!u && !u.searchParams.has('comment_id') && !u.searchParams.has('reply_comment_id'),
    )
  if (posts.length && posts.every((u) => identify(u, scope).page === page.page)) return scope
}

// YouTube may update video-id and the owner link in different renders.
// A recycled link needs independent evidence before it can identify a new video.
function confirmedOwner(doc: Document, url: URL, video: string, scope: string) {
  const objects = doc.querySelectorAll('[itemscope][itemtype$="/VideoObject"]')
  if (objects.length !== 1) return false
  const [object] = objects
  const ids = object.querySelectorAll('meta[itemprop="videoId"]')
  if (ids.length !== 1 || ids[0].getAttribute('content') !== video) return false
  const links = object.querySelectorAll('[itemprop="author"] link[itemprop="url"][href]')
  const author = links.length === 1 && href(links[0], url)
  return !!author && identify(author, scope).area === 'channel' && identify(author, scope).verified
}
const owners = new WeakMap<Element, { video: string; scope: string }>()
function youtube(url: URL, doc: Document) {
  const area = identify(url).area
  if (area !== 'channel' && area !== 'watch') return
  let root: ParentNode
  if (area === 'watch') {
    const watches = visible(doc, 'ytd-watch-flexy[video-id]')
    if (watches.length !== 1 || watches[0].getAttribute('video-id') !== url.searchParams.get('v')) return
    root = watches[0]
  } else {
    const headers = visible(doc, 'ytd-browse[page-subtype="channels"]')
    if (headers.length !== 1) return
    root = headers[0]
  }
  const selector =
    area === 'watch'
      ? 'ytd-watch-metadata #owner a[href], #upload-info ytd-channel-name a[href]'
      : '#channel-header a[href], yt-tab-shape[aria-selected="true"] a[href], [role="tab"][aria-selected="true"][href], yt-page-header-renderer a[href]'
  const candidates = visible(root, selector).flatMap((link) => {
    const source = href(link, url)
    if (!source || identify(source).area !== 'channel') return []
    const id = channelId(source.pathname.split('/').filter(Boolean).at(-1)!)
    return id ? [{ link, scope: 'channel:' + id }] : []
  })
  const scope = candidates[0]?.scope
  if (!scope || candidates.some((c) => c.scope !== scope)) return
  if (area === 'watch') {
    const video = url.searchParams.get('v')!
    for (const { link } of candidates) {
      const last = owners.get(link)
      if (
        last &&
        (last.video === video) !== (last.scope === scope) &&
        !confirmedOwner(doc, url, video, scope)
      )
        return
    }
    for (const { link } of candidates) owners.set(link, { video, scope })
  }
  return identify(url, scope).scope
}

export function pageProof(url: URL, doc: Document) {
  if (facebookHosts.includes(url.hostname)) return facebook(url, doc)
  if (youtubeHosts.includes(url.hostname)) return youtube(url, doc)
}
