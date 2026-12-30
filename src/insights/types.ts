export const groups = ['valuable', 'wasted', 'neutral', 'unclassified'] as const
export type Group = (typeof groups)[number]
export const areas = [
  'home',
  'page',
  'feed',
  'groups',
  'group',
  'member',
  'profile',
  'post',
  'reels',
  'videos',
  'messages',
  'search',
  'channel',
  'watch',
  'shorts',
] as const
export type Area = (typeof areas)[number]
export interface PageContext {
  site: string
  area: Area
  // Only verified, canonical identities are eligible for exceptions or reopening.
  scope?: string
  page?: string
  // Canonical source of a single video opened in Facebook's in-page player.
  via?: string
  // Numeric ID of a video whose source was verified inside its own player.
  clip?: string
  verified: boolean
}
export type Category = { id: string; name: string; group: Group }
export type Control = 'inherit' | 'on' | 'off'
export type RuleKind = 'page' | 'scope' | 'area' | 'site'
export type Rule = {
  id: string
  // User-chosen name for this rule only. Never copied into a decision.
  nickname?: string
  site: string
  kind: RuleKind
  value: string
  category: string | null
  feed: Control
  guard: Control
}
export type Budget = { id: string; kind: 'all' | 'site' | 'category'; value: string; minutes: number }
export type Settings = {
  revision: number
  enabled: boolean
  mode: 'all' | 'selected'
  include: string[]
  exclude: string[]
  idleSeconds: number
  categories: Category[]
  names: Partial<Record<Group, string>>
  rules: Rule[]
  rememberNames?: boolean
  budgets: Budget[]
  warning: number
  onPage: boolean
  notifications: boolean
  intensity: number
  profanity: boolean
  askAfter: number
  dailyReview: boolean
  reviewHour: number
  weeklyDay: number
  scopeVersion: number
}
export type Decision = {
  category: string
  group: Group
  rule?: Pick<Rule, 'kind' | 'value' | 'id'>
  version: number
  manual?: boolean
}
export const motives = [
  'habit',
  'bored',
  'avoidance',
  'break',
  'research',
  'notification',
  'work',
  'other',
] as const
export type Motive = (typeof motives)[number]
export type Reflection = { motive?: Motive; note?: string; unplanned?: boolean; skipped?: boolean }
export type Sample = {
  page: PageContext
  decision: Decision
  document: string
  navigation: string
  tab: number
  focus?: { id: string; until: number }
  media: 'guard' | 'playing' | 'none'
  work?: string
  scopeVersion: number
}
export type Segment = {
  id: string
  visit: string
  chain: string
  start: number
  end: number
  day: string
  offset: number
  page: PageContext
  original: Decision
  decision: Decision
  reflection?: Reflection
  focusId?: string
  media: Sample['media']
  work?: string
  scopeVersion: number
}
export type Aggregate = { day: string; site: string; group: Group; ms: number }
export type Delivery = {
  id: string
  day: string
  channel: 'page' | 'system'
  requested: number
  generation?: number
  retried?: number
  navigationFailed?: boolean
  accepted?: number
  displayed?: number
  clicked?: number
  action?: 'evidence' | 'work' | 'dismiss'
  returned?: number
  target?: string
  failed?: boolean
  visit: string
  chain: string
  hits: Hit[]
}
export type Hit = { budget: Budget; threshold: number; used: number }
export type Range = { from: string; to: string }
export type History = { segments: Segment[]; totals: Aggregate[]; deliveries: Delivery[] }
