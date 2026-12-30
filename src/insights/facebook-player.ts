import { watchActiveVideo } from './facebook-active-video'
import { facebookHosts, identify } from './context'
import { pageProof, sourceLabel } from './proof'
import { area, itemAttributes, replaced } from '../video/media'
import type { PageContext } from './types'

// A player can move from a group into Facebook's full-window Reel viewer.
// Only a real click in this document can connect those two views. Media
// addresses and thumbnails stay in the isolated world for the transition.
type Permission = 'rule' | 'timer' | undefined
type Listener = { change: () => void; permission?: (video: HTMLVideoElement) => Permission }
type Selection = {
  from: PageContext
  path: string
  origin: HTMLVideoElement
  duration: number
  link?: string
  playerId?: string
  sourceName?: string
  poster: string
  file: string
  muted: boolean
  permission: Permission
  destination?: string
}
type Viewer = {
  page?: PageContext
  sourceName?: string
  video?: HTMLVideoElement
  muted?: boolean
  manual?: boolean
  pending?: boolean
  provider?: HTMLVideoElement['srcObject']
}
const shared = globalThis as typeof globalThis & {
  __attentionPlayer?: ReturnType<typeof createPlayer>
}

export function watchPlayer(signal: AbortSignal, listener: Listener) {
  if (!facebookHosts.includes(location.hostname)) return
  const monitor = (shared.__attentionPlayer ??= createPlayer())
  monitor.listeners.add(listener)
  signal.addEventListener(
    'abort',
    () => {
      monitor.listeners.delete(listener)
      if (!monitor.listeners.size) {
        monitor.dispose()
        delete shared.__attentionPlayer
      }
    },
    { once: true },
  )
  return monitor.read
}

function clickedVideo(event: MouseEvent) {
  if (
    !event.isTrusted ||
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  )
    return
  // Facebook puts a presentation layer over the video and its controls.
  // Never treat a click elsewhere in the post as opening its player.
  for (const el of event.composedPath().slice(0, 9)) {
    if (
      !(el instanceof Element) ||
      el.matches('body,main,article,[role=main],[role=article],[role=feed],attention-video-gate')
    )
      break
    const v = el instanceof HTMLVideoElement ? el : el.querySelector('video')
    if (!v) continue
    const r = v.getBoundingClientRect()
    if (
      event.clientX < r.left ||
      event.clientX >= r.right ||
      event.clientY < r.top ||
      event.clientY >= r.bottom
    )
      return
    if (el !== v && el.querySelectorAll('video').length !== 1) return
    return v
  }
}

// Facebook renders the clip ID on a wrapper several levels above the
// media. A shared container with multiple preloaded clips is ambiguous.
function playerId(video: HTMLVideoElement) {
  const owner = video.closest('[data-video-id]')
  const id = owner?.getAttribute('data-video-id')
  if (!owner || !id || !/^\d{1,22}$/.test(id)) return
  if (owner === video || owner.querySelectorAll('video').length === 1) return id
}

function sourceMatches(video: HTMLVideoElement, selection: Selection) {
  const { from, link, file, duration, destination } = selection
  // A copied poster cannot outweigh a conflicting clip ID or duration.
  const id = video.closest('[data-reel-id]')?.getAttribute('data-reel-id')
  if (id && /^\d+$/.test(id) && destination !== '/reel/' + id) return false
  const currentId = playerId(video)
  if (currentId && destination !== '/reel/' + currentId) return false
  const clip = video.closest<HTMLAnchorElement>('a[href]')
  if (clip?.origin === location.origin) {
    const target = identify(new URL(clip.href))
    if (target.area === 'reels' && target.page !== destination) return false
  }
  if (Number.isFinite(duration) && Number.isFinite(video.duration) && Math.abs(duration - video.duration) > 1)
    return false
  // A worker-backed player may receive its poster after the click. Both
  // wrappers must still identify the chosen clip before reading it again.
  const poster =
    selection.poster ||
    (currentId &&
    selection.playerId === currentId &&
    selection.origin.isConnected &&
    playerId(selection.origin) === currentId
      ? selection.origin.poster
      : '')
  const sameMedia =
    (!!poster && video.poster === poster) || (!!file && (video.currentSrc || video.src) === file)
  if (!sameMedia && (!link || (!!poster && !!video.poster))) return false
  if (!from.scope) return selection.permission === 'timer' && (sameMedia || !!link)
  // Adjacent Reels coexist in the same dialog. The source heading has
  // to belong to the container of this player, never to a neighbor.
  for (let el = video.parentElement; el; el = el.parentElement) {
    if (
      el.matches('body,[role=feed],article,[role=article],blockquote') ||
      el.querySelectorAll('video').length > 1
    )
      break
    const links = Array.from(
      el.querySelectorAll<HTMLAnchorElement>('h1 a[href],h2 a[href],h3 a[href],[role=heading] a[href]'),
    ).filter(
      (a) =>
        !a.closest('article,[role=article],[role=feed],blockquote,[aria-hidden=true],[hidden],[inert]') &&
        a.getClientRects().length &&
        a.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false,
    )
    if (links.length)
      return links.every((a) => {
        if (a.origin !== location.origin) return false
        const source = identify(new URL(a.href), from.scope)
        return source.verified && (source.area === 'group' || source.area === 'profile')
      })
    if (el.matches('[role=dialog],[role=main]')) break
  }
  // Some viewers withhold all headings until playback starts. Only carry
  // a verified source across the exact inline ID → URL → modal ID match,
  // with independent media evidence. A conflicting heading always wins.
  return !!currentId && currentId === selection.playerId && sameMedia && !!video.closest('[role=dialog]')
}

