// The background owns the state. Panels submit narrow commands, not whole snapshots.
export type Language = 'en' | 'vi'
export type Labels = Record<Language, string>
export type SiteTheme = 'system' | 'light' | 'dark'
export type Goal = { id: string; text: string; url: string; done: boolean }
export type Task = { id: string; text: string; done: boolean }
export type QuickLink = { id: string; title: string; url: string }
export type City = { name: string; latitude: number; longitude: number }
export type Quote = { text: string; author: string }
export type DisplayQuote = Quote & { enabled: boolean; hasNext: boolean }
export type QuoteChoice = 'next' | 'hide' | 'show'
export type SiteQuoteChoice = QuoteChoice | 'settings' | 'light' | 'dark'
export type QuoteList = { id: string; name: string; enabled: boolean; quotes: Quote[] }
export type Quotes = { builtIn: boolean; lists: QuoteList[] }

export interface Preferences {
  name: string
  showClock: boolean
  clock24: boolean
  showGreeting: boolean
  showWeather: boolean
  city: City | null
  celsius: boolean
  showQuote: boolean
  showPhoto: boolean
  theme: SiteTheme | 'sun'
  focusMinutes: number
  breakMinutes: number
}

export interface Timer {
  id: string
  phase: 'focus' | 'break'
  // Remaining time as of startedAt. A paused timer has startedAt === null.
  photoAt?: number
  startedAt: number | null
  remainingMs: number
  durationMs: number
}
export interface SitePreference {
  enabled: boolean
  theme: SiteTheme
  regions: Record<string, boolean>
  snoozedUntil: number
}
export interface AppState {
  onlinePhotos?: boolean
  schemaVersion: 2
  revision: number
  day: string // local YYYY-MM-DD, with 04:00 as the start of a day
  language: Language
  goal: Goal | null
  prefs: Preferences
  tasks: Task[]
  links: QuickLink[]
  notes: string
  timer: Timer | null
  focusMs: Record<string, number> // accumulated time excluding current running segment
  sites: Record<string, SitePreference>
  quotes: Quotes
  lastStartId?: string
}
type SaveItem<T extends { id: string }> = {
  id: string
  patch: Partial<Omit<T, 'id'>>
  previous: Partial<Omit<T, 'id'>> | null
}

export type Action =
  | { type: 'language'; value: Language }
  | { type: 'online-photos'; enabled: boolean }
  | { type: 'preferences'; patch: Partial<Preferences> }
  | { type: 'goal'; day: string; expectedId: string | null; text: string; url: string }
  | { type: 'goal-edit'; id: string; text: string; url: string }
  | { type: 'goal-done'; id: string; done: boolean }
  | { type: 'goal-clear'; id: string }
  | ({ type: 'task-save' } & SaveItem<Task>)
  | { type: 'task-remove'; previous: Task }
  | ({ type: 'link-save' } & SaveItem<QuickLink>)
  | { type: 'link-remove'; previous: QuickLink }
  | { type: 'move-item'; list: 'tasks' | 'links'; id: string; anchor: string; after: boolean }
  | { type: 'notes'; text: string; previous: string }
  | { type: 'start'; goalId: string | null; requestId: string }
  | { type: 'pause' | 'resume' | 'stop' | 'skip-break'; timerId: string }
  | { type: 'site'; siteId: string; patch: Partial<SitePreference> }
  | { type: 'quote-built-in'; enabled: boolean }
  | { type: 'quote-list'; previous: QuoteList | null; list: QuoteList | null }
export type Dispatch = (action: Action) => Promise<void>

export interface DashboardProps {
  refresh: () => Promise<AppState>
  state: AppState
  dispatch: Dispatch
  photo: { url: string; credit: string; caption: Labels; source: string; tone: 'low-light' | 'daylight' }
  quote: DisplayQuote | null
  hiddenQuotes: number
  changeQuote: (command: QuoteChoice | 'restore') => Promise<void>
  feedSettings: import('react').ReactNode
  initialPanel?: 'insights' | 'feeds' | 'settings' | 'quotes'
  // Weather helpers handle optional browser grants and requests to Open-Meteo.
  findCities: (query: string) => Promise<City[]>
  getWeather: (
    city: City,
  ) => Promise<{ temperatureC: number; code: number; isDay: boolean; updatedAt: number; stale: boolean }>
  search: (query: string) => Promise<void>
}
export interface FeedSettingsProps {
  state: AppState
  dispatch: Dispatch
  toggleSite: (id: string, enabled: boolean) => Promise<void>
}
export interface SiteInfo {
  id: string
  name: string
  hosts: string[] // exact host names, without scheme
  regions: { id: string; label: Labels; defaultOn: boolean }[]
}
export interface VideoView {
  theme?: SiteTheme
  retryLabel?: string
  language: Language
  goal: Pick<Goal, 'text' | 'done'> | null
  returnToWork: () => void
}
export interface FeedView extends VideoView {
  siteId: string
  preferences: SitePreference
  quote: DisplayQuote | null
  changeQuote: (command: SiteQuoteChoice) => Promise<void>
}
export interface Attachment<T> {
  update: (view: T) => void
  dispose: () => void
}
