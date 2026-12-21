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
