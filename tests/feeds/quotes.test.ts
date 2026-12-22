import { expect, it } from 'vitest'
import { drawQuote, quotePool, importQuotes, exportQuotes } from '../../src/feeds/quotes'

it('draws only distinct text from enabled sources and keeps the entered spelling and attribution', () => {
  const q = { text: 'One', author: 'Me' }
  const list = { id: 'id', name: 'Test', enabled: false, quotes: [q, { text: ' One ', author: 'Duplicate' }] }
  const hidden = quotePool('en', { builtIn: false, lists: [list] })
  expect(drawQuote(hidden)).toBeUndefined()
  const choices = quotePool('vi', { builtIn: false, lists: [{ ...list, enabled: true }] })
  expect(choices).toHaveLength(1)
  expect(drawQuote(choices, choices[0].key)).toMatchObject(q)
})

it('excludes the previous tab and session choices when possible, even for just two quotes', () => {
  const items = quotePool('en', { builtIn: true, lists: [] })
  for (let i = 0; i < 100; i++) {
    expect([items[0].key, items[1].key]).not.toContain(drawQuote(items, items[0].key, items[1].key)?.key)
    expect(drawQuote(items.slice(0, 2), items[0].key, items[1].key)).toEqual(items[1])
  }
})

it('keeps Facebook prompts separate while preserving language pairing and personal quotes', () => {
  const builtIn = { builtIn: true, lists: [] }
  const vi = quotePool('vi', builtIn)
  const en = quotePool('en', builtIn)
  expect(vi.map((q) => q.key)).toEqual(en.map((q) => q.key))
  expect(vi.map((q) => q.author)).toEqual(en.map((q) => q.author))
  expect(en.filter((q) => !!q.author).length).toBeGreaterThanOrEqual(10)
  for (const collection of [en, vi])
    expect(new Set(collection.map((q) => q.text)).size).toBe(collection.length)
  expect(vi.map((q) => q.text)).not.toEqual(en.map((q) => q.text))
  for (const language of ['vi', 'en'] as const) {
    const normal = quotePool(language, builtIn)
    const fb = quotePool(language, builtIn, 'facebook')
    expect(fb).toHaveLength(8)
    for (const entry of fb) {
      expect(entry.text).toMatch(/\?$/)
      expect(normal.some((q) => q.text === entry.text)).toBe(false)
    }
    expect(quotePool(language, builtIn, 'youtube')).toEqual(normal)
    const personal = { text: 'My exact words', author: 'Me' }
    const list = { id: 'mine', name: 'Mine', enabled: true, quotes: [personal] }
    expect(quotePool(language, { builtIn: false, lists: [list] }, 'facebook')).toMatchObject([personal])
    expect(quotePool(language, { builtIn: false, lists: [] }, 'facebook')).toEqual([])
  }
})

it('round trips UTF-8 CSV including quotes, embedded newlines and spreadsheet-sensitive values', () => {
  const items = [
    { text: '“Chào”, "bạn"\nnhé!', author: '' },
    { text: '=SUM(B2)', author: "'-author" },
  ]
  const csv = exportQuotes(items)
  expect(csv).toContain("'=SUM")
  expect(importQuotes('\uFEFF' + csv)).toEqual(items)
  expect(importQuotes('quote,author\none\ntwo,me')).toEqual([
    { text: 'one', author: '' },
    { text: 'two', author: 'me' },
  ])
})
it.each(['un"finished', '"a"x,b', '"unterminated', 'a,b,c', ',author', '', 'text,author\n', 'a'.repeat(501)])(
  'rejects malformed or empty rows',
  (value) => {
    expect(() => importQuotes(value)).toThrow()
  },
)
