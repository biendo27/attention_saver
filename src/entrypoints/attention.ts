import { identify, samePage } from '../insights/context'
import { watchPlayer } from '../insights/facebook-player'
import { pageProof, proofAttributes, proofChanged, sourceLabel, watchFacebookHeader } from '../insights/proof'
import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import { mountFeed } from '../feeds'
import { mountVideoGuard } from '../video'
import { watchDay } from '../browser/day-boundary'
import type { Attachment, FeedView } from '../core/contracts'
import { send, type SiteSignal, type SiteSnapshot } from '../core/protocol'

// Chrome runs this bundle only on granted origins, in the isolated top frame.
export default defineUnlistedScript(() => {
  const local = globalThis as typeof globalThis & {
    __attentionRefresh?: () => void
    __attentionSiteOptIn?: boolean
  }
  if (!local.__attentionSiteOptIn) return
  delete local.__attentionSiteOptIn
  if (local.__attentionRefresh) {
    local.__attentionRefresh()
    return
  }

  let current: SiteSnapshot | null = null
  let feed: Attachment<FeedView> | undefined
  let video: ReturnType<typeof mountVideoGuard> | undefined
  let disposed = false
  let starting = false
  let failed = false
  let request = 0
  let needsQuote = false
  let visit = 0
  let feedPath: string | undefined
  const abort = new AbortController()
  const facebook = /(^|\.)facebook\.com$/.test(location.hostname)
  let routeKey = ''
  let retryPolicy = 0
  const player = watchPlayer(abort.signal, {
    permission: (v) =>
      video?.unlocked(v) ? 'timer' : current?.protection?.guard === 'off' ? 'rule' : undefined,
    change() {
      checkContext()
      video?.sync()
      clearTimeout(retryPolicy)
      const opened = player?.()
      if (opened?.pending && opened.page?.via) {
        // A worker waking during pushState may still see the previous tab URL.
        retryPolicy = window.setTimeout(() => {
          if (player?.() === opened && !disposed && !current?.protection && current?.contextRules)
            void refresh()
        }, 450)
      }
    },
  })
  function opened() {
    const state = player?.()
    if (!state) return
    const policy = current?.protection
    const matched = (state.page?.via || state.page?.clip) && policy && samePage(policy.page, state.page)
    // A matching worker decision finishes the wait. If the user later
    // revokes it, show the lock immediately instead of waiting again.
    if (matched) state.pending = false
    if (state.video && (state.manual || (matched && policy.guard === 'off')))
      return { video: state.video, muted: state.muted }
    if (state.pending && !matched) return 'pending' as const
  }
  function context() {
    const playing = player?.()?.page
    if (playing) return playing
    const url = new URL(location.href)
    return identify(url, pageProof(url, document))
  }
  function checkContext() {
    if (!current?.contextRules || disposed) return
    const key = JSON.stringify(context())
    if (key === routeKey) return
    routeKey = key
    // Discard a scoped relaxation synchronously. The next worker reply must
    // independently match the new location and visible source.
    if (current.protection) render({ ...current, protection: undefined })
    void refresh()
  }
  if (facebook) watchFacebookHeader(abort.signal, checkContext)
  const observer = new MutationObserver((records) => {
    if (proofChanged(records)) checkContext()
  })
  window.navigation?.addEventListener('currententrychange', checkContext, { signal: abort.signal })
  window.addEventListener('popstate', checkContext, { signal: abort.signal })
  function visitPath() {
    const path = location.pathname.replace(/\/+$/, '') || '/'
    if (feedPath !== path) feedPath = undefined
    return path
  }
  // A temporarily missing feed can leave no card to report a route change.
  window.navigation?.addEventListener('currententrychange', visitPath, { signal: abort.signal })
  window.addEventListener('popstate', visitPath, { signal: abort.signal })
  const returnToWork = async () => {
    if (disposed || starting) return
    starting = true
    try {
      await send({ kind: 'work', requestId: crypto.randomUUID(), goalId: current?.goalId ?? null })
      failed = false
    } catch {
      failed = true
      if (current) render(current)
      else video?.update({ language: 'en', goal: null, returnToWork, retryLabel: 'Couldn’t open · Retry' })
      void refresh()
    } finally {
      starting = false
    }
  }

  // Hide and silence Facebook media before the service worker has even woken.
  if (facebook) {
    video = mountVideoGuard({ language: 'en', goal: null, returnToWork }, opened)
  }

  function stop() {
    if (disposed) return
    disposed = true
    observer.disconnect()
    abort.abort()
    clearInterval(health)
    clearTimeout(retryPolicy)
    unwatch()
    if (chrome.runtime?.id) chrome.runtime.onMessage.removeListener(notice)
    delete local.__attentionRefresh
    video?.dispose()
    feed?.dispose()
    current = null
  }

  function render(snapshot: SiteSnapshot | null) {
    if (disposed) return
    if (!snapshot) return stop()
    if (current && snapshot.revision < current.revision) return
    const initialRules = !current?.contextRules && snapshot.contextRules
    current = snapshot
    if (initialRules) {
      observer.observe(document, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: facebook,
        attributeFilter: proofAttributes,
      })
      queueMicrotask(checkContext)
    } else if (!snapshot.contextRules) {
      observer.disconnect()
      routeKey = ''
    }
    const { language, goal, quote, siteId } = snapshot
    const protection =
      snapshot.protection && JSON.stringify(snapshot.protection.page) === JSON.stringify(context())
        ? snapshot.protection
        : undefined
    const preferences =
      protection?.feed === 'off'
        ? { ...snapshot.preferences, enabled: false }
        : protection?.feed === 'on'
          ? { ...snapshot.preferences, snoozedUntil: 0 }
          : snapshot.preferences
    const retryLabel = failed
      ? language === 'vi'
        ? 'Không mở được · Thử lại'
        : 'Couldn’t open · Retry'
      : undefined
    const videoView = { language, goal, returnToWork, retryLabel, theme: preferences.theme }
    if (
      facebook &&
      protection?.guard === 'off' &&
      !protection.page.via &&
      (!protection.page.clip || protection.wholeRoute)
    ) {
      video?.dispose()
      video = undefined
    } else if (facebook && !video) video = mountVideoGuard(videoView, opened)
    else video?.update(videoView)
    const view: FeedView = {
      ...videoView,
      preferences,
      quote,
      siteId,
      async changeQuote(command) {
        const ticket = ++request
        const result = await send({
          kind: 'site-quote',
          command,
          expected: quote?.text,
          page: current?.contextRules ? context() : undefined,
        })
        if (ticket === request) render(result)
      },
    }
    if (feed) feed.update(view)
    else
      feed = mountFeed(view, (visible) => {
        needsQuote = visible
        // A framework can tear down and reinstate the feed on the same route.
        // Only entering the feed from a different route starts another visit.
        const path = visitPath()
        if (visible) {
          if (!feedPath) visit++
          feedPath = path
          if (document.visibilityState === 'visible') void refresh()
        }
      })
  }

  async function refresh() {
    const ticket = ++request
    try {
      const card = needsQuote && document.visibilityState === 'visible'
      const snapshot = await send({
        kind: 'site-view',
        card,
        page: current?.contextRules ? context() : undefined,
        visit: card ? visit : undefined,
      })
      // A newer request might itself lose the worker. Leave the day check pending
      // until a response has actually been used.
      if (request !== ticket) return false
      render(snapshot)
      return true
    } catch {
      // A transient worker restart must never turn off the video lock.
      if (!chrome.runtime?.id) stop()
      // Only fall back to the last work action if no newer quote is on the way.
      else if (ticket === request && needsQuote && current) render(current)
      return false
    }
  }

  function notice(
    signal: SiteSignal | { kind: 'attention-probe' },
    sender: chrome.runtime.MessageSender,
    reply: (data: unknown) => void,
  ) {
    if (signal.kind === 'attention-probe' && sender.id === chrome.runtime.id) {
      const page = context()
      reply({
        visible: !document.hidden,
        document: 'filter',
        navigation: 'filter',
        page,
        sourceName: sourceLabel(page, document) ?? player?.()?.sourceName,
        media: 'none',
      })
    }
    if (signal.kind === 'attention-detach') stop()
    if (signal.kind === 'attention-refresh') void refresh()
    if (signal.kind === 'attention-activated' && needsQuote && !current?.quote) void refresh()
  }

  local.__attentionRefresh = refresh
  chrome.runtime.onMessage.addListener(notice)
  window.addEventListener('pageshow', refresh, { signal: abort.signal })
  window.addEventListener(
    'focus',
    () => {
      if (needsQuote && !current?.quote) void refresh()
    },
    { signal: abort.signal },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'visible') void refresh()
    },
    { signal: abort.signal },
  )
  const unwatch = watchDay(refresh)
  const health = window.setInterval(() => {
    if (!chrome.runtime?.id) stop()
  }, 5000)
  void refresh()
})
