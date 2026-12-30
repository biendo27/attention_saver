import type { VideoView } from '../core/contracts'
import { createCover, verificationStatus } from './cover'
import styles from './guard.css?inline'
import {
  area,
  excludedRoute,
  dedicated,
  exempt,
  identity,
  inlineFrame,
  itemAttributes,
  replaced,
} from './media'

const duration = 180_000
const visible = 'data-attention-visible'
type Cover = ReturnType<typeof createCover>
type Player = {
  video: HTMLVideoElement
  originalMute: boolean
  cover?: Cover
  positioned?: number[]
  layout?: { score: number; size?: number[]; frame?: HTMLElement }
}
type Session = {
  player: Player
  item: ReturnType<typeof identity>
  remaining: number
  unlocked: boolean
  last?: number
}

function lock(player: Player) {
  const video = player.video
  if (video.hasAttribute(visible)) video.removeAttribute(visible)
  if (!video.muted) video.muted = true
  if (!video.paused) video.pause()
}

function sameItem(session: Session, next = identity(session.player.video)) {
  const old = session.item
  if (next.key !== old.key || !next.eligible) return false
  if (old.provider !== next.provider || old.declared !== next.declared) return false
  // Loading the already-known file is safe. A different fallback starts a new wait.
  if (old.current !== next.current && (old.current || next.current !== old.declared)) return false
  session.item = next
  return true
}

