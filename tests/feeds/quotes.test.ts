import { expect, it } from 'vitest'
import { dailyQuote, importQuotes, exportQuotes } from '../../src/feeds/quotes'

it('rotates on the local date and respects enabled lists and language', () => {
  const start = new Date(2026, 3, 5, 4, 0).getTime()
  const end = new Date(2026, 3, 6, 3, 59).getTime()
  const quotes = { builtIn: true, lists: [] }
  expect(dailyQuote('en', quotes, start)).toEqual(dailyQuote('en', quotes, end))
  expect(dailyQuote('en', quotes, start)).not.toEqual(dailyQuote('vi', quotes, start))
  expect(dailyQuote('vi', quotes, start)).not.toEqual(dailyQuote('vi', quotes, end + 120000))
  const q = { text: 'One', author: 'Me' }
  const list = { id: 'id', name: 'Test', enabled: false, quotes: [q] }
  expect(dailyQuote('vi', { builtIn: false, lists: [list] }, start)).toBeNull()
  expect(dailyQuote('vi', { builtIn: false, lists: [{ ...list, enabled: true }] }, start)).toEqual(q)
})

it('rotates blunt Facebook prompts without changing other sites, the new tab or personal lists', () => {
  const builtIn = { builtIn: true, lists: [] }
  const personal = { text: 'My exact words', author: 'Me' }
  const list = { id: 'mine', name: 'Mine', enabled: true, quotes: [personal] }
  for (const language of ['en', 'vi'] as const) {
    const prompts = new Set<string>()
    for (let day = 1; day <= 8; day++) {
      const now = new Date(2026, 5, day, 4).getTime()
      const next = new Date(2026, 5, day + 1, 3, 59).getTime()
      const normal = dailyQuote(language, builtIn, now)
      const fb = dailyQuote(language, builtIn, now, 'facebook')!
      expect(fb).not.toEqual(normal)
      expect(fb.text).toMatch(/\?$/)
      expect(fb).toEqual(dailyQuote(language, builtIn, next, 'facebook'))
      expect(dailyQuote(language, builtIn, now, 'youtube')).toEqual(normal)
      prompts.add(fb.text)
    }
    expect(prompts.size).toBe(8)
    expect(dailyQuote(language, { builtIn: false, lists: [list] }, 0, 'facebook')).toEqual(personal)
    expect(dailyQuote(language, { builtIn: false, lists: [] }, 0, 'facebook')).toBeNull()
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
