import { expect, it } from 'vitest'
import { sites } from '../../src/feeds/catalog'
import type { QuoteContext } from '../../src/feeds/context-quotes'
import { quotePool } from '../../src/feeds/quotes'
import { siteActions } from '../../src/feeds/site-actions'

const builtIn = { builtIn: true, lists: [] }
const title = 'Viết báo cáo'

it('uses natural English for subsecond and singular focus readings, even mid-prompt', () => {
  for (const [seconds, expected] of [
    [0, /under a second/i],
    [1, /1 second\b/],
    [60, /1 minute\b/],
  ] as const) {
    const lines = quotePool('en', builtIn, 'facebook', { kind: 'focus', seconds })
    for (const { text } of lines) {
      expect(text).toMatch(expected)
      expect(text).not.toMatch(/(?:^|[.!?] )under a second|the last under a second/)
    }
  }
})
const cases = [
  {
    context: { kind: 'focus', seconds: 42 },
    changed: { kind: 'focus', seconds: 185 },
    vi: '42 giây',
    en: '42 seconds',
  },
  {
    context: { kind: 'goal', title },
    changed: { kind: 'goal', title: 'Review draft' },
    vi: title,
    en: title,
  },
  {
    context: { kind: 'return', visits: 17 },
    changed: { kind: 'return', visits: 23 },
    vi: '17',
    en: '17',
  },
] satisfies { context: QuoteContext; changed: QuoteContext; vi: string; en: string }[]

it.each(cases)(
  'renders four batches of 50 distinct $context.kind patterns per site and language',
  (variant) => {
    expect(sites).toHaveLength(12)
    for (const { id } of sites) {
      const keys = Array.from({ length: 200 }, (_, i) => id + ':' + variant.context.kind + ':' + i)
      for (const language of ['vi', 'en'] as const) {
        const entries = quotePool(language, builtIn, id, variant.context)
        const changed = quotePool(language, builtIn, id, variant.changed)
        expect(entries.map((entry) => entry.key)).toEqual(keys)
        expect(changed.map((entry) => entry.key)).toEqual(keys)
        expect(new Set(entries.map((entry) => entry.text)).size).toBe(200)
        expect(entries.every((entry, i) => entry.text !== changed[i].text)).toBe(true)
        for (let batch = 0; batch < 4; batch++) {
          const group = entries.filter((entry) => entry.batch === batch)
          expect(new Set(group.map((entry) => entry.pattern)).size).toBe(50)
          const patterns = group.map(({ text, activity }) => {
            const action = siteActions[id][activity!][language === 'vi' ? 0 : 1]
            expect(text).toContain(action)
            expect(text).toContain(variant[language])
            expect(text).not.toMatch(/@|\{(?:time|goal|n)\}|undefined|\n/)
            expect(text.length, text).toBeLessThanOrEqual(155)
            return text.replace(action, '@')
          })
          expect(new Set(patterns).size).toBe(50)
        }
      }
    }
  },
)

it.each(['vi', 'en'] as const)(
  'inserts goal titles literally and clips at grapheme boundaries in %s',
  (language) => {
    const literal = '$& $$ @ {goal} {time} {n} 👩🏽‍💻'
    const prefix = 'a'.repeat(34) + '👩🏽‍💻'
    for (const [input, expected] of [
      [literal, literal],
      [prefix + 'xyz', prefix + '…'],
    ]) {
      const entries = quotePool(language, builtIn, 'facebook', { kind: 'goal', title: input })
      expect(entries).toHaveLength(200)
      expect(entries.every(({ text }) => text.includes(expected))).toBe(true)
    }
  },
)

it.each(cases)('keeps custom lists independent of $context.kind context', ({ context }) => {
  const quote = { text: 'Keep @ {goal} {time} {n} intact', author: 'Me' }
  const list = { id: 'mine', name: 'Mine', enabled: true, quotes: [quote] }
  const lists = [list, { ...list, id: 'off', enabled: false, quotes: [{ text: 'Hidden', author: '' }] }]
  const personal = quotePool('en', { builtIn: false, lists }, 'facebook', context)
  expect(personal).toMatchObject([quote])
  expect(quotePool('en', { builtIn: true, lists }, 'facebook', context)).toEqual([
    ...quotePool('en', builtIn, 'facebook', context),
    ...personal,
  ])
})

it.each(['vi', 'en'] as const)(
  'fits every built-in prompt even with multi-codepoint titles in %s',
  (language) => {
    for (const site of sites) {
      for (const context of [
        { kind: 'focus', seconds: 0 },
        { kind: 'return', visits: 12345 },
        { kind: 'goal', title: '👩🏽‍💻'.repeat(20) },
        { kind: 'goal', title: 'a'.repeat(34) + '👩🏽‍💻xyz' },
        { kind: 'goal', title: 'A' + '\u0301'.repeat(100) },
      ] as const) {
        const entries = quotePool(language, builtIn, site.id, context)
        expect(entries).toHaveLength(200)
        for (const { text } of entries) {
          expect(text.length, text).toBeLessThanOrEqual(155)
          expect(text.replaceAll('👩🏽‍💻', '')).not.toMatch(/[👩🏽‍💻]/u)
        }
      }
    }
  },
)