export type OpenedVideo = { video: HTMLVideoElement; muted?: boolean }
export function mountVideoGuard(initial: VideoView, opened?: () => OpenedVideo | 'pending' | undefined) {
  const sheet = document.createElement('style')
  sheet.textContent = styles
  const checking = verificationStatus()
  let view = initial
  let active: Session | undefined
  let continued: HTMLVideoElement | undefined
  let fullCover: Cover | undefined
  let selected: Player | undefined
  let suspended = false
  let focused = document.hasFocus()
  let disposed = false
  let awaitingLayout = true
  const players = new Map<HTMLVideoElement, Player>()
  const exemptions = new Set<HTMLVideoElement>()
  const controller = new AbortController()
  const signal = controller.signal
  const eligible = () =>
    !suspended && focused && document.hasFocus() && document.visibilityState === 'visible'

  // Lock media immediately, but read all player geometry together after the
  // page has painted. A DOM mutation can add a player and apply a preloaded
  // background in one turn. Forcing layout then would consume the preload
  // from the extension's isolated world instead of the page.
  function measure() {
    awaitingLayout = false
    const full = dedicated()
    for (const player of players.values()) {
      const { video } = player
      const score = area(video)
      const frame = !full && score ? inlineFrame(video) : undefined
      player.layout = {
        score,
        frame,
        size: full
          ? undefined
          : frame
            ? [0, 0, frame.clientWidth, frame.clientHeight]
            : [video.offsetLeft, video.offsetTop, video.offsetWidth, video.offsetHeight],
      }
    }
  }
  const layout =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(() => {
          layout?.disconnect()
          if (disposed || !canMeasure()) return
          const records = observer.takeRecords()
          if (records.length) refresh(records)
          measure()
          updateSession()
        })

  function canMeasure() {
    return players.size > 0 && !suspended && document.visibilityState === 'visible'
  }
  function schedule() {
    if (!canMeasure() || !document.documentElement) return
    // Repeated observes of the same target coalesce until the next delivery.
    if (layout) layout.observe(document.documentElement)
    else {
      measure()
      updateSession()
    }
  }

  function choose(player?: Player) {
    const before = active
    refresh()
    if (disposed || awaitingLayout || !eligible()) return
    if (player && player !== active?.player) {
      selected = player
      updateSession()
      return
    }
    if (!before || before !== active || before.remaining || before.unlocked) return
    const { video, originalMute } = before.player
    before.unlocked = true
    video.setAttribute(visible, '')
    video.muted = originalMute
    refresh()
    if (active !== before) return
    video.play().catch(() => {
      if (active !== before || disposed) return
      before.unlocked = false
      refresh()
    })
  }

  function makeCover(player?: Player) {
    const cover = createCover(
      !player,
      () => view.returnToWork(),
      () => choose(player),
    )
    cover.update(view)
    return cover
  }

  function render(full: boolean) {
    const selection = opened?.()
    checking(full && selection === 'pending', view.language)
    const allowed =
      selection && selection !== 'pending' && players.has(selection.video) ? selection : undefined
    if (continued !== allowed?.video) continued = undefined
    if (allowed && (full || active?.player.video === allowed.video)) active = undefined
    if (full && !active?.unlocked && !allowed && selection !== 'pending' && document.documentElement) {
      fullCover ??= makeCover()
      fullCover.showFull()
      fullCover.timer(active?.remaining ?? duration, true, view.language === 'vi')
    } else {
      fullCover?.remove()
      fullCover = undefined
    }
    for (const player of players.values()) {
      const { video } = player
      const current = active?.player === player ? active : undefined
      if (allowed?.video === video || current?.unlocked) {
        if (!video.hasAttribute(visible)) video.setAttribute(visible, '')
        if (
          allowed?.video === video &&
          continued !== video &&
          (video.srcObject || video.currentSrc || video.src || video.querySelector('source[src]'))
        ) {
          continued = video
          // During verification the guard may already have paused the new
          // player. Resume once, then leave Pause and volume to the user.
          video.muted = allowed.muted ?? player.originalMute
          if (full && video.paused) void video.play().catch(() => {})
        }
      } else lock(player)
      if (full || video === allowed?.video || current?.unlocked || !video.parentElement) {
        player.cover?.host.remove()
        player.cover = undefined
        player.positioned = undefined
        continue
      }
      if (!player.layout?.size) continue
      const cover = (player.cover ??= makeCover(player))
      const host = cover.host
      const { size, frame } = player.layout
      if (frame?.contains(video)) {
        if (host.parentElement !== frame) frame.append(host)
      } else if (host.parentElement !== video.parentElement) video.after(host)
      if (size.some((value, i) => value !== player.positioned?.[i])) {
        player.positioned = size
        for (const [i, key] of (['left', 'top', 'width', 'height'] as const).entries()) {
          const value = size[i] + 'px'
          if (host.style[key] !== value) host.style[key] = value
        }
      }
      cover.timer(current?.remaining ?? duration, !!current, view.language === 'vi')
    }
  }

  function register(video: HTMLVideoElement) {
    if (!video.isConnected || players.has(video) || exemptions.has(video)) return
    if (exempt(video)) {
      exemptions.add(video)
      if (!video.hasAttribute(visible)) video.setAttribute(visible, '')
    } else {
      const player = { video, originalMute: video.muted }
      players.set(video, player)
      lock(player)
    }
  }

  function refresh(records = observer.takeRecords(), reconcile = false) {
    if (disposed) return
    const root = document.documentElement
    if (root) {
      root.toggleAttribute('data-attention-guard', !excludedRoute())
      if (!sheet.isConnected) root.append(sheet)
    }
    if (active && replaced(active.player.video, records)) active = undefined
    for (const video of exemptions) {
      if (!video.isConnected || !exempt(video)) {
        video.removeAttribute(visible)
        exemptions.delete(video)
        register(video)
      } else if (!video.hasAttribute(visible)) video.setAttribute(visible, '')
    }
    for (const [video, player] of players) {
      if (video.isConnected && !exempt(video)) continue
      if (!video.isConnected) lock(player)
      video.muted = player.originalMute
      player.cover?.host.remove()
      players.delete(video)
      register(video)
    }
    if (reconcile) {
      for (const video of document.querySelectorAll('video')) register(video)
    } else {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element) || !node.isConnected) continue
          if (node instanceof HTMLVideoElement) register(node)
          else if (node.childElementCount) for (const video of node.querySelectorAll('video')) register(video)
        }
      }
    }
    if (active && (!players.has(active.player.video) || !sameItem(active))) active = undefined
    if (!eligible() && active) active.last = undefined
    if (!canMeasure()) layout?.disconnect()
    if (layout || !canMeasure()) render(!excludedRoute() && dedicated())
    schedule()
  }

  function updateSession() {
    const full = !excludedRoute() && dedicated()
    let best: Player | undefined
    let item: Session['item'] | undefined
    let largest = 0
    for (const player of players.values()) {
      const score = player.layout?.score
      if (!score || (score <= largest && (full || selected !== player))) continue
      const candidate = identity(player.video)
      if (!candidate.eligible) continue
      item = candidate
      if (!full && selected === player) {
        best = player
        break
      }
      if (score > largest) {
        best = player
        largest = score
      }
    }
    if (best !== selected) selected = undefined
    if (active && (active.player !== best || !sameItem(active, item))) active = undefined
    if (!active && best && item) {
      active = { player: best, item, remaining: duration, unlocked: false }
    }
    if (active && !active.unlocked) {
      const now = performance.now()
      const delta = now - (active.last ?? now)
      // Discard long scheduler gaps (suspend, sleep or a blocked event loop).
      if (eligible() && delta >= 0 && delta <= 1000) active.remaining = Math.max(0, active.remaining - delta)
      active.last = eligible() ? now : undefined
    }
    render(full)
  }

  function containsPlayer(node: Node) {
    for (const video of players.keys()) if (node.contains(video)) return true
    for (const video of exemptions) if (node.contains(video)) return true
    return false
  }
  function affectsPlayer(record: MutationRecord) {
    const target = record.target
    if (target instanceof HTMLVideoElement || target instanceof HTMLSourceElement) return true
    if (target instanceof Element && (players.size || exemptions.size)) {
      // A sibling link can identify an article. File inputs and editable
      // textboxes can turn the enclosing dialog into a composer.
      const context = target.closest('[role=dialog],article,[role=article]')
      if (context && containsPlayer(context)) return true
      if (record.type === 'attributes') return containsPlayer(target)
    }
    for (const node of record.removedNodes) {
      if (node instanceof Element && (node.matches('attention-video-gate') || containsPlayer(node)))
        return true
    }
    for (const node of record.addedNodes) {
      if (
        node instanceof HTMLVideoElement ||
        (node instanceof Element && node.childElementCount && node.querySelector('video'))
      )
        return true
    }
    return false
  }
  const observer = new MutationObserver((records) => {
    if (!sheet.isConnected || records.some(affectsPlayer)) refresh(records)
  })
  observer.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [
      'src',
      'poster',
      'href',
      'hidden',
      'aria-hidden',
      'data-pagelet',
      'contenteditable',
      'role',
      'type',
      visible,
      ...itemAttributes,
    ],
  })
  const sync = () => refresh()
  function media(event: Event) {
    if (!(event.target instanceof HTMLVideoElement)) return
    register(event.target)
    if (event.type === 'emptied' && active?.player.video === event.target) active = undefined
    refresh()
  }
  for (const type of ['play', 'playing', 'volumechange', 'emptied', 'loadstart', 'loadedmetadata']) {
    document.addEventListener(type, media, { capture: true, signal })
  }
  window.addEventListener(
    'blur',
    () => {
      awaitingLayout = true
      focused = false
      refresh()
    },
    { signal },
  )
  window.addEventListener(
    'focus',
    () => {
      focused = true
      refresh()
    },
    { signal },
  )
  window.addEventListener(
    'pagehide',
    () => {
      awaitingLayout = true
      suspended = true
      refresh()
    },
    { signal },
  )
  window.addEventListener(
    'pageshow',
    (event) => {
      suspended = false
      focused = document.hasFocus()
      refresh(observer.takeRecords(), event.persisted)
    },
    { signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      awaitingLayout = true
      refresh()
    },
    { signal },
  )
  document.addEventListener('scroll', schedule, { capture: true, passive: true, signal })
  window.addEventListener('resize', schedule, { signal })
  for (const type of ['popstate', 'hashchange']) window.addEventListener(type, sync, { signal })
  window.navigation?.addEventListener('currententrychange', sync, { signal })
  // Keep polling source handles (which do not mutate attributes) and
  // navigation on older browsers. Idle pages need no geometry or rendering.
  const interval = window.setInterval(() => {
    if (players.size || exemptions.size || !window.navigation || fullCover) sync()
  }, 250)
  refresh([], true)
  return {
    unlocked(video: HTMLVideoElement) {
      return !!active?.unlocked && active.player.video === video && sameItem(active)
    },
    sync,
    update(next: VideoView) {
      view = next
      fullCover?.update(view)
      for (const player of players.values()) player.cover?.update(view)
      refresh()
    },
    dispose() {
      disposed = true
      observer.disconnect()
      layout?.disconnect()
      controller.abort()
      sheet.remove()
      document.documentElement?.removeAttribute('data-attention-guard')
      window.clearInterval(interval)
      fullCover?.remove()
      checking(false)
      for (const player of players.values()) {
        player.cover?.host.remove()
        player.video.removeAttribute(visible)
        player.video.muted = player.originalMute
      }
      for (const video of exemptions) video.removeAttribute(visible)
      players.clear()
      exemptions.clear()
      active = undefined
    },
  }
}
