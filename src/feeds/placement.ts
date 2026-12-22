// The feed itself is display:none. Its column still reflects the width, the
// composer above it and any temporary layout that the site is replacing.
export function watchColumn(quietMs: number) {
  let candidate: Element | undefined
  let previous = ''
  let started = 0
  let changed = 0
  return {
    reset() {
      candidate = undefined
    },
    settled(anchor: Element, rect?: DOMRectReadOnly) {
      const now = performance.now()
      if (!candidate) started = now
      const key = rect ? [rect.left, rect.top, rect.width, rect.height].map(Math.round).join(',') : ''
      if (anchor !== candidate || key !== previous) {
        candidate = anchor
        previous = key
        changed = now
      }
      // A stationary skeleton can still be waiting for the real feed.
      // Cap the wait even if the site forgets to clear its loading flag.
      if (now - started >= 1000) return true
      return (
        document.readyState !== 'loading' && now - changed >= quietMs && !anchor.closest('[aria-busy="true"]')
      )
    },
  }
}

const toolbarSelector = 'header,nav,[role="banner"],[role="navigation"]'

// Facebook applies preloaded background images as it mounts its navigation.
// Even a hit test or a scroll offset read can flush those styles in Chrome's
// isolated world. Sample the card, page origin and navigation in one frame.
function facebookClearance(host: HTMLElement) {
  const bars = new Set<Element>()
  const sizes = new ResizeObserver(sample)
  const layout = new IntersectionObserver((entries) => {
    const boxes = new Map(entries.map((entry) => [entry.target, entry.boundingClientRect]))
    const card = boxes.get(host)
    const page = boxes.get(document.documentElement)
    if (!card || !page || !host.isConnected) return
    layout.disconnect()
    const top = card.top - page.top
    const center = card.left + card.width / 2
    const limit = Math.min(240, (entries[0].rootBounds?.height ?? 0) * 0.45)
    let edge = top
    for (const bar of bars) {
      const box = boxes.get(bar)
      if (!box || box.left > center || box.right < center || box.width < Math.min(240, card.width / 2))
        continue
      // A second tray may float below the header with a gap between them.
      if (box.height && box.bottom <= limit) edge = Math.max(edge, box.bottom)
    }
    host.style.paddingTop = edge > top ? Math.ceil(edge - top) + 'px' : ''
    host.style.removeProperty('visibility')
  })
  function sample() {
    layout.disconnect()
    layout.takeRecords()
    layout.observe(document.documentElement)
    layout.observe(host)
    for (const bar of bars) layout.observe(bar)
  }
  function refresh() {
    for (const bar of bars) {
      if (!bar.isConnected || !bar.matches(toolbarSelector)) {
        sizes.unobserve(bar)
        bars.delete(bar)
      }
    }
    for (const bar of document.querySelectorAll(toolbarSelector)) {
      if (bars.has(bar) || bar.contains(host)) continue
      bars.add(bar)
      sizes.observe(bar)
    }
    sample()
  }
  host.style.visibility = 'hidden'
  sizes.observe(host)
  refresh()
  window.addEventListener('resize', sample)
  return {
    changed(records: MutationRecord[]) {
      if (
        records.some(
          (r) =>
            r.type === 'childList' &&
            (r.target.contains(host) ||
              [...r.addedNodes, ...r.removedNodes].some(
                (node) =>
                  node instanceof Element &&
                  (node.matches(toolbarSelector) || node.querySelector(toolbarSelector)),
              )),
        )
      )
        refresh()
    },
    dispose() {
      window.removeEventListener('resize', sample)
      sizes.disconnect()
      layout.disconnect()
      host.style.removeProperty('visibility')
      host.style.removeProperty('padding-top')
    },
  }
}

// Probe only the top of this column. A short stack of fixed/sticky toolbars
// may extend past the space left by the site. Ignore dialogs and side rails.
export function clearToolbars(host: HTMLElement, siteId: string) {
  if (typeof ResizeObserver === 'undefined') return
  if (siteId === 'facebook') return facebookClearance(host)
  const sizes = new ResizeObserver(measure)
  const bars = new Set<Element>()
  let frame = 0

  function measure() {
    if (!host.isConnected) return
    const rect = host.getBoundingClientRect()
    // Use the original position in the document. Never make padding grow as
    // the reader scrolls the card underneath the navigation.
    const top = rect.top + scrollY
    if (top < 0) return
    let edge = top
    const x = rect.left + rect.width / 2
    const limit = Math.min(240, innerHeight * 0.45)
    // Include the existing toolbar even when native spacing fits it exactly.
    // It can grow later without changing the width or position of the column.
    // The next fixed tray may leave a gap below the first toolbar.
    // Probe at most 15 points, skipping any area already cleared.
    for (let y = 1; y < limit; y = Math.max(y + 16, edge + 1)) {
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === host || el.contains(host)) break
        const position = getComputedStyle(el).position
        if (position !== 'fixed' && position !== 'sticky') continue
        const box = el.getBoundingClientRect()
        if (box.bottom > limit || box.width < Math.min(240, rect.width / 2)) continue
        edge = Math.max(edge, box.bottom)
        if (!bars.has(el)) {
          bars.add(el)
          sizes.observe(el)
        }
      }
    }
    for (const bar of bars) {
      if (!bar.isConnected) {
        sizes.unobserve(bar)
        bars.delete(bar)
      }
    }
    const padding = edge > top ? Math.ceil(edge - top) + 'px' : ''
    if (host.style.paddingTop !== padding) host.style.paddingTop = padding
  }

  function schedule() {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        measure()
      })
  }

  measure()
  // Padding belongs to the host, outside its measured content box.
  // Watching the whole parent would feed our own adjustment back into
  // ResizeObserver during the same delivery.
  sizes.observe(host)
  window.addEventListener('resize', schedule)
  return {
    changed(records: MutationRecord[]) {
      // A SPA can add a toolbar long after mounting its feed.
      if (
        records.some(
          (r) =>
            r.type === 'childList' &&
            (r.target.contains(host) ||
              Array.from(r.addedNodes).some((n) => n instanceof Element && n.matches(toolbarSelector))),
        )
      )
        schedule()
    },
    dispose() {
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
      sizes.disconnect()
      host.style.removeProperty('padding-top')
    },
  }
}
