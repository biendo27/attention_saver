import { writeProfile } from './app-storage'
import { record } from '../core/state-validation'
import type { AppState, DisplayQuote, QuoteChoice } from '../core/contracts'
import { customKey, drawQuote, quotePool, type Entry } from '../feeds/quotes'
import { cardContext, type CardVisit } from './quote-context'

type Slot = CardVisit & { tab: number; document: string; key: string; held?: boolean }
type SourceHistory = { slots: Slot[]; drawn: Set<string>; keys: Map<string, string>; visits: number[] }
export type QuoteHistory = Map<string, SourceHistory>
type Options = {
  siteId?: string
  visit?: number
  command?: QuoteChoice | 'restore'
  expected?: string
}
type Result = { quote: DisplayQuote | null; hiddenQuotes: number; changed: boolean }

// A source can contain 2,000 custom quotes. Persist compact identities rather
// than keeping a second copy of their text in every source's draw cycle.
async function drawKey(key: string) {
  if (!key.startsWith('custom:')) return key
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  return 'custom#' + Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function loadHistory(storageKey: string): Promise<SourceHistory> {
  const saved = (await chrome.storage.session.get(storageKey).catch(() => ({}) as Record<string, unknown>))[
    storageKey
  ]
  const data = record(saved) && saved.version === 2 ? saved : null
  const rows = data ? data.slots : saved
  const slots: Slot[] = Array.isArray(rows)
    ? rows.filter((s) => s && typeof s.document === 'string' && typeof s.key === 'string')
    : []
  const drawn =
    data && Array.isArray(data.drawn)
      ? data.drawn.filter((key): key is string => typeof key === 'string').slice(-4096)
      : await Promise.all(slots.map((slot) => drawKey(slot.key)))
  const visits = data && Array.isArray(data.visits) ? data.visits.filter(Number.isFinite) : []
  return { slots, drawn: new Set(drawn), keys: new Map(), visits }
}

async function drawRemaining(active: Entry[], history: SourceHistory, previous?: string, last?: string) {
  if (!active.length) return
  // Cache only current candidates, reusing digests when the collection is unchanged.
  const keys = await Promise.all(
    active.map(async ({ key }) => [key, history.keys.get(key) ?? (await drawKey(key))] as const),
  )
  history.keys = new Map(keys)
  // An older tab can still show the only line left in a later cycle. It is
  // already visible, so count it as seen instead of making Next a no-op.
  let remaining = active.filter(
    (entry) => entry.key !== previous && !history.drawn.has(history.keys.get(entry.key)!),
  )
  if (!remaining.length) {
    // Completing one situation must not reset the other situations on this site.
    for (const id of history.keys.values()) history.drawn.delete(id)
    remaining = active
  }
  // Use every punchline once before reusing any with a new activity.
  const batch = remaining.find((q) => q.batch !== undefined)?.batch
  if (batch !== undefined) remaining = remaining.filter((q) => q.batch === undefined || q.batch === batch)
  const recent = new Set([...history.drawn].slice(-6))
  const previousLines = active.filter((q) => q.activity !== undefined && recent.has(q.key))
  const varied = remaining.filter(
    (q) =>
      q.activity === undefined ||
      !previousLines.some(
        (p) => q.activity === p.activity || (q.pattern !== undefined && q.pattern === p.pattern),
      ),
  )
  const entry = drawQuote(varied.length ? varied : remaining, previous, last)!
  // Normally the set cannot exceed a pool. If a user continually replaces its
  // contents mid-cycle, drop obsolete identities before they accumulate.
  if (history.drawn.size >= 4096) {
    const current = new Set(history.keys.values())
    history.drawn = new Set(
      [...history.drawn].filter((key) => !key.startsWith('custom#') || current.has(key)),
    )
  }
  history.drawn.add(history.keys.get(entry.key)!)
  return entry
}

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
  now: number,
): Promise<Result> {
  const { siteId, command, expected } = options
  const tab = sender.tab?.id ?? -1
  const document = sender.documentId ?? 'tab:' + tab
  const storageKey = 'quoteSlots:' + (siteId || 'newtab')
  if (visibility !== undefined && !valid(visibility) && command && command !== 'next')
    throw Error('Unsupported quote preferences')
  const hidden = new Set(valid(visibility) ? visibility.hidden : [])
  let sourceHistory = history.get(storageKey)
  if (!sourceHistory) {
    sourceHistory = await loadHistory(storageKey)
    history.set(storageKey, sourceHistory)
  }
  const { slots } = sourceHistory
  const current = slots.find((s) => s.document === document)
  const previous = slots.find((s) => s.tab === tab)
  const card =
    siteId && state.quotes.builtIn
      ? cardContext(state, now, sourceHistory, current, options.visit, command === 'next')
      : undefined
  const source = quotePool(state.language, state.quotes, siteId, card?.context)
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
  if (changed) await writeProfile({ quoteVisibility: { version: 1, hidden: [...hidden] } })
  if (!siteId && !state.prefs.showQuote) return { quote: null, hiddenQuotes: hidden.size, changed }
  const active = source.filter((q) => !hidden.has(q.key))
  // Disabling a line leaves it readable in this document until the user
  // asks for another. Other documents immediately respect the exclusion.
  const returning = card?.entered && current?.visit !== undefined && !selected?.key.startsWith('custom:')
  const keep = selected && (!hidden.has(selected.key) || held) && command !== 'next' && !returning
  const entry = keep
    ? selected
    : await drawRemaining(active, sourceHistory, current?.key ?? previous?.key, slots[0]?.key)
  // Even an empty pool needs a visit stamp. A redraw must not count as another opening.
  if (!entry && !card?.entered) return { quote: null, hiddenQuotes: hidden.size, changed }
  const enabled = !entry || !hidden.has(entry.key)
  const revisited = sender.tab?.active && current !== slots[0]
  if (!keep || !current || !!current.held !== !enabled || revisited || card?.entered) {
    const slot: Slot = { tab, document, key: entry?.key ?? '', held: !enabled, ...card?.stamp }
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
    sourceHistory.slots = ordered
    await chrome.storage.session
      .set({
        [storageKey]: {
          version: 2,
          slots: ordered,
          drawn: [...sourceHistory.drawn],
          visits: sourceHistory.visits,
        },
      })
      .catch(() => {})
  }
  const quote = entry
    ? {
        text: entry.text,
        author: entry.author,
        enabled,
        hasNext: active.some((q) => q.key !== entry.key),
      }
    : null
  return { quote, hiddenQuotes: hidden.size, changed }
}
