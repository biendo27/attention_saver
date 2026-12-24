import type { Attachment, FeedView } from '../core/contracts'
import { rules } from './catalog'
import { centerShortcuts } from './facebook-navigation'
import { createCard } from './card'
import { watchColumn, clearToolbars } from './placement'

let current: Attachment<FeedView> | undefined

export function mountFeed(view: FeedView, onCard?: (visible: boolean) => void): Attachment<FeedView> {
  current?.dispose()
  const sheet = document.createElement('style')
  const card = createCard()
  let anchor: Element | null = null
  // Threads may replace the provisional feed shortly after the load event.
  const column = watchColumn(view.siteId === 'threads' ? 400 : 200)
  let clearance: ReturnType<typeof clearToolbars>
  let quote: 'absent' | 'pending' | 'ready' = 'absent'
  let target = ''
  let path = ''
  let wake = 0
  let pending = 0
  let disposed = false
  const layout =
    typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => place(entry))

  function removeCard() {
    if (quote !== 'absent') onCard?.(false)
    quote = 'absent'
    column.reset()
    clearance?.dispose()
    clearance = undefined
    card.remove()
  }

  function place(sample?: IntersectionObserverEntry) {
    layout?.disconnect()
    layout?.takeRecords()
    window.clearTimeout(pending)
    pending = 0
    if (disposed || !document.documentElement) return
    if (path !== location.pathname) return refresh()
    if (sheet.textContent && !sheet.isConnected) document.documentElement.append(sheet)
    anchor = target ? document.querySelector(target) : null
    if (!anchor) return removeCard()
    if (anchor.previousElementSibling === card.host) return
    // A page can still dirty styles in its own resize callback. Consume the
    // browser's geometry snapshot without forcing a style or layout flush.
    const parent = anchor.parentElement
    if (layout && parent && sample?.target !== parent) {
      layout.observe(parent)
      return
    }
    if (!column.settled(anchor, sample?.boundingClientRect)) {
      pending = window.setTimeout(place, 100)
      return
    }
    // Select the quote once, only for an actual feed. A pageshow or a DOM
    // mutation while the reply is in flight must not paint a partial card.
    if (quote === 'pending') return
    if (quote === 'absent' && onCard) {
      quote = 'pending'
      onCard(true)
      return
    }
    column.reset()
    clearance?.dispose()
    card.mount(anchor)
    clearance = clearToolbars(card.host, view.siteId)
  }

  function refresh() {
    const previous = path
    path = location.pathname
    const { enabled, snoozedUntil, regions } = view.preferences
    const remaining = snoozedUntil - Date.now()
    window.clearTimeout(wake)
    window.clearTimeout(pending)
    if (enabled && remaining > 0) wake = window.setTimeout(refresh, Math.min(remaining, 2147483647))
    const normalized = path.replace(/\/+$/, '') || '/'
    // YouTube can reuse a single column between Home, Gaming and Podcasts.
    if (previous && (previous.replace(/\/+$/, '') || '/') !== normalized) removeCard()
    const site = rules.find((s) => s.id === view.siteId)
    const active =
      enabled && remaining <= 0
        ? (site?.regions.filter((r) => (regions[r.id] ?? r.defaultOn) && r.path.test(normalized)) ?? [])
        : []
    target = active
      .filter((r) => r.replace)
      .map((r) => r.selector)
      .join(', ')
    // These sites replace server-rendered feeds while loading their scripts.
    // Apply the CSS now, but wait for pageshow to start measuring the column.
    if (document.readyState !== 'complete' && ['abc-news-au', 'substack', 'threads'].includes(view.siteId))
      target = ''
    let css = active.map((r) => r.selector + ' { display:none !important; }').join('\n')
    if (view.siteId === 'facebook') css += centerShortcuts(active)
    // YouTube leaves a second glass band for its hidden home filter chips.
    if (view.siteId === 'youtube' && target)
      css +=
        '\nytd-app #frosted-glass:has(~ ytd-page-manager > attention-feed) { max-height: var(--ytd-toolbar-height, 56px) !important; }'
    // Hacker News keeps a 796px desktop table even when the window is narrower.
    // Stay within the page's 8px gutters without resizing the header or footer.
    if (view.siteId === 'hackernews' && target)
      css +=
        '\n@media (min-width: 751px) { #hnmain attention-feed { max-width: calc(100vw - 16px); margin-inline: 0 auto; } }'
    if (!css) sheet.remove()
    if (css !== sheet.textContent) sheet.textContent = css
    if (target) card.render(view)
    place()
  }

  // CSS covers insertions immediately. Only look for a new card anchor while missing.
  function check() {
    if (location.pathname !== path) return refresh()
    if (
      !pending &&
      ((sheet.textContent && !sheet.isConnected) ||
        (target && (!anchor?.isConnected || anchor.previousElementSibling !== card.host)))
    ) {
      pending = window.setTimeout(place, 150)
    }
  }

  const observer = new MutationObserver((records) => {
    check()
    clearance?.changed(records)
  })
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'hidden', 'data-testid', 'data-pagelet'],
  })
  // Navigation API events also cover pushState and replaceState. Retain the
  // fallback for older browsers and columns that stop matching in place.
  window.navigation?.addEventListener('currententrychange', check)
  const poll = window.setInterval(() => {
    if (path !== location.pathname || (target && anchor && !anchor.matches(target))) refresh()
  }, 400)
  window.addEventListener('popstate', check)
  window.addEventListener('pageshow', refresh)
  const attachment: Attachment<FeedView> = {
    update(next) {
      if (disposed) return
      if (quote === 'pending') quote = 'ready'
      view = next
      refresh()
    },
    dispose() {
      observer.disconnect()
      layout?.disconnect()
      window.clearInterval(poll)
      window.clearTimeout(wake)
      window.clearTimeout(pending)
      window.navigation?.removeEventListener('currententrychange', check)
      window.removeEventListener('popstate', check)
      window.removeEventListener('pageshow', refresh)
      clearance?.dispose()
      card.dispose()
      sheet.remove()
      if (current === attachment) current = undefined
      disposed = true
    },
  }
  current = attachment
  refresh()
  return attachment
}
