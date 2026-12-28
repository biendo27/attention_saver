import type { AppState } from '../core/contracts'
import { originsFor, weatherOrigins, forecastOrigin } from '../core/protocol'
import { sites } from '../feeds/catalog'
import { allowed, eligible, matchesHost } from './context'
import type { Settings } from './types'

const registration = 'insights-observer'
const files = ['insights.js']
export const webOrigins = ['https://*/*', 'http://*/*']
function patterns(sites: string[]) {
  return sites.flatMap((host) => ['https://*.' + host + '/*', 'http://*.' + host + '/*'])
}
export function trackingOrigins(settings: Settings) {
  return settings.mode === 'all' ? webOrigins : patterns(settings.include)
}
export function grants(settings: Settings): chrome.permissions.Permissions {
  return { origins: trackingOrigins(settings), permissions: ['idle'] }
}
export async function access(settings: Settings) {
  return !!trackingOrigins(settings).length && chrome.permissions.contains(grants(settings))
}
export function canNotify() {
  return chrome.permissions.contains({ permissions: ['notifications'] })
}
function covers(pattern: string, origin: string) {
  if (pattern === origin) return true
  const [scheme, host] = pattern.split('://')
  const [protocol, address] = origin.split('://')
  if (protocol !== scheme) return false
  if (host === '*/*') return true
  return host.startsWith('*.') && matchesHost(address.replace(/^\*\./, '').split('/')[0], host.slice(2, -2))
}
export function unusedFilterOrigins(origins: string[], settings?: Settings) {
  const stillNeeded = settings?.enabled ? trackingOrigins(settings) : []
  return origins.filter((origin) => !stillNeeded.some((pattern) => covers(pattern, origin)))
}

// Only Insights requests wildcard origins. Chrome drops covered grants
// when a wildcard goes away, even if the user granted the narrow ones first.
function trackingHost(pattern: string) {
  return pattern.startsWith('https://*') || pattern.startsWith('http://*')
}
export async function remainingAccess(settings: Settings) {
  const held = await chrome.permissions.getAll()
  const required = settings.enabled ? trackingOrigins(settings) : []
  return !!(
    held.origins?.some((o) => trackingHost(o) && !required.includes(o)) ||
    held.permissions?.some(
      (p) =>
        (p === 'idle' && !settings.enabled) ||
        (p === 'notifications' && (!settings.enabled || !settings.notifications)),
    )
  )
}
export async function releaseTracking(after: Settings, state: AppState, token?: string) {
  const next = after.enabled ? trackingOrigins(after) : []
  const grants = await chrome.permissions.getAll()
  const held = grants.origins ?? []
  const retained = [
    ...next,
    ...sites.filter((site) => state.sites[site.id]?.enabled).flatMap(originsFor),
    ...weatherOrigins.filter(
      (o) => held.includes(o) || (o === forecastOrigin && state.prefs.showWeather && state.prefs.city),
    ),
  ]
  const candidates = held.filter((o) => trackingHost(o) && !next.includes(o))
  // Revocation outside an extension page has no gesture to restore grants.
  // Keep a shared grant only until the user can release it in Settings.
  const shared = candidates.filter((o) => retained.some((target) => covers(o, target)))
  const removed = candidates.filter((o) => !shared.includes(o))
  const permissions: ('idle' | 'notifications')[] = []
  if (!after.enabled && grants.permissions?.includes('idle')) permissions.push('idle')
  if ((!after.enabled || !after.notifications) && grants.permissions?.includes('notifications'))
    permissions.push('notifications')
  if (removed.length || permissions.length) await chrome.permissions.remove({ origins: removed, permissions })
  if (!shared.length || !token) return
  const keep = [...new Set(retained)].filter((o) => shared.some((p) => covers(p, o)))
  // The page checks its own live gesture before touching shared permissions.
  // If it has closed, the still-needed grant remains available to the filter.
  await chrome.runtime
    .sendMessage({ kind: 'insights-restore', token, origins: keep, remove: shared })
    .catch(() => false)
  if (!(await chrome.permissions.contains({ origins: keep }))) throw Error('Permission denied')
}
export async function syncObserver(settings: Settings, refresh = false) {
  const found = (await chrome.scripting.getRegisteredContentScripts({ ids: [registration] }))[0]
  const enabled = settings.enabled && (await access(settings))
  const matches = trackingOrigins(settings)
  const excludeMatches = patterns(settings.exclude)
  const changed =
    !!found &&
    (JSON.stringify(found.matches?.slice().sort()) !== JSON.stringify(matches.slice().sort()) ||
      JSON.stringify(found.excludeMatches?.slice().sort() ?? []) !==
        JSON.stringify(excludeMatches.slice().sort()) ||
      found.js?.join() !== files.join())
  if (found && (!enabled || changed)) await chrome.scripting.unregisterContentScripts({ ids: [registration] })
  if (enabled && (!found || changed))
    await chrome.scripting.registerContentScripts([
      {
        id: registration,
        js: files,
        matches,
        excludeMatches,
        runAt: 'document_start',
        persistAcrossSessions: true,
      },
    ])
  if (!found && !enabled && !refresh) return
  if (found && enabled && !changed && !refresh) return
  for (const tab of await chrome.tabs.query({})) {
    if (tab.id === undefined || tab.discarded || tab.incognito) continue
    if (enabled && tab.url && eligible(new URL(tab.url)) && allowed(new URL(tab.url).hostname, settings)) {
      void chrome.scripting.executeScript({ target: { tabId: tab.id }, files }).catch(() => {})
    } else {
      void chrome.tabs.sendMessage(tab.id, { kind: 'insights-detach' }, { frameId: 0 }).catch(() => {})
    }
  }
}
