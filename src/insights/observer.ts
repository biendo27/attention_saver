import { tabReply } from './tab-message'
import type { AppState } from '../core/contracts'
import { allowed, eligible, identify, samePage } from './context'
import type { Observation, Probe } from './protocol'
import { policy } from './rules'
import type { Settings, Sample } from './types'
import { access } from './access'

export async function foreground(settings: Settings, tracking = true) {
  const window = await chrome.windows.getLastFocused()
  // Chrome can move OS focus to the action popup itself. Only the explicit
  // popup command may inspect its underlying active tab in that state.
  if (
    (tracking && !window.focused) ||
    window.id === undefined ||
    window.incognito ||
    window.state === 'minimized'
  )
    return
  const [tab] = await chrome.tabs.query({ active: true, windowId: window.id })
  if (tab?.id === undefined || !tab.url || tab.incognito || tab.discarded) return
  const url = new URL(tab.url)
  if (!eligible(url) || (tracking && !allowed(url.hostname, settings))) return
  let observation = await tabReply<Observation>(tab.id, {
    kind: 'insights-probe',
    label: !tracking,
  } satisfies Probe)
  if (!observation && !tracking)
    observation = await tabReply<Observation>(tab.id, { kind: 'attention-probe' })
  if (
    observation &&
    (!observation.visible || !observation.document || !observation.navigation || !observation.page)
  )
    return
  const page = identify(url, observation?.page?.scope, observation?.page?.via)
  // An existing tab can outlive its content script during an extension
  // reload. Only the toolbar can still address a direct group rule.
  if (!observation && (tracking || page.area !== 'group')) return
  if (observation && !samePage(page, observation.page)) return
  // A blur, switch or lock queued while Chrome resolves these calls must
  // still be able to close this observation at the time of the event.
  const observedAt = Date.now()
  const [current, focused, idle] = await Promise.all([
    chrome.tabs.get(tab.id).catch(() => undefined),
    chrome.windows.getLastFocused(),
    tracking ? chrome.idle?.queryState(settings.idleSeconds) : undefined,
  ])
  if (focused.id !== window.id || (tracking && !focused.focused) || focused.state === 'minimized') return
  if (!current?.active || current.discarded || current.url !== url.href || current.windowId !== window.id)
    return
  // Only the popup gets this transient label. Never put it in PageContext or history.
  const sourceName =
    !tracking && page.site === 'facebook.com' && page.verified ? observation?.sourceName : undefined
  return { page, observation, tab: tab.id, url, observedAt, idle, sourceName }
}
export async function observe(settings: Settings, state: AppState, now: number) {
  if (!settings.enabled || !(await access(settings)) || !chrome.idle) return
  const current = await foreground(settings)
  if (!current?.observation) return
  const { observation, page, tab, url, observedAt, idle } = current
  if (!idle || idle === 'locked' || (idle === 'idle' && observation.media !== 'playing')) return
  const timer = state.timer
  const focus =
    timer?.phase === 'focus' && timer.startedAt !== null && timer.startedAt + timer.remainingMs > now
      ? { id: timer.id, until: timer.startedAt + timer.remainingMs }
      : undefined
  const goal = state.goal
  const work = goal && !goal.done && goal.url && new URL(goal.url).href === url.href ? goal.id : undefined
  const sample: Sample = {
    page,
    tab,
    focus,
    work,
    media: observation.media,
    document: observation.document,
    navigation: observation.navigation,
    scopeVersion: settings.scopeVersion,
    decision: policy(settings)(page).decision,
  }
  return { sample, observedAt }
}
