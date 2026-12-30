import type { SourceNames } from './source-names'
import type { Language } from '../core/contracts'
import type { Control, History, PageContext, Range, Reflection, Rule, Settings } from './types'
export type InsightStatus = {
  sourceNames?: SourceNames
  generation: number
  settings: Settings
  access: boolean
  remaining?: boolean
  system: boolean
  gaps: string[]
  partial: string[]
  storageError?: boolean
  due?: number
}
export type PopupLocation = {
  tab: number
  page: PageContext
  // An edit address, never proof for measurement or video permissions.
  target?: { scope: string; path: string }
}
export type PopupContext = PopupLocation & {
  sourceName?: string
  disconnected: boolean
  daily?: { used: number; limit: number; warning: number }
  category: string
  savedCategory?: string
  inheritedCategory?: string
  inheritedFrom?: Rule['kind']
  selector: Pick<Rule, 'site' | 'kind' | 'value'>
  rule?: Rule
  feed: Control
  guard: Control
  revision: number
  categories: Settings['categories']
  names: Settings['names']
  filter: boolean
}
export type Change = {
  generation?: number
  settings: Settings
  applyRule?: string
  replace?: Record<string, string>
}
export type Command =
  | { op: 'status' }
  | { op: 'cleanup'; token?: string }
  | { op: 'locate'; type: 'alert' | 'visit'; id: string }
  | { op: 'work' }
  | { op: 'query'; range: Range }
  | { op: 'save'; change: Change; token?: string }
  | { op: 'preview'; change: Change }
  | {
      op: 'visit'
      visit: string
      category?: string
      reflection?: Reflection
      expected: number
      generation: number
    }
  | { op: 'erase'; day?: string; site?: string; expected: number; generation: number }
  | { op: 'popup'; recheck?: boolean }
  | ({ op: 'quick'; rule: Rule; revision: number } & PopupLocation)
  | { op: 'review-open' }
  | { op: 'due' }
export type InsightMessage =
  | { kind: 'insights'; body: Command }
  | { kind: 'insights-pulse' }
  | { kind: 'insights-action'; id: string; action: 'dismiss' | 'work' | 'evidence' | 'review' }
export type Observation = {
  sourceName?: string
  visible: boolean
  document: string
  navigation: string
  page: PageContext
  media: 'guard' | 'playing' | 'none'
}
export type Notice = {
  kind: 'insights-notice'
  id: string
  document: string
  navigation: string
  language: Language
  headline: string
  detail?: string
  fact: string
  label: string
  review?: boolean
}
export type Probe = {
  label?: boolean
  kind: 'insights-probe' | 'insights-detach' | 'insights-clear' | 'insights-seen'
  id?: string
}
type Answer = {
  status: InsightStatus
  cleanup: InsightStatus
  locate: string | null
  work: void
  query: History & { generation: number }
  save: InsightStatus
  preview: number
  visit: void
  erase: void
  popup: PopupContext | null
  quick: void
  'review-open': void
  due: 'daily' | 'weekly' | null
}
export async function insights<C extends Command>(body: C): Promise<Answer[C['op']]> {
  if (body.op !== 'save' && body.op !== 'cleanup') return send(body)
  // The service worker loses transient activation while writing IndexedDB.
  // Only the initiating settings page may restore a narrower, retained grant.
  const token = crypto.randomUUID()
  function restore(
    m: { kind: string; token: string; origins: string[]; remove: string[] },
    sender: chrome.runtime.MessageSender,
    reply: (ok: boolean) => void,
  ) {
    if (m.kind !== 'insights-restore' || m.token !== token || sender.tab || sender.id !== chrome.runtime.id)
      return
    async function narrow() {
      const origins = m.origins
      if (!(await chrome.permissions.contains({ origins }))) return false
      if (!navigator.userActivation.isActive || document.hidden) return false
      if (!(await chrome.permissions.remove({ origins: m.remove }))) return false
      // Chrome silently restores a subset of the grant just released.
      return chrome.permissions.request({ origins })
    }
    void narrow().then(reply, () => reply(false))
    return true
  }
  chrome.runtime.onMessage.addListener(restore)
  try {
    return await send({ ...body, token })
  } finally {
    chrome.runtime.onMessage.removeListener(restore)
  }
}
async function send(body: Command) {
  const reply = await chrome.runtime.sendMessage({ kind: 'insights', body } satisfies InsightMessage)
  if (!reply?.ok) throw Error(reply?.error ?? 'Unavailable')
  return reply.data
}
