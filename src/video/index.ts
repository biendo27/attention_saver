import type { Attachment, VideoView } from '../core/contracts'
import { createCover } from './cover'
import styles from './guard.css?inline'
import { area, excludedRoute, dedicated, exempt, identity, itemAttributes, replaced } from './media'

const duration = 180_000
const visible = 'data-attention-visible'
type Cover = ReturnType<typeof createCover>
type Player = {
  video: HTMLVideoElement
  originalMute: boolean
  cover?: Cover
  layout?: { score: number; size: number[] }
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

function sameItem(session: Session) {
  const next = identity(session.player.video)
  const old = session.item
  if (next.key !== old.key || !next.eligible) return false
  if (old.provider !== next.provider || old.declared !== next.declared) return false
  // Loading the already-known file is safe. A different fallback starts a new wait.
  if (old.current !== next.current && (old.current || next.current !== old.declared)) return false
  session.item = next
  return true
}

export function mountVideoGuard(initial: VideoView): Attachment<VideoView> {
  const sheet = document.createElement('style')
  sheet.textContent = styles
  let view = initial
  let active: Session | undefined
  let fullCover: Cover | undefined
  let selected: Player | undefined
  let suspended = false
  let focused = document.hasFocus()
  let disposed = false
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
    for (const player of players.values()) {
      const { video } = player
      player.layout = {
        score: area(video),
        size: [video.offsetLeft, video.offsetTop, video.offsetWidth, video.offsetHeight],
      }
    }
  }
  const layout =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(() => {
          layout?.disconnect()
          if (disposed) return
          measure()
          refresh(observer.takeRecords(), true)
        })

  function choose(player?: Player) {
    const before = active
    refresh()
    if (disposed || !eligible()) return
    if (player && player !== active?.player) {
      selected = player
      refresh()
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
    if (full && !active?.unlocked && document.documentElement) {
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
      if (current?.unlocked) {
        if (!video.hasAttribute(visible)) video.setAttribute(visible, '')
      } else lock(player)
      if (full || current?.unlocked || !video.parentElement) {
        player.cover?.host.remove()
        player.cover = undefined
        continue
      }
      if (!player.layout) continue
      const cover = (player.cover ??= makeCover(player))
      const host = cover.host
      if (host.parentElement !== video.parentElement) video.after(host)
      const { size } = player.layout
      for (const [i, key] of (['left', 'top', 'width', 'height'] as const).entries()) {
        const value = size[i] + 'px'
        if (host.style[key] !== value) host.style[key] = value
      }
      cover.timer(current?.remaining ?? duration, !!current, view.language === 'vi')
    }
  }

  function refresh(records = observer.takeRecords(), measured = false) {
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
      }
    }
    for (const [video, player] of players) {
      if (video.isConnected && !exempt(video)) continue
      if (!video.isConnected) lock(player)
      video.muted = player.originalMute
      player.cover?.host.remove()
      players.delete(video)
    }
    for (const video of document.querySelectorAll('video')) {
      if (exempt(video)) {
        exemptions.add(video)
        if (!video.hasAttribute(visible)) video.setAttribute(visible, '')
      } else if (!players.has(video)) players.set(video, { video, originalMute: video.muted })
    }
    if (!layout) measure()
    else if (!measured && players.size && root) layout.observe(root)
    const full = !excludedRoute() && dedicated()
    let best: Player | undefined
    let largest = 0
    for (const player of players.values()) {
      const score = player.layout?.score
      if (!score || !identity(player.video).eligible) continue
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
    if (active && (active.player !== best || !sameItem(active))) active = undefined
    if (!active && best) {
      active = { player: best, item: identity(best.video), remaining: duration, unlocked: false }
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

  const observer = new MutationObserver((records) => {
    // Many unrelated feed updates occur between samples. React immediately to
    // players, their context and navigation, not every counter or chat update.
    if (
      !sheet.isConnected ||
      records.some((record) => {
        if (record.target instanceof HTMLVideoElement || record.target instanceof HTMLSourceElement)
          return true
        if (record.type === 'attributes')
          return (
            record.target instanceof Element &&
            (record.target.matches('a') || !!record.target.querySelector('video'))
          )
        return [...record.addedNodes, ...record.removedNodes].some(
          (node) =>
            node instanceof Element &&
            (node.matches('video,attention-video-gate') || node.querySelector('video')),
        )
      })
    )
      refresh(records)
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
      visible,
      ...itemAttributes,
    ],
  })
  const sync = () => refresh()
  function media(event: Event) {
    if (!(event.target instanceof HTMLVideoElement)) return
    if (event.type === 'emptied' && active?.player.video === event.target) active = undefined
    refresh()
  }
  for (const type of ['play', 'playing', 'volumechange', 'emptied', 'loadstart', 'loadedmetadata']) {
    document.addEventListener(type, media, { capture: true, signal })
  }
  window.addEventListener(
    'blur',
    () => {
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
      suspended = true
      refresh()
    },
    { signal },
  )
  window.addEventListener(
    'pageshow',
    () => {
      suspended = false
      focused = document.hasFocus()
      refresh()
    },
    { signal },
  )
  document.addEventListener('visibilitychange', sync, { signal })
  document.addEventListener('scroll', sync, { capture: true, passive: true, signal })
  for (const type of ['popstate', 'hashchange', 'resize']) window.addEventListener(type, sync, { signal })
  window.navigation?.addEventListener('currententrychange', sync, { signal })
  const interval = window.setInterval(sync, 250)
  refresh()
  return {
    update(next) {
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
