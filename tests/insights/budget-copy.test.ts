import { expect, it } from 'vitest'
import { pageWarning, systemWarning } from '../../src/insights/budget-copy'
import { budgetFact } from '../../src/insights/feedback'
import { labels } from '../../src/insights/labels'
import { initialSettings } from '../../src/insights/rules'
import { minute } from '../../src/insights/dates'
import type { Hit, Settings } from '../../src/insights/types'

const settings = initialSettings
const warning = (used: number, options: Partial<Settings> = {}, retry = false) => {
  const hit: Hit = { budget: settings.budgets[0], used, threshold: used < 30 * minute ? 80 : 100 }
  return pageWarning(
    hit,
    hit.threshold === 80 ? 'warning' : 'limit',
    'vi',
    { ...settings, ...options },
    0,
    retry,
  )
}

it('confronts the actual cost, names the remaining time and directs the reader back to the goal', () => {
  const copy = warning(24 * minute + 1)
  expect(copy.headline).toEqual('Mày đã mất 24 phút cuộc đời.')
  expect(copy.detail).toEqual(
    'Định đốt nốt 6 phút vào mấy việc chó rách này à? Quay lại mục tiêu chính hôm nay ngay, thằng loser chó rách!',
  )
  expect(warning(24 * minute + 4000).detail).toContain('5 phút 56 giây')
  expect(warning(30 * minute - 1).detail).toContain('<1 giây')
  expect(warning(30 * minute).detail).toContain('Hết hạn mức.')
  expect(warning(33 * minute).detail).toContain('Vượt 3 phút')
  expect(warning(24 * minute, {}, true).headline).not.toMatch(/24|6 phút/)
  expect(warning(24 * minute, {}, true).detail).toBeUndefined()
})

it('uses each budget, tone and context without exposing the goal or a source in generated text', () => {
  const hit: Hit = {
    budget: { kind: 'site', id: 'private', value: 'private.example', minutes: 5 },
    used: 4 * minute,
    threshold: 80,
  }
  for (const language of ['en', 'vi'] as const) {
    for (const kind of ['focus', 'return', 'goal', 'after', 'warning'] as const) {
      const first = pageWarning(hit, kind, language, settings, 0, false)
      expect(first.headline).toContain(language === 'vi' ? '4 phút' : '4 minutes')
      expect(first.detail).toContain(language === 'vi' ? '1 phút' : '1 minute')
      expect(first.detail).not.toMatch(/private|1 minutes/)
      expect(pageWarning(hit, kind, language, { ...settings, intensity: 0 }, 0, false)).toEqual({
        headline: '',
      })
      for (const intensity of [1, 2, 3, 4, 5]) {
        const clean = pageWarning(hit, kind, language, { intensity, profanity: false }, 0, false)
        expect(clean.detail).toContain(language === 'vi' ? '1 phút' : '1 minute')
        expect(clean.headline + clean.detail).not.toMatch(/fuck|damn|shit|chó|mày|đéo|mẹ|loser/i)
      }
    }
    expect(pageWarning(hit, 'warning', language, settings, 1, false)).not.toEqual(
      pageWarning(hit, 'warning', language, settings, 0, false),
    )
  }
})

it('keeps lock screen copy independent of amounts and offers a factual fallback', () => {
  for (const language of ['vi', 'en'] as const) {
    for (const kind of ['focus', 'return', 'warning', 'after', 'goal', 'limit'] as const) {
      for (const variant of [0, 1]) {
        const message = systemWarning(kind, language, { intensity: 5, profanity: true }, variant)
        expect(message).not.toMatch(/\d|https?:|facebook|youtube|\{.+\}/i)
        expect(message).not.toMatch(/click|tap to|bấm|nhấn|chạm để/i)
        expect(message.length).toBeLessThanOrEqual(155)
      }
    }
    for (const intensity of [0, 1, 2, 3, 4, 5]) {
      for (const profanity of [true, false]) {
        const message = systemWarning('warning', language, { intensity, profanity }, 0)
        expect(message).not.toMatch(/click|tap to|bấm|nhấn|chạm để/i)
        if (intensity < 5 || !profanity) expect(message).not.toMatch(/fuck|shit|mày|loser|chó/i)
      }
    }
    const facts = systemWarning('warning', language, { intensity: 0, profanity: true }, 0)
    expect(facts).toContain(language === 'vi' ? 'mốc cảnh báo' : 'threshold reached')
    expect(facts).not.toMatch(/fuck|shit|mày|loser|chó/i)
  }
})

it('reports a full budget consistently until one whole second has elapsed over it', () => {
  const limit = 30 * minute
  const fact = (used: number) => budgetFact({ budget: settings.budgets[0], threshold: 100, used }, 'en')
  const { balance } = labels('vi', settings)
  expect(balance(limit - 1, limit)).toContain('<1 giây')
  for (const elapsed of [0, 1, 999]) {
    expect(fact(limit + elapsed)).toBe('30m / 30m')
    expect(balance(limit + elapsed, limit)).toBe('Đã đạt hạn mức')
    expect(warning(limit + elapsed).detail).toContain('Hết hạn mức.')
  }
  expect(fact(limit + 1000)).toBe('30m 1s / 30m · 1s over')
  expect(balance(limit + 1000, limit)).toBe('Vượt hạn mức 1 giây')
})
