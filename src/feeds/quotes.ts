import type { Language, Quote, Quotes } from '../core/contracts'
import { originals } from './quote-library'
import { siteActions } from './site-actions'
import { siteLines } from './site-lines'
import { roastLines } from './roast-lines'
import { contextQuotes, type QuoteContext } from './context-quotes'

export type Entry = Quote & { key: string; activity?: number; batch?: number; pattern?: number }

function normalized(text: string) {
  return text.normalize('NFC').trim().replace(/\s+/gu, ' ')
}

// A custom quote can move between lists or acquire an author without losing
// the user's choice to hide it. Keep the original text for display and CSV.
export function customKey(text: string) {
  return 'custom:' + normalized(text)
}

export function quotePool(
  language: Language,
  quotes: Quotes,
  siteId?: string,
  context?: QuoteContext,
): Entry[] {
  const distinct = new Map<string, Entry>()
  if (quotes.builtIn) {
    if (siteId && context && Object.hasOwn(siteLines, siteId)) {
      for (const item of contextQuotes(language, siteId, context)) distinct.set(normalized(item.text), item)
    } else if (siteId && Object.hasOwn(siteLines, siteId)) {
      const column = language === 'vi' ? 0 : 1
      const lines = siteLines[siteId]
      const actions = siteActions[siteId]
      lines.forEach((pair, index) => {
        const text = pair[column]
        distinct.set(normalized(text), { key: siteId + ':' + index, text, author: '' })
      })
      // Stable combinations let a hidden line stay hidden in both languages.
      roastLines.forEach((pair, index) => {
        const activity = index % actions.length
        const text = pair[column].replace('@', actions[activity][column])
        distinct.set(normalized(text), {
          key: siteId + ':' + (lines.length + index),
          text,
          author: '',
          activity,
        })
      })
    } else {
      originals.forEach((item, index) => {
        const text = item[language]
        distinct.set(normalized(text), { key: 'general:' + index, text, author: item.author ?? '' })
      })
    }
  }
  for (const list of quotes.lists)
    if (list.enabled) {
      for (const quote of list.quotes) {
        const key = normalized(quote.text)
        if (!distinct.has(key))
          distinct.set(key, { key: customKey(quote.text), text: quote.text, author: quote.author })
      }
    }
  return [...distinct.values()]
}

// Avoid repeating the same tab's previous text on reload, even if another
// tab opened in between. Prefer a different choice from the last new tab too.
export function drawQuote(items: Entry[], previous?: string, last?: string): Entry | undefined {
  if (items.length < 2) return items[0]
  const rest = items.filter((q) => q.key !== previous)
  const choices = rest.length > 1 ? rest.filter((q) => q.key !== last) : rest
  return choices[Math.floor(Math.random() * choices.length)]
}

// Prefix formula-like fields and escape a literal initial apostrophe for round trips.
function field(value: string) {
  const safe = /^(?:'|\s*[=+@-]|[\t\r\n])/.test(value) ? "'" + value : value
  return '"' + safe.replaceAll('"', '""') + '"'
}

export function exportQuotes(items: Quote[]) {
  return ['text,author', ...items.map((q) => field(q.text) + ',' + field(q.author))].join('\r\n')
}

export function importQuotes(input: string): Quote[] {
  const csv = input.replace(/^\uFEFF/, '')
  const items: Quote[] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let closed = false
  let first = true
  const invalid = () => {
    throw new Error('invalid-csv')
  }
  if (csv.length > 3_000_000) invalid()
  for (let i = 0; i <= csv.length; i++) {
    const c = csv[i] ?? '\n'
    if (quoted) {
      if (c !== '"') cell += c
      else if (csv[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (c === ',' || c === '\r' || c === '\n') {
      row.push(cell.replace(/^'(?='|\s*[=+@-]|[\t\r\n])/, '').trim())
      cell = ''
      closed = false
      if (row.length > 2) invalid()
      if (c === ',') continue
      if (c === '\r' && csv[i + 1] === '\n') i++
      const [text, author = ''] = row
      const blank = row.length === 1 && !text
      row = []
      if (blank) continue
      const header = first && /^(text|quote)$/i.test(text) && /^author$/i.test(author)
      first = false
      if (header) continue
      if (!text || text.length > 500 || author.length > 120 || items.length >= 2000) invalid()
      items.push({ text, author })
    } else if (closed) invalid()
    else if (c === '"') {
      if (cell) invalid()
      quoted = true
    } else cell += c
  }
  if (quoted || !items.length) invalid()
  return items
}
