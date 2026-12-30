import { displayName } from './source-names'
import type { PageContext } from './types'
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

// Watch the identified name row without rescanning the feed on every button update.
const profileNames = new WeakMap<Document, Element>()
function inProfileName(node: Node) {
  return node.ownerDocument && profileNames.get(node.ownerDocument)?.contains(node)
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
    if (inProfileName(r.target)) return true
    // Only text that can establish a compact header matters. Counters and
    // changing player timestamps must not rescan the whole document.
    if (
      r.type === 'characterData' ||
      (r.type === 'childList' &&
        r.addedNodes.length === 1 &&
        r.removedNodes.length === 1 &&
        r.addedNodes[0] instanceof Text &&
        r.addedNodes[0].length &&
        r.removedNodes[0] instanceof Text &&
        r.removedNodes[0].length &&
        r.target instanceof Element &&
        r.target.localName !== 'style')
    ) {
      const target = r.target instanceof Element ? r.target : r.target.parentElement
      if (target?.localName === 'style') return true
      return !!target?.closest('h1, a[href], title') && !target.closest(embedded)
    }
    if (r.attributeName !== 'style' && r.attributeName !== 'class') return true
    const el = r.target as Element
    const evidence =
      'a[href],h1,[role="tablist"],[role="tab"][aria-selected=true],[role="dialog"],[role="main"],ytd-watch-flexy,ytd-browse'
    return el.matches(evidence) || !!el.querySelector(evidence)
  })
}
export function isVisible(node: Element) {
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

const embedded = '[role="feed"],[role="article"],article,blockquote,[role="complementary"]'
function headingText(el: Element) {
  return el.textContent?.replace(/\s+/g, ' ').trim()
}

function facebookTitle(doc: Document, heading?: string) {
  const title = doc.title.replace(/\s+/g, ' ').trim()
  const suffix = ' | Facebook'
  if (!title.endsWith(suffix)) return
  const name = title.slice(0, -suffix.length).trim()
  // A group name can itself begin with a number in parentheses.
  return name === heading ? name : name.replace(/^\(\d+\)\s*/, '')
}

// A class change is observed at the beginning of a CSS transition. Check
// its final state too, even if the page makes no further DOM changes.
export function watchFacebookHeader(signal: AbortSignal, changed: () => void) {
  function settled(event: TransitionEvent) {
    if (event.propertyName !== 'opacity' && event.propertyName !== 'visibility') return
    const el = event.target
    if (!(el instanceof Element) || el.closest(embedded)) return
    const group = location.pathname.startsWith('/groups/')
    if (!group && identify(new URL(location.href)).area !== 'profile') return
    const header = group
      ? 'h1,[role=tablist],[role=tab][aria-selected=true],a[href*="/groups/"]'
      : 'h1,[role=tablist],[role=tab][aria-selected=true],a[href]'
    if (inProfileName(el) || el.matches(header) || el.querySelector(header)) changed()
  }
  document.addEventListener('transitionend', settled, { capture: true, signal })
  document.addEventListener('transitioncancel', settled, { capture: true, signal })
}

function fadingOut(panel: Element) {
  return panel
    .getAnimations?.()
    .some(
      (animation) =>
        animation instanceof CSSTransition &&
        animation.transitionProperty === 'opacity' &&
        animation.effect instanceof KeyframeEffect &&
        animation.effect.getKeyframes().at(-1)?.opacity === '0',
    )
}

// In a scrolled group Facebook can fade BOTH sibling panels and mark every
// tab aria-hidden. Only the panels may be transparent. Never treat a retired
// switcher, an embedded link or a hidden root as proof of the current group.
function foldedGroupTabs(switcher: Element, bar: Element, selected: Element, main: Element) {
  const view = main.ownerDocument.defaultView!
  const tabs = bar.querySelectorAll('[role=tab]')
  if (
    tabs.length < 2 ||
    !Array.from(tabs).every((tab) => tab.matches('a[aria-hidden=true]')) ||
    switcher.querySelectorAll('a[href]').length !== 1 ||
    selected.matches('[hidden],[inert]') ||
    selected.parentElement?.closest('[hidden],[inert],[aria-hidden=true]')
  )
    return false
  for (let el: Element | null = selected; el && el !== switcher; el = el.parentElement) {
    const style = view.getComputedStyle(el)
    if (style.display === 'none' || style.visibility !== 'visible') return false
    if (el.parentElement === switcher) {
      if (style.opacity !== '0' && !fadingOut(el)) return false
    } else if (style.opacity === '0') return false
  }
  for (let el: Element | null = switcher; el && el !== main; el = el.parentElement) {
    if (view.getComputedStyle(el).position === 'sticky') return true
  }
  return false
}

// Require the exact group link in the switcher, its unique selection, and
// matching page and document headings even when the title panel fades.
function collapsedGroupLink(link: Element, main: Element, title: string) {
  const view = link.ownerDocument.defaultView
  if (
    !view ||
    link.closest('[hidden],[aria-hidden="true"],[inert]') ||
    facebookTitle(link.ownerDocument, title) !== title
  )
    return false
  for (let el: Element | null = link; el && el !== main; el = el.parentElement) {
    const style = view.getComputedStyle(el)
    if (style.display === 'none' || style.visibility !== 'visible') return false
    if (style.opacity !== '0') continue
    const switcher = el.parentElement
    if (style.position !== 'absolute' || !switcher || switcher === main || !isVisible(switcher)) return false
    const bars = switcher.querySelectorAll('[role=tablist]')
    if (bars.length !== 1 || el.contains(bars[0]) || bars[0].querySelector('[role=tab][href]')) return false
    const selected = bars[0].querySelectorAll('[role=tab][aria-selected=true]')
    if (selected.length !== 1 || !selected[0].matches('a') || selected[0].closest(embedded)) return false
    return isVisible(selected[0]) || foldedGroupTabs(switcher, bars[0], selected[0], main)
  }
  return false
}

// Pages can put the name in a button immediately before the follower counts.
// Only inspect that row above the profile navigation, never buttons in posts.
function profileButton(main: Element, url: URL) {
  const counter = main.querySelector(
    'a[href*="/followers"],a[href*="/friends"],a[href*="sk=followers"],a[href*="sk=friends"],[role=tablist],h2,h3,article,[role=article],[role=feed]',
  )
  if (!counter?.matches('a') || counter.closest(embedded) || !isVisible(counter)) return
  const link = href(counter, url)
  if (!link) return
  if (url.pathname === '/profile.php') {
    if (
      link.pathname !== url.pathname ||
      link.searchParams.getAll('id').length !== 1 ||
      link.searchParams.get('id') !== url.searchParams.get('id') ||
      !['friends', 'followers'].includes(link.searchParams.get('sk') ?? '')
    )
      return
  } else {
    const path = url.pathname.replace(/\/$/, '').toLowerCase()
    if (/^(\/[^/]+)\/(?:followers|friends)\/?$/.exec(link.pathname)?.[1].toLowerCase() !== path) return
  }
  let row: Element = counter
  while (!row.previousElementSibling && row.parentElement && row.parentElement !== main)
    row = row.parentElement
  const name = row.previousElementSibling
  if (!name || name.matches(embedded) || name.querySelector(embedded)) return
  const buttons = name.matches('[role=button]') ? [name] : Array.from(name.querySelectorAll('[role=button]'))
  if (buttons.length !== 1) return
  profileNames.set(main.ownerDocument, name)
  const title = headingText(buttons[0])
  if (title && isVisible(buttons[0]) && title === headingText(name)) return buttons[0]
}

// Some Facebook layouts replace the active tab with a sticky title link on scroll.
// Only a matching top-level heading and same-origin canonical link can substitute.
function compactSource(main: Element, url: URL, area: 'group' | 'profile', heading: Element) {
  const title = headingText(heading)
  if (!title) return
  const path = url.pathname.replace(/\/$/, '')
  if (heading.localName !== 'h1') {
    // Posts on a Page aren't always marked as articles. Only the sticky
    // navigation itself may replace the tab after Facebook strips its href.
    const bar = main.querySelector('[role=tablist],article,[role=article],[role=feed]')
    if (!bar?.matches('[role=tablist]') || bar.closest(embedded) || bar.querySelector('[role=tab][href]'))
      return
    // The overflow menu can be selected too. Only anchor tabs identify sections.
    const selected = bar.querySelectorAll('a[role=tab][aria-selected=true]')
    if (selected.length !== 1 || selected[0] !== bar.querySelector('a[role=tab]')) return
    const view = main.ownerDocument.defaultView
    const anchor = selected[0]
    if (
      !view ||
      anchor.matches('[hidden],[inert]') ||
      anchor.parentElement?.closest('[hidden],[inert],[aria-hidden=true]')
    )
      return
    // Facebook fades the switcher and hides individual tabs from screen
    // readers. A retired navigation tree cannot identify the current Page.
    let panel: Element | null = anchor
    while (panel && panel !== main) {
      const style = view.getComputedStyle(panel)
      if (style.display === 'none' || style.visibility !== 'visible') return
      if (style.position === 'sticky' && panel.contains(bar)) break
      panel = panel.parentElement
    }
    if (!panel || panel === main || panel.querySelectorAll('[role=tablist]').length !== 1) return
    main = panel
  }
  const firstPost = main.querySelector('[role="feed"],[role="article"],article')
  // Walk only the header. A scrolled feed can contain thousands of links
  // that must never be collected or considered for group verification.
  const header = main.ownerDocument.createTreeWalker(main, NodeFilter.SHOW_ELEMENT)
  for (let node = header.nextNode(); node && node !== firstPost; node = header.nextNode()) {
    const link = node as Element
    if (link.localName !== 'a' || !link.hasAttribute('href')) continue
    if (link.closest(embedded) || headingText(link) !== title) continue
    // A query or fragment on its own resolves against the current URL and
    // cannot confirm that this is the header for the active route.
    if (!/^(?:https?:\/\/[^/]+)?\//i.test(link.getAttribute('href') ?? '')) continue
    const source = href(link, url)
    if (!source || source.pathname.replace(/\/$/, '').toLowerCase() !== path.toLowerCase()) continue
    if (!isVisible(link) && (area !== 'group' || !collapsedGroupLink(link, main, title))) continue
    const id = path === '/profile.php' ? source.searchParams.get('id') : path.split('/').at(-1)
    if (!id) continue
    const key = area + ':' + id.toLowerCase()
    const page = identify(url, key)
    if (page.verified && identify(source, key).page === page.page) return key
  }
}

function facebook(url: URL, doc: Document) {
  // A single Facebook document can outlive many different profile headers.
  profileNames.delete(doc)
  const area = identify(url).area
  if (!['group', 'profile', 'post'].includes(area)) return
  const dialogs = visible(doc, '[role="dialog"]').filter((d) => !visible(d, '[role="dialog"]').length)
  const roots = dialogs.length ? dialogs : visible(doc, '[role="main"]')
  if (roots.length !== 1) return
  const main = roots[0]
  if (area === 'group' || area === 'profile') {
    if (dialogs.length) return
    const headings = visible(main, 'h1').filter((el) => !el.closest(embedded))
    if (!headings.length && area === 'profile') {
      const button = profileButton(main, url)
      if (button) headings.push(button)
    }
    if (!headings.length) return
    const tabs = visible(main, '[role="tablist"] [role="tab"][aria-selected="true"][href]').filter(
      (a) => !a.closest(embedded),
    )
    if (!tabs.length) return headings.length === 1 ? compactSource(main, url, area, headings[0]) : undefined
    if (tabs.length !== 1) return
    if (!/^(?:https?:\/\/[^/]+)?\//i.test(tabs[0].getAttribute('href') ?? '')) return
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
  const matchesPost = (u: URL) => identify(u, scope).page === page.page
  if (posts.length) return posts.every(matchesPost) ? scope : undefined

  // Some group dialogs link the time using only a query string. This is
  // insufficient by itself. Check the explicit post path on the timestamps
  // below it and reject ambiguous, nested, or unrelated discussions.
  if (!dialogs.length || kind !== 'group') return
  const times = outsideComments('a[href^="?"]').filter((a) => {
    const u = href(a, url)
    return (
      u &&
      u.search.length > 1 &&
      !['id', 'v', 'fbid', 'story_fbid', 'comment_id', 'reply_comment_id'].some((k) => u.searchParams.has(k))
    )
  })
  if (times.length !== 1) return
  const comments = visible(main, '[role="article"] a[href*="comment_id="]').filter(
    (a) => !a.closest('blockquote,article,[role="feed"],[role="article"] [role="article"]'),
  )
  if (
    comments.length &&
    comments.every((a) => {
      const raw = a.getAttribute('href') ?? ''
      const u = href(a, url)
      return (
        /\/(?:posts|permalink)\//.test(raw.split('?')[0]) &&
        u &&
        matchesPost(u) &&
        /^\d+$/.test(u.searchParams.get('comment_id') ?? '')
      )
    })
  )
    return scope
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

// Read display text only after independent proof. Never use the browser title,
// a post body, or an unrelated author as the source's display name.
export function sourceLabel(page: PageContext, doc: Document) {
  if (!page.verified || !page.scope) return
  const matches = (el: Element) => {
    if (el.closest(embedded)) return false
    const link = href(el, new URL(doc.URL))
    if (!link) return false
    const ref = identify(link, page.scope)
    return ref.verified && ['group', 'profile', 'channel'].includes(ref.area)
  }
  let headings: Element[]
  if (page.site === 'facebook.com' && (page.area === 'group' || page.area === 'profile')) {
    headings = visible(doc, '[role="main"] h1').filter((el) => !el.closest(embedded))
    if (!headings.length && page.area === 'profile') {
      const main = visible(doc, '[role=main]')[0]
      const button = main && profileButton(main, new URL(doc.URL))
      if (button) headings.push(button)
    }
    if (headings.length !== 1) return
    const title = headingText(headings[0])
    const corroborating = facebookTitle(doc, title)
    if (corroborating && corroborating !== title) return
  } else if (page.site === 'facebook.com' && page.area === 'post') {
    headings = visible(doc, 'h1 a[href],h2 a[href],h3 a[href],[role="heading"] a[href]').filter(matches)
  } else if (page.site === 'youtube.com' && page.area === 'channel') {
    headings = visible(
      doc,
      'ytd-browse[page-subtype="channels"] :is(#channel-header,yt-page-header-renderer) h1',
    )
  } else if (page.site === 'youtube.com' && page.area === 'watch') {
    headings = visible(
      doc,
      'ytd-watch-flexy ytd-watch-metadata #owner a[href], ytd-watch-flexy #upload-info ytd-channel-name a[href]',
    ).filter(matches)
  } else return
  const names = new Set(headings.map((el) => displayName(headingText(el))).filter(Boolean))
  if (names.size === 1) return names.values().next().value
}

export function pageProof(url: URL, doc: Document) {
  if (facebookHosts.includes(url.hostname)) return facebook(url, doc)
  if (youtubeHosts.includes(url.hostname)) return youtube(url, doc)
}
