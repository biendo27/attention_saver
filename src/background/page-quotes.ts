import { record } from '../core/state-validation'
import type { AppState, DisplayQuote, QuoteChoice } from '../core/contracts'
import { customKey, drawQuote, quotePool } from '../feeds/quotes'

type Slot = { tab: number; document: string; key: string; held?: boolean }
export type QuoteHistory = Map<string, Slot[]>
type Options = {
  siteId?: string
  command?: QuoteChoice | 'restore'
  expected?: string
}
type Result = { quote: DisplayQuote | null; hiddenQuotes: number; changed: boolean }

// Local preference, separate from user-authored collections and never exported in a CSV.
type Visibility = { version: 1; hidden: string[] }
function valid(value: unknown): value is Visibility {
  return (
    record(value) &&
    value.version === 1 &&
    Array.isArray(value.hidden) &&
    value.hidden.every((key) => typeof key === 'string')
  )
}
export function pruneVisibility(state: AppState, value?: unknown): Visibility | undefined {
  if (!valid(value) || !value.hidden.length) return
  const hidden = new Set(value.hidden)
  const present = new Set(state.quotes.lists.flatMap((list) => list.quotes.map((q) => customKey(q.text))))
  for (const key of hidden) if (key.startsWith('custom:') && !present.has(key)) hidden.delete(key)
  if (hidden.size !== value.hidden.length) return { version: 1, hidden: [...hidden] }
}

// All calls are serialized by the background worker. Chrome keeps this small
// per-document history in memory across worker restarts, not in the user's data.
export async function pageQuote(
  state: AppState,
  visibility: unknown,
  sender: chrome.runtime.MessageSender,
  options: Options,
  history: QuoteHistory,
): Promise<Result> {
  const { siteId, command, expected } = options
  const tab = sender.tab?.id ?? -1
  const document = sender.documentId ?? 'tab:' + tab
  const storageKey = 'quoteSlots:' + (siteId || 'newtab')
  if (visibility !== undefined && !valid(visibility) && command && command !== 'next')
    throw Error('Unsupported quote preferences')
  const hidden = new Set(valid(visibility) ? visibility.hidden : [])
  const source = quotePool(state.language, state.quotes, siteId)
  let slots = history.get(storageKey)
  if (!slots) {
    const saved = (await chrome.storage.session.get(storageKey).catch(() => ({}) as Record<string, unknown>))[
      storageKey
    ]
    slots = Array.isArray(saved)
      ? saved.filter((s) => s && typeof s.document === 'string' && typeof s.key === 'string')
      : []
    history.set(storageKey, slots)
  }
  const current = slots.find((s) => s.document === document)
  const previous = slots.find((s) => s.tab === tab)
  const selected = current && source.find((q) => q.key === current.key)
  let changed = false
  let held = current?.held ?? false
  if (command === 'restore') {
    changed = hidden.size > 0
    hidden.clear()
  } else if (command === 'hide' || command === 'show') {
    if (!selected || selected.text !== expected) throw Error('Quote changed')
    held = command === 'hide'
    if (held) hidden.add(selected.key)
    else hidden.delete(selected.key)
    changed = true
  }
  if (changed) await chrome.storage.local.set({ quoteVisibility: { version: 1, hidden: [...hidden] } })
  if (!siteId && !state.prefs.showQuote) return { quote: null, hiddenQuotes: hidden.size, changed }
  const active = source.filter((q) => !hidden.has(q.key))
  // Disabling a line leaves it readable in this document until the user
  // asks for another. Other documents immediately respect the exclusion.
  const keep = selected && (!hidden.has(selected.key) || held) && command !== 'next'
  const entry = keep ? selected : drawQuote(active, current?.key ?? previous?.key, slots[0]?.key)
  if (!entry) return { quote: null, hiddenQuotes: hidden.size, changed }
  const enabled = !hidden.has(entry.key)
  const revisited = sender.tab?.active && current !== slots[0]
  if (!current || current.key !== entry.key || !!current.held !== !enabled || revisited) {
    const slot: Slot = { tab, document, key: entry.key, held: !enabled }
    let recent = slots.filter((s) => s.document !== document && s.tab !== tab)
    // Once the history fills up, prune closed tabs first. Keep every open
    // tab's selection, including suspended tabs that may be revisited.
    if (!current && recent.length >= 128) {
      const open = await chrome.tabs.query({}).catch(() => null)
      if (open) {
        const ids = new Set(open.map((tab) => tab.id))
        recent = recent.filter((s) => ids.has(s.tab))
      } else recent = recent.slice(0, 127)
    }
    const ordered = [slot, ...recent]
    // A session quota error must not rotate the quote on every focus event or
    // interrupt saving a goal. Keep the current worker's copy in that case.
    history.set(storageKey, ordered)
    await chrome.storage.session.set({ [storageKey]: ordered }).catch(() => {})
  }
  const quote = {
    text: entry.text,
    author: entry.author,
    enabled,
    hasNext: active.some((q) => q.key !== entry.key),
  }
  return { quote, hiddenQuotes: hidden.size, changed }
}
