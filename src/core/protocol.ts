import type {
  Action,
  AppState,
  DisplayQuote,
  FeedView,
  QuoteChoice,
  SiteInfo,
  SiteQuoteChoice,
} from './contracts'

export const lookupOrigin = 'https://geocoding-api.open-meteo.com/*'
export const forecastOrigin = 'https://api.open-meteo.com/*'
export const weatherOrigins = [lookupOrigin, forecastOrigin]
export const originsFor = (site: SiteInfo) => site.hosts.map((host) => 'https://' + host + '/*')

export type SiteSnapshot = Omit<FeedView, 'returnToWork' | 'retryLabel' | 'changeQuote'> & {
  goalId: string | null
  revision: number
}

// Only the response to an extension page contains the local application state.
export type UiView = AppState & { displayedQuote?: DisplayQuote | null; hiddenQuotes?: number }
export type UiMessage =
  | { kind: 'read' }
  | { kind: 'change'; action: Action }
  | { kind: 'tab-quote'; command: QuoteChoice | 'restore'; expected?: string }
export type SiteMessage =
  | { kind: 'site-view'; card: boolean; visit?: number }
  | { kind: 'site-quote'; command: SiteQuoteChoice; expected?: string }
  | { kind: 'work'; requestId: string; goalId: string | null }
export type SiteSignal =
  { kind: 'attention-refresh' } | { kind: 'attention-detach' } | { kind: 'attention-activated' }
export type Reply<T> = { ok: true; data: T } | { ok: false; error: string }

export function send(message: UiMessage): Promise<UiView>
export function send(message: SiteMessage): Promise<SiteSnapshot | null>
export async function send(message: UiMessage | SiteMessage) {
  const reply: Reply<UiView | SiteSnapshot | null> = await chrome.runtime.sendMessage(message)
  if (!reply?.ok) throw new Error(reply?.error ?? 'Unavailable')
  // A cold restart after replacing an unpacked build can briefly serve the
  // previous worker. Never hydrate Weather or the switches from its old grants.
  if (reply.data && 'schemaVersion' in reply.data && reply.data.schemaVersion !== 2)
    throw new Error('Reload Attention to finish updating')
  return reply.data
}
