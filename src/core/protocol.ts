import type { Control, PageContext } from '../insights/types'
import type {
  Action,
  AppState,
  DisplayQuote,
  FeedView,
  QuoteChoice,
  SiteInfo,
  SiteTheme,
  SitePreference,
  SiteQuoteChoice,
} from './contracts'

export const lookupOrigin = 'https://geocoding-api.open-meteo.com/*'
export const forecastOrigin = 'https://api.open-meteo.com/*'
export const weatherOrigins = [lookupOrigin, forecastOrigin]
export const originsFor = (site: SiteInfo) => site.hosts.map((host) => 'https://' + host + '/*')

export type SiteSnapshot = Omit<FeedView, 'returnToWork' | 'retryLabel' | 'changeQuote'> & {
  contextRules?: boolean
  protection?: { page: PageContext; feed: Control; guard: Control; wholeRoute?: boolean }
  goalId: string | null
  revision: number
}

// Only the response to an extension page contains the local application state.
export const uiVersion = 2
export type UiView = AppState & {
  uiVersion: typeof uiVersion
  displayedQuote?: DisplayQuote | null
  hiddenQuotes?: number
}
export type PopupView = Pick<AppState, 'schemaVersion' | 'revision' | 'language'> & {
  uiVersion: typeof uiVersion
  theme: SiteTheme
  nextTheme?: number
  sites: Record<string, Pick<SitePreference, 'enabled' | 'snoozedUntil'>>
}
export const reloadMessage = 'Reload Attention to finish updating'
export const isTransient = (error: unknown) => error instanceof Error && error.message === 'Unavailable'
export const isConflict = (error: unknown) => error instanceof Error && error.message === 'Conflict'
export type UiMessage =
  | { kind: 'read' }
  | { kind: 'change'; action: Action }
  | { kind: 'tab-quote'; command: QuoteChoice | 'restore'; expected?: string }
export type SiteMessage =
  | { kind: 'site-view'; card: boolean; visit?: number; page?: PageContext }
  | { kind: 'site-quote'; command: SiteQuoteChoice; expected?: string; page?: PageContext }
  | { kind: 'work'; requestId: string; goalId: string | null }
export type SiteSignal =
  { kind: 'attention-refresh' } | { kind: 'attention-detach' } | { kind: 'attention-activated' }
export type Reply<T> = { ok: true; data: T } | { ok: false; error: string }

function isPopupView(data: UiView | PopupView | SiteSnapshot | null): data is PopupView {
  return !!data && 'sites' in data && 'theme' in data
}

export async function sendPopup(message: UiMessage): Promise<PopupView> {
  const data = await exchange(message)
  if (!isPopupView(data) || data.uiVersion !== uiVersion) throw Error(reloadMessage)
  return data
}

export function send(message: UiMessage): Promise<UiView>
export function send(message: SiteMessage): Promise<SiteSnapshot | null>
export async function send(message: UiMessage | SiteMessage) {
  const data = await exchange(message)
  if (isPopupView(data) || (data && 'schemaVersion' in data && data.uiVersion !== uiVersion))
    throw Error(reloadMessage)
  return data
}
async function exchange(message: UiMessage | SiteMessage) {
  let reply: Reply<UiView | PopupView | SiteSnapshot | null>
  try {
    reply = await chrome.runtime.sendMessage(message)
  } catch {
    throw Error(chrome.runtime?.id ? 'Unavailable' : reloadMessage)
  }
  if (!reply?.ok) throw new Error(reply?.error ?? 'Unavailable')
  // A cold restart after replacing an unpacked build can briefly serve the
  // previous worker. Never hydrate Weather or the switches from its old grants.
  if (reply.data && 'schemaVersion' in reply.data && reply.data.schemaVersion !== 2)
    throw new Error(reloadMessage)
  return reply.data
}
