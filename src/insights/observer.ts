import { tabReply } from './tab-message'
import type { AppState } from '../core/contracts'
import { allowed, eligible, identify, samePage, facebookHosts, youtubeHosts } from './context'
import type { Observation, Probe } from './protocol'
import { policy } from './rules'
import type { Settings, Sample } from './types'
import { directTarget } from './popup-rule'
import { address } from './source-address'
import { displayName, type SourceNames } from './source-names'
import { access } from './access'

function loaded(tab: chrome.tabs.Tab) {
  return tab.status === 'complete' && !tab.pendingUrl
}

export async function foreground(
  settings: Settings,
  tracking = true,
  saved?: Set<string>,
  names?: SourceNames,
) {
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
  // Request a heading on the existing probe only when a direct, saved
  // source still needs a display name. The response must pass proof below.
  const target =
    tracking && saved?.size && (facebookHosts.includes(url.hostname) || youtubeHosts.includes(url.hostname))
      ? address(url)
      : undefined
  const learn =
    target?.scope &&
    ['group', 'profile', 'channel'].includes(target.area) &&
    saved?.has(target.scope) &&
    !names?.[target.scope]
  const label = !tracking || !!learn
  let observation = await tabReply<Observation>(tab.id, {
    kind: 'insights-probe',
    label,
  } satisfies Probe)
  if (!observation && !tracking)
    observation = await tabReply<Observation>(tab.id, { kind: 'attention-probe' })
  if (
    observation &&
    (!observation.visible || !observation.document || !observation.navigation || !observation.page)
  )
    return
  const page = identify(url, observation?.page?.scope, observation?.page?.via, observation?.page?.clip)
  // A script can be absent during navigation. Recheck a missing reply
  // only on a loaded page. The toolbar can still edit a direct source rule.
  if (!observation && (tracking ? !loaded(tab) : !directTarget(url))) return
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
  if (tracking && !observation && !loaded(current)) return
  const sourceName = label && page.verified && page.scope ? displayName(observation?.sourceName) : undefined
  return { page, observation, tab: tab.id, url, observedAt, idle, sourceName }
}
export async function observe(
  settings: Settings,
  state: AppState,
  now: number,
  saved?: Set<string>,
  names?: SourceNames,
  previous?: Sample,
) {
  if (!settings.enabled || !(await access(settings)) || !chrome.idle) return
  const current = await foreground(settings, true, saved, names)
  if (!current) return
  const { observation, page, tab, url, observedAt, idle } = current
  // Missing evidence can interrupt even passive playback. Use the last
  // observation only to flag uncertainty, never to extend a visit.
  if (!observation) {
    const interrupted =
      idle === 'idle' &&
      previous?.tab === tab &&
      previous.media === 'playing' &&
      previous.page.site === page.site &&
      previous.page.area === page.area
    return idle === 'active' || interrupted ? null : undefined
  }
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
  return { sample, observedAt, sourceName: current.sourceName }
}
