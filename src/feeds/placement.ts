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

// A rail can move a column without changing its width. Observe just its
// ancestors, never every style change on the page or the host's own writes.
function watchPosition(host: HTMLElement, update: () => void) {
  const observer = new MutationObserver(update)
  for (let el = host.parentElement; el; el = el.parentElement)
    observer.observe(el, { attributeFilter: ['class', 'style', 'dir'] })
  window.addEventListener('resize', update)
  return () => {
    window.removeEventListener('resize', update)
    observer.disconnect()
    host.style.removeProperty('padding-top')
    host.style.removeProperty('--attention-center')
  }
}

function align(host: HTMLElement, center: number, top: number, edge: number) {
  const style = host.style
  const padding = edge > top ? Math.ceil(edge - top) : 0
  const values = {
    'padding-top': padding ? padding + 'px' : '',
    '--attention-center': center + 'px',
  }
  for (const [key, value] of Object.entries(values))
    if (style.getPropertyValue(key) !== value) style.setProperty(key, value)
}

// Facebook applies preloaded background images as it mounts its navigation.
// Even a hit test or a scroll offset read can flush those styles in Chrome's
// isolated world. Sample the card, page origin and navigation in one frame.
function facebookClearance(host: HTMLElement) {
  const bars = new Set<Element>()
  let frame = 0
  let disposed = false
  const sizes = new ResizeObserver(schedule)
  const layout = new IntersectionObserver((entries) => {
    if (disposed) return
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
    const viewport = entries[0].rootBounds ?? page
    align(host, viewport.width / 2 - card.left, top, edge)
    host.style.removeProperty('visibility')
  })
  function sample() {
    layout.disconnect()
    layout.takeRecords()
    layout.observe(document.documentElement)
    layout.observe(host)
    for (const bar of bars) layout.observe(bar)
  }
  function schedule() {
    if (disposed || frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      sample()
    })
  }
  function track(bar: Element) {
    if (bars.has(bar) || bar.contains(host)) return
    bars.add(bar)
    sizes.observe(bar)
  }
  host.style.visibility = 'hidden'
  sizes.observe(host)
  for (const bar of document.querySelectorAll(toolbarSelector)) track(bar)
  sample()
  const stop = watchPosition(host, schedule)
  return {
    changed(records: MutationRecord[]) {
      for (const bar of bars) {
        if (bar.isConnected && bar.matches(toolbarSelector) && !bar.contains(host)) continue
        sizes.unobserve(bar)
        bars.delete(bar)
        schedule()
      }
      for (const record of records) {
        if (record.type === 'attributes') {
          if (record.target instanceof Element && record.target.matches(toolbarSelector)) {
            track(record.target)
            schedule()
          }
          continue
        }
        if (record.target.contains(host)) schedule()
        for (const node of record.addedNodes) {
          if (!(node instanceof Element) || !node.isConnected) continue
          if (node.matches(toolbarSelector)) {
            track(node)
            schedule()
          }
          for (const bar of node.querySelectorAll(toolbarSelector)) {
            track(bar)
            schedule()
          }
        }
      }
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(frame)
      stop()
      sizes.disconnect()
      layout.disconnect()
      host.style.removeProperty('visibility')
    },
  }
}

// Probe only the top of this column. A short stack of fixed/sticky toolbars
// may extend past the space left by the site. Ignore dialogs and side rails.
export function clearToolbars(host: HTMLElement, siteId: string) {
  if (typeof ResizeObserver === 'undefined') return
  if (siteId === 'facebook') return facebookClearance(host)
  const sizes = new ResizeObserver(schedule)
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
    align(host, document.documentElement.clientWidth / 2 - rect.left, top, edge)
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
  const stop = watchPosition(host, schedule)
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
      stop()
      cancelAnimationFrame(frame)
      sizes.disconnect()
    },
  }
}
