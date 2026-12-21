import type { Action, AppState, FeedView, SiteInfo } from './contracts'

export const weatherOrigins = ['https://geocoding-api.open-meteo.com/*', 'https://api.open-meteo.com/*']
export const originsFor = (site: SiteInfo) => site.hosts.map((host) => 'https://' + host + '/*')

export type SiteSnapshot = Omit<FeedView, 'returnToWork' | 'snooze' | 'retryLabel'> & {
  goalId: string | null
  revision: number
}

export type UiMessage = { kind: 'read' } | { kind: 'change'; action: Action }
export type SiteMessage =
  | { kind: 'site-view' }
  | { kind: 'work'; requestId: string; goalId: string | null }
  | { kind: 'snooze'; minutes: number }
export type SiteSignal = { kind: 'attention-refresh' } | { kind: 'attention-detach' }
export type Reply<T> = { ok: true; data: T } | { ok: false; error: string }

export function send(message: UiMessage): Promise<AppState>
export function send(message: SiteMessage): Promise<SiteSnapshot | null>
export async function send(message: UiMessage | SiteMessage) {
  const reply: Reply<AppState | SiteSnapshot | null> = await chrome.runtime.sendMessage(message)
  if (!reply?.ok) throw new Error(reply?.error ?? 'Unavailable')
  return reply.data
}
