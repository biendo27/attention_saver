import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import { identify, facebookHosts, youtubeHosts } from '../insights/context'
import { watchPlayer } from '../insights/facebook-player'
import { pageProof, proofAttributes, proofChanged, sourceLabel, watchFacebookHeader } from '../insights/proof'
import type { InsightMessage, Notice, Observation, Probe } from '../insights/protocol'
import { showNotice, placeNotice, nativeVisibility } from '../insights/notice'
import { heartbeatMs } from '../insights/tracker'
import { playbackProbe } from '../insights/playback'

export default defineUnlistedScript(() => {
  if (window !== window.top || chrome.extension.inIncognitoContext) return
  const local = globalThis as typeof globalThis & { __insightsStop?: () => void }
  local.__insightsStop?.()
  const abort = new AbortController()
  const options = { signal: abort.signal }
  const doc = crypto.getRandomValues(new Uint32Array(4)).join('-')
  const special = facebookHosts.includes(location.hostname) || youtubeHosts.includes(location.hostname)
  let route = 0
  let href = location.href
  let lastKey = ''
  let banner: ReturnType<typeof showNotice> | undefined
  let noticeId = ''
  let due = 0
  let pending = 0
  let settle = 0
  let displayed = 0
  const playing = playbackProbe()
  const player = watchPlayer(abort.signal, { change: changed })
  function inView(el: Element) {
    const box = el.getBoundingClientRect()
    return (
      box.width > 0 &&
      box.height > 0 &&
      box.bottom > 0 &&
      box.right > 0 &&
      box.top < innerHeight &&
      box.left < innerWidth &&
      el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) !== false
    )
  }
  function reachable(node: HTMLElement) {
    if (!node.isConnected || !inView(node) || !node.matches(':popover-open')) return false
    const box = node.getBoundingClientRect()
    const root = node.getRootNode() as Document | ShadowRoot
    return root.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === node
  }
  function media(): Observation['media'] {
    // Another Feed player can have a visible gate next to the current clip.
    const active = player?.()
    if (active?.page?.clip && active.video) {
      if (playing(active.video, inView)) return 'playing'
      if (inView(active.video)) return 'none'
    }
    for (const gate of document.querySelectorAll('attention-video-gate')) if (inView(gate)) return 'guard'
    if (active?.page?.clip) return 'none'
    for (const video of document.querySelectorAll('video')) {
      if (playing(video, inView)) return 'playing'
    }
    return 'none'
  }
  function context() {
    const selected = player?.()?.page
    if (selected) return selected
    const url = new URL(location.href)
    return identify(url, special ? pageProof(url, document) : undefined)
  }
  function clear() {
    banner?.remove()
    banner = undefined
    noticeId = ''
    displayed = 0
  }
  function sample(): Observation {
    const transition = player?.()
    const visible =
      (!transition || !!transition.page) &&
      document.visibilityState === 'visible' &&
      !('prerendering' in document && document.prerendering)
    return {
      document: doc,
      navigation: String(route),
      visible,
      page: context(),
      media: visible ? media() : 'none',
    }
  }
  async function send(message: InsightMessage) {
    const reply = await chrome.runtime.sendMessage(message)
    if (!reply?.ok) throw Error()
    return reply.data
  }
  function pulse() {
    if (!chrome.runtime?.id) return stop()
    if (abort.signal.aborted) return
    if (document.hidden) clear()
    void send({ kind: 'insights-pulse' })
      .then((ms) => {
        clearTimeout(due)
        if (typeof ms === 'number' && ms > 0 && ms < heartbeatMs && !abort.signal.aborted)
          due = window.setTimeout(pulse, ms)
      })
      .catch(() => {
        if (!chrome.runtime?.id) stop()
      })
  }
  function navigate() {
    if (location.href === href) {
      if (special) changed()
      return
    }
    href = location.href
    route++
    clear()
    lastKey = ''
    pulse()
  }
  function changed() {
    if (pending || document.hidden) return
    pending = window.setTimeout(() => {
      pending = 0
      const key =
        JSON.stringify(context()) +
        '|' +
        !!player?.() +
        '|' +
        !!document.querySelector('attention-video-gate')
      if (key === lastKey) return
      lastKey = key
      pulse()
    }, 120)
  }
  function message(m: Probe | Notice, sender: chrome.runtime.MessageSender, reply: (value: unknown) => void) {
    if (sender.id !== chrome.runtime.id) return
    if (m.kind === 'insights-probe') {
      const observation = sample()
      if (m.label) observation.sourceName = sourceLabel(observation.page, document) ?? player?.()?.sourceName
      reply(observation)
    }
    if (m.kind === 'insights-detach') stop()
    if (m.kind === 'insights-clear') clear()
    if (m.kind === 'insights-seen') reply(noticeId === m.id && banner?.host.isConnected ? displayed : 0)
    if (m.kind !== 'insights-notice') return
    if (
      m.document !== doc ||
      m.navigation !== String(route) ||
      document.hidden ||
      !document.documentElement
    ) {
      reply(false)
      return
    }
    if (m.review && banner?.host.isConnected && noticeId !== m.id) {
      reply(false)
      return
    }
    if (noticeId !== m.id) {
      clear()
      noticeId = m.id
      banner = showNotice(m, (action) => {
        // A trusted click also proves visibility if the fullscreen observer
        // timed out before this visit lost and regained focus.
        displayed ||= Date.now()
        return send({ kind: 'insights-action', id: m.id, action })
      })
    }
    const node = banner?.host
    function confirm(visible: boolean | undefined) {
      if (!node) return reply(false)
      // A fullscreen visibility check can outlive a route or tab change.
      // Once shown, missing proof is ambiguous and must not trigger a retry.
      if (node !== banner?.host || document.hidden) return reply(null)
      if (visible) displayed ||= Date.now()
      if (visible === false) clear()
      reply(visible ?? null)
    }
    if (node?.hasAttribute('data-native-player')) {
      void nativeVisibility(node).then(confirm, () => confirm(undefined))
      return true
    }
    confirm(!!node && reachable(node))
  }
  if (facebookHosts.includes(location.hostname)) watchFacebookHeader(abort.signal, changed)
  const watcher = new MutationObserver((records) => {
    if (!pending && proofChanged(records)) changed()
  })
  if (special)
    watcher.observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: facebookHosts.includes(location.hostname),
      attributeFilter: proofAttributes,
    })
  chrome.runtime.onMessage.addListener(message)
  for (const event of ['focus', 'pageshow', 'pagehide']) window.addEventListener(event, pulse, options)
  function visibility() {
    pulse()
    // Tab activation can precede both the content script and Chrome's
    // updated sender metadata. Confirm the foreground after activation settles.
    clearTimeout(settle)
    if (!document.hidden)
      settle = window.setTimeout(() => {
        if (!document.hidden) pulse()
      }, 180)
  }
  document.addEventListener('visibilitychange', visibility, options)
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (banner?.host.isConnected) placeNotice(banner.host)
      pulse()
    },
    options,
  )
  for (const event of ['playing', 'pause', 'ended'])
    document.addEventListener(event, pulse, { ...options, capture: true })
  if (window.navigation) window.navigation.addEventListener('currententrychange', navigate, options)
  else window.addEventListener('popstate', navigate, options)
  const clock = window.setInterval(() => {
    if (!chrome.runtime?.id) stop()
    else if (!document.hidden) pulse()
  }, heartbeatMs)
  function stop() {
    clear()
    abort.abort()
    clearInterval(clock)
    clearTimeout(pending)
    clearTimeout(settle)
    clearTimeout(due)
    watcher.disconnect()
    if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(message)
    delete local.__insightsStop
  }
  local.__insightsStop = stop
  if (!document.hidden) visibility()
})
