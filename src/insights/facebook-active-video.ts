import { facebookClip, identify, samePage } from './context'
import { videoSource } from './facebook-video-source'
import { area, exempt, itemAttributes, replaced } from '../video/media'
import type { PageContext } from './types'

type Active = {
  page: PageContext
  video: HTMLVideoElement
  sourceName?: string
  root: Element
}

// A fullscreen viewer can float above a still-mounted Feed. Among its
// players, a tie (e.g. midway through a swipe) has no clear winner.
function dominantVideo() {
  let best: HTMLVideoElement | undefined
  let largest = 0
  let inDialog = false
  for (const video of document.querySelectorAll('video')) {
    const dialog = !!video.closest('[role=dialog]')
    if ((inDialog && !dialog) || exempt(video)) continue
    const size = area(video)
    if (!size) continue
    if (dialog && !inDialog) {
      inDialog = true
      largest = 0
    }
    if (size < largest) continue
    best = size > largest ? video : undefined
    largest = size
  }
  return best
}

export function watchActiveVideo(signal: AbortSignal, change: () => void) {
  const options = { signal, capture: true }
  const authors = new WeakMap<Element, PageContext>()
  // A player can change its file before Facebook changes the heading or ID.
  // Never accept the old combination again for that recycled element.
  const media = new WeakMap<
    HTMLVideoElement,
    {
      clip: string
      scope: string
      provider: HTMLVideoElement['srcObject']
      src: string
      poster: string
      stale?: boolean
    }
  >()
  let active: Active | undefined
  // Wait for the page to resolve layout before reading player geometry.
  // An animation frame can still force Facebook's preloaded backgrounds
  // to resolve in the extension's isolated world.
  const layout = new IntersectionObserver(() => {
    layout.disconnect()
    if (!signal.aborted) sample()
  })

  function set(next?: Active) {
    const previous = active
    active = next
    if (
      previous === next ||
      (previous &&
        next &&
        previous.video === next.video &&
        previous.sourceName === next.sourceName &&
        samePage(previous.page, next.page))
    )
      return
    change()
  }
  function sample() {
    const url = new URL(location.href)
    const route = identify(url)
    if (document.hidden || (!['feed', 'videos', 'reels'].includes(route.area) && !facebookClip(url)))
      return set()
    const video = dominantVideo()
    if (!video) return set()
    const source = videoSource(video, url)
    if (!source) return set()
    const { clip, scope, sourceName, root, author } = source
    const page = identify(url, scope, undefined, clip)
    if (!page.verified) return set()
    const previous = authors.get(author)
    // A reused author link may still describe the previous clip. A new
    // owner-specific permalink can independently confirm the same creator.
    if (previous?.clip === clip && previous.scope !== scope) return set()
    if (previous && previous.clip !== clip && previous.scope === scope && !source.ownerBound) return set()
    const old = media.get(video)
    const src = video.src || video.querySelector('source')?.src || ''
    const provider = video.srcObject
    if (
      old?.clip === clip &&
      (old.scope !== scope ||
        old.stale ||
        (old.src && old.src !== src) ||
        (old.provider && old.provider !== provider) ||
        (old.poster && old.poster !== video.poster))
    ) {
      old.stale = true
      return set()
    }
    authors.set(author, page)
    media.set(video, { clip, scope, provider, src, poster: video.poster })
    set({ page, video, sourceName, root })
  }
  function schedule() {
    if (!signal.aborted && document.documentElement) layout.observe(document.documentElement)
  }
  function navigate() {
    if (
      active &&
      !samePage(active.page, identify(new URL(location.href), active.page.scope, undefined, active.page.clip))
    )
      set()
    schedule()
  }
  const observer = new MutationObserver((records) => {
    if (active && replaced(active.video, records)) {
      const old = media.get(active.video)
      if (old) old.stale = true
      set()
    }
    if (
      records.some((record) => {
        const el = record.target
        if (!(el instanceof Element)) return false
        if (record.type === 'attributes')
          return (
            active?.root.contains(el) ||
            el.matches('video,source,a,[role=heading],h1,h2,h3') ||
            !!el.querySelector('video,h1,h2,h3,[role=heading]')
          )
        for (const nodes of [record.addedNodes, record.removedNodes]) {
          for (const node of nodes) {
            if (!(node instanceof Element)) continue
            const selector = 'video,source,a[href],h1,h2,h3,[role=heading]'
            if (node.matches(selector) || (node.childElementCount && node.querySelector(selector)))
              return true
          }
        }
        return false
      })
    )
      schedule()
  })
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      'src',
      'poster',
      'href',
      'role',
      'aria-hidden',
      'hidden',
      'inert',
      'class',
      'style',
      ...itemAttributes,
    ],
  })
  function mediaChanged(event: Event) {
    if (!(event.target instanceof HTMLVideoElement)) return
    if (event.target === active?.video) {
      const old = media.get(event.target)
      if (old?.provider && old.provider !== event.target.srcObject) {
        old.stale = true
        set()
      }
    }
    schedule()
  }
  window.navigation?.addEventListener('currententrychange', navigate, options)
  window.addEventListener('popstate', navigate, options)
  window.addEventListener('pageshow', schedule, options)
  window.addEventListener('resize', schedule, options)
  document.addEventListener('scroll', schedule, { ...options, passive: true })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) set()
      else schedule()
    },
    options,
  )
  for (const type of ['emptied', 'loadstart', 'loadedmetadata', 'play'])
    document.addEventListener(type, mediaChanged, options)
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      layout.disconnect()
    },
    { once: true },
  )
  schedule()
  return () => active
}