function createPlayer() {
  const listeners = new Set<Listener>()
  const controller = new AbortController()
  const options = { signal: controller.signal, capture: true }
  let selected: Selection | undefined
  let viewer: Viewer | undefined
  let candidate: HTMLVideoElement | undefined
  let expiry = 0
  let frame = 0
  let retry = 0
  let waitingForDialog = false
  const notify = () => listeners.forEach((l) => l.change())
  // A failed click handoff is evidence against this destination. Do not
  // silently retry it as an unrelated direct visit to the same Reel.
  let handoff: string | undefined
  const direct = watchActiveVideo(controller.signal, () => {
    if (!viewer && !handoff) notify()
  })
  function clear() {
    const previous = viewer
    selected = viewer = candidate = undefined
    clearTimeout(expiry)
    clearTimeout(retry)
    retry = 0
    waitingForDialog = false
    cancelAnimationFrame(frame)
    frame = 0
    observer.disconnect()
    if (previous) notify()
  }
  function click(event: MouseEvent) {
    if (selected?.destination) return
    if (selected) clear()
    if (!document.querySelector('video')) return
    const video = clickedVideo(event)
    if (!video || video.closest('form,[contenteditable=true]')) return
    const url = new URL(location.href)
    const from = identify(url, pageProof(url, document))
    if (from.area === 'reels' || from.area === 'videos') return
    let permission: Permission
    for (const l of listeners) permission ||= l.permission?.(video)
    if (!from.verified && permission !== 'timer') return
    const anchor =
      video.closest('a[href]') ?? (event.target instanceof Element ? event.target.closest('a[href]') : null)
    const target =
      anchor instanceof HTMLAnchorElement && anchor.origin === url.origin
        ? identify(new URL(anchor.href))
        : undefined
    const link = target?.area === 'reels' ? target.page : undefined
    const file = video.currentSrc || video.src
    const id = playerId(video)
    if (!link && !file && !video.poster && !id) return
    selected = {
      from,
      playerId: id,
      // Carry the verified heading through both linked and unlinked viewers.
      // It is display text only. The media checks below still gate the handoff.
      sourceName: from.verified ? sourceLabel(from, document) : undefined,
      path: url.pathname,
      origin: video,
      duration: video.duration,
      link,
      file,
      poster: video.poster,
      muted: video.muted,
      permission,
    }
    expiry = window.setTimeout(clear, 4000)
  }
  function sample() {
    frame = 0
    if (!selected?.destination) return
    // The underlying group can stay mounted throughout the transition.
    // Prefer Facebook's open viewer to even a larger background video.
    const dialog = document.querySelectorAll<HTMLVideoElement>('[role=dialog] video')
    let video: HTMLVideoElement | undefined
    let largest = 0
    for (const player of dialog.length ? dialog : document.querySelectorAll('video')) {
      if (player === selected.origin && player.closest('[role=feed]')) continue
      const size = area(player)
      if (size < largest) continue
      video = size > largest ? player : undefined
      largest = size
    }
    if (!video || !sourceMatches(video, selected)) {
      candidate = undefined
      if (viewer?.video) return clear()
      // On a cold navigation Facebook may mount the dialog several seconds
      // after pushState. Once a visible candidate exists, bound the time it
      // can take to supply the missing evidence, even if it keeps changing.
      if (waitingForDialog && video) {
        waitingForDialog = false
        clearTimeout(expiry)
        expiry = window.setTimeout(clear, 3000)
      }
      // Visibility can change solely through an animation. There may be
      // no mutation or media event when the viewer becomes measurable.
      if (dialog.length && !video && !retry)
        retry = window.setTimeout(() => {
          retry = 0
          schedule()
        }, 200)
      return
    }
    if (viewer?.video) {
      if (viewer.video !== video) clear()
      return
    }
    // Preloaded neighbors can occupy the viewport for a single frame.
    if (candidate !== video) {
      candidate = video
      return schedule()
    }
    const { from, permission, muted } = selected
    clearTimeout(retry)
    retry = 0
    waitingForDialog = false
    const page = identify(new URL(location.href), from.scope, from.page)
    if (page.page !== selected.destination || (!page.verified && permission !== 'timer')) return clear()
    clearTimeout(expiry)
    viewer = {
      page,
      sourceName: page.verified ? selected.sourceName : undefined,
      video,
      manual: permission === 'timer',
      muted,
      provider: video.srcObject,
      pending: permission === 'rule',
    }
    // Keep media locked while the worker resolves the new scoped policy.
    // A missing response must still bring back the normal countdown.
    if (viewer.pending)
      expiry = window.setTimeout(() => {
        if (!viewer?.pending) return
        viewer.pending = false
        notify()
      }, 4000)
    notify()
  }
  function schedule() {
    if (selected?.destination && !frame) frame = requestAnimationFrame(sample)
  }
  function navigate() {
    const url = new URL(location.href)
    if (handoff && identify(url).page !== handoff) handoff = undefined
    if (!selected) return
    if (!selected.destination && url.pathname === selected.path) return
    const target = identify(url)
    if (!selected.destination && target.area === 'reels') handoff = target.page
    if (
      target.area !== 'reels' ||
      !target.page ||
      (selected.link && selected.link !== target.page) ||
      (selected.playerId && '/reel/' + selected.playerId !== target.page)
    )
      return clear()
    if (selected.destination) {
      if (selected.destination !== target.page) clear()
      return
    }
    selected.destination = target.page
    viewer = { pending: !!selected.permission }
    clearTimeout(expiry)
    waitingForDialog = !!(selected.permission && selected.playerId)
    expiry = window.setTimeout(clear, waitingForDialog ? 12000 : 3000)
    observer.observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['poster', 'src', 'aria-hidden', 'hidden', 'href', 'role', 'inert', ...itemAttributes],
    })
    schedule()
    notify()
  }
  const observer = new MutationObserver((records) => {
    const video = viewer?.video
    if (!video) return schedule()
    if (!video.isConnected || replaced(video, records)) return clear()
    if (
      records.some((record) => {
        const target = record.target
        if (!(target instanceof Element)) return false
        if (record.type === 'attributes')
          return (
            target.contains(video) ||
            !!target.closest('h1,h2,h3,[role=heading]') ||
            target instanceof HTMLVideoElement
          )
        for (const nodes of [record.addedNodes, record.removedNodes]) {
          for (const el of nodes) {
            if (!(el instanceof Element)) continue
            const selector = 'video,source,h1,h2,h3,[role=heading],a[href]'
            if (el.matches(selector) || (el.childElementCount && el.querySelector(selector))) return true
          }
        }
        return false
      })
    )
      schedule()
  })
  function mediaChanged(event: Event) {
    if (viewer?.video && event.target === viewer.video) {
      const v = viewer.video
      // A MediaSourceHandle replacement may not change src or the poster.
      if (viewer.provider && viewer.provider !== v.srcObject) return clear()
      viewer.provider = v.srcObject
    }
    schedule()
  }
  window.addEventListener('click', click, options)
  window.addEventListener('pagehide', clear, options)
  window.navigation?.addEventListener('currententrychange', navigate, options)
  window.addEventListener('popstate', navigate, options)
  window.addEventListener('resize', schedule, options)
  document.addEventListener('scroll', schedule, { ...options, passive: true })
  for (const type of ['emptied', 'loadstart', 'loadedmetadata', 'durationchange', 'play'])
    document.addEventListener(type, mediaChanged, options)
  return {
    listeners,
    read: (): Viewer | undefined => viewer ?? (handoff ? undefined : direct()),
    dispose() {
      controller.abort()
      clear()
    },
  }
}
