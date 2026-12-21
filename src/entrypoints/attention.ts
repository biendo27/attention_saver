import { defineUnlistedScript } from 'wxt/utils/define-unlisted-script'
import { mountFeed } from '../feeds'
import { mountVideoGuard } from '../video'
import type { Attachment, FeedView, VideoView } from '../core/contracts'
import { send, type SiteSignal, type SiteSnapshot } from '../core/protocol'

// Chrome runs this bundle only on granted origins, in the isolated top frame.
export default defineUnlistedScript(() => {
  const local = globalThis as typeof globalThis & { __attentionRefresh?: () => void }
  if (local.__attentionRefresh) {
    local.__attentionRefresh()
    return
  }

  let current: SiteSnapshot | null = null
  let feed: Attachment<FeedView> | undefined
  let video: Attachment<VideoView> | undefined
  let disposed = false
  let starting = false
  let request = 0
  const abort = new AbortController()
  const returnToWork = async () => {
    if (disposed || starting) return
    starting = true
    try {
      await send({ kind: 'work', requestId: crypto.randomUUID(), goalId: current?.goalId ?? null })
    } catch {
      void refresh()
    } finally {
      starting = false
    }
  }

  // Hide and silence Facebook media before the service worker has even woken.
  if (/(^|\.)facebook\.com$/.test(location.hostname)) {
    video = mountVideoGuard({ language: 'en', goal: null, returnToWork })
  }

  function stop() {
    if (disposed) return
    disposed = true
    abort.abort()
    clearInterval(health)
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
    current = snapshot
    const { language, goal, preferences, quote, siteId } = snapshot
    const videoView = { language, goal, returnToWork }
    video?.update(videoView)
    const view: FeedView = {
      ...videoView,
      preferences,
      quote,
      siteId,
      snooze(minutes) {
        void send({ kind: 'snooze', minutes })
          .then(render)
          .catch(() => void refresh())
      },
    }
    if (feed) feed.update(view)
    else feed = mountFeed(view)
  }

  async function refresh() {
    const ticket = ++request
    try {
      const snapshot = await send({ kind: 'site-view' })
      if (request === ticket) render(snapshot)
    } catch {
      // A transient worker restart must never turn off the video lock.
      if (!chrome.runtime?.id) stop()
    }
  }

  function notice(signal: SiteSignal) {
    if (signal.kind === 'attention-detach') stop()
    if (signal.kind === 'attention-refresh') void refresh()
  }

  local.__attentionRefresh = refresh
  chrome.runtime.onMessage.addListener(notice)
  window.addEventListener('pageshow', refresh, { signal: abort.signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'visible') void refresh()
    },
    { signal: abort.signal },
  )
  const health = window.setInterval(() => {
    if (!chrome.runtime?.id) stop()
  }, 5000)
  void refresh()
})
