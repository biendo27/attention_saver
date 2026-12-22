import type { Attachment, FeedView } from '../core/contracts'
import { rules } from './catalog'
import { centerShortcuts } from './facebook-navigation'
import { createCard } from './card'

let current: Attachment<FeedView> | undefined

export function mountFeed(view: FeedView, onCard?: (visible: boolean) => void): Attachment<FeedView> {
  current?.dispose()
  const sheet = document.createElement('style')
  const card = createCard()
  let anchor: Element | null = null
  let showing = false
  let target = ''
  let path = ''
  let wake = 0
  let pending = 0
  let disposed = false

  function place() {
    pending = 0
    if (!document.documentElement) return
    if (sheet.textContent && !sheet.isConnected) document.documentElement.append(sheet)
    anchor = target ? document.querySelector(target) : null
    if (!anchor) {
      if (showing) onCard?.(false)
      showing = false
      card.remove()
      return
    }
    // Defer selecting a quote until a real feed needs a replacement. A
    // message thread, video or delayed SPA feed may share this document.
    if (!showing && onCard) {
      showing = true
      onCard(true)
      return
    }
    if (anchor.previousElementSibling !== card.host) {
      card.remove()
      anchor.before(card.host)
    }
  }

  function refresh() {
    path = location.pathname
    const { enabled, snoozedUntil, regions } = view.preferences
    const remaining = snoozedUntil - Date.now()
    window.clearTimeout(wake)
    window.clearTimeout(pending)
    if (enabled && remaining > 0) wake = window.setTimeout(refresh, Math.min(remaining, 2147483647))
    const normalized = path.replace(/\/+$/, '') || '/'
    const site = rules.find((s) => s.id === view.siteId)
    const active =
      enabled && remaining <= 0
        ? (site?.regions.filter((r) => (regions[r.id] ?? r.defaultOn) && r.path.test(normalized)) ?? [])
        : []
    target = active
      .filter((r) => r.replace)
      .map((r) => r.selector)
      .join(', ')
    // ABC hydrates its server-rendered sections after DOMContentLoaded.
    // Hide them now, but let pageshow trigger the first card insertion.
    if (view.siteId === 'abc-news-au' && document.readyState !== 'complete') target = ''
    let css = active.map((r) => r.selector + ' { display:none !important; }').join('\n')
    if (view.siteId === 'facebook') css += centerShortcuts(active)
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

  const observer = new MutationObserver(check)
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['role', 'hidden', 'data-testid', 'data-pagelet'],
  })
  // Isolated scripts cannot observe every history.pushState through popstate.
  const poll = window.setInterval(() => {
    if (path !== location.pathname || (target && anchor && !anchor.matches(target))) refresh()
  }, 400)
  window.addEventListener('popstate', check)
  window.addEventListener('pageshow', refresh)
  const attachment: Attachment<FeedView> = {
    update(next) {
      if (disposed) return
      view = next
      refresh()
    },
    dispose() {
      observer.disconnect()
      window.clearInterval(poll)
      window.clearTimeout(wake)
      window.clearTimeout(pending)
      window.removeEventListener('popstate', check)
      window.removeEventListener('pageshow', refresh)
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
