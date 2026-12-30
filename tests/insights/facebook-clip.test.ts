import { expect, it } from 'vitest'
import { InsightsWorker } from '../../src/background/insights'
import { facebookClip, identify, samePage } from '../../src/insights/context'
import { initialSettings, policy } from '../../src/insights/rules'
import type { Rule } from '../../src/insights/types'

const url = (path: string) => new URL(path, 'https://web.facebook.com')
const source: Rule = {
  kind: 'scope',
  site: 'facebook.com',
  value: 'profile:studio',
  id: 'studio',
  category: 'valuable',
  guard: 'inherit',
  feed: 'off',
}
const settings = { ...initialSettings, rules: [...initialSettings.rules, source] }
const verified = (path: string, id = '42') => identify(url(path), source.value, undefined, id)

it.each(['/reel/42', '/reels/42/', '/studio/videos/42', '/watch/?v=42', '/video.php?v=42', '/videos/42'])(
  'checks the exact canonical video ID on %s',
  (path) => {
    expect(facebookClip(url(path))).toBe('42')
    const page = verified(path + (path.includes('?') ? '&' : '?') + 'ref=private#detail')
    expect(page).toMatchObject({ verified: true, scope: source.value, clip: '42' })
    expect(JSON.stringify(page)).not.toMatch(/private|detail/)
    expect(verified(path, '43').verified).toBe(false)
    expect(identify(url(path), source.value).verified).toBe(false)
    expect(policy(settings)(page)).toMatchObject({ decision: { category: 'valuable' }, guard: 'off' })
  },
)
it('rejects malformed IDs, mismatched authors and unrelated destinations', () => {
  for (const path of [
    '/other/videos/42',
    '/watch?v=42&v=42',
    '/reel/42?v=44',
    '/watch/?v=+42',
    '/groups/team',
    '/reels/42/comments',
    '/messages',
    'https://outside.test/reel/42',
  ]) {
    expect(verified(path).verified, path).toBe(false)
  }
  for (const scope of [
    'profile:Studio',
    'group:groups',
    'channel:studio',
    'profile:video.php',
    'group:team:other',
    'profile:bad/name',
  ]) {
    expect(identify(url('/reel/42'), scope, undefined, '42').verified, scope).toBe(false)
  }
  for (const id of ['', '-1', '42/', '42?token', '12345678901234567890123'])
    expect(verified('/', id).verified).toBe(false)
})
it('keeps Feed controls independent and separates successive clips by the same author', () => {
  const worker = new InsightsWorker()
  worker.settings = settings
  const page = verified('/')
  expect(samePage(page, verified('/', '43'))).toBe(false)
  expect(worker.protection(url('/'), page)).toMatchObject({ feed: 'inherit', guard: 'off' })
  expect(worker.protection(url('/watch?v=99'), page)).toBeUndefined()
  expect(worker.protection(url('/'), { ...page, via: '/studio' })).toBeUndefined()
  expect(worker.protection(url('/'), { ...page, clip: 'bad' })).toBeUndefined()
  expect(worker.protection(url('/'), identify(url('/')))).toBeUndefined()
})
it('preserves exact Reel overrides and explicit video blocks', () => {
  const page = verified('/reel/42')
  const exact: Rule = {
    ...source,
    kind: 'page',
    value: '/reel/42',
    id: 'exact',
    category: 'wasted',
    guard: 'on',
  }
  expect(policy({ ...settings, rules: [...settings.rules, exact] })(page)).toMatchObject({
    decision: { category: 'wasted' },
    guard: 'on',
  })
  expect(policy({ ...settings, rules: [{ ...source, guard: 'on' }] })(page).guard).toBe('on')
})

it('keeps an explicit broad guard exemption when a Feed video becomes identifiable', () => {
  const worker = new InsightsWorker()
  worker.settings = {
    ...settings,
    rules: [
      ...settings.rules,
      { ...source, id: 'feed', kind: 'area', value: 'feed', category: null, guard: 'off' },
    ],
  }
  expect(worker.protection(url('/'), verified('/'))).toMatchObject({ guard: 'off', wholeRoute: true })
  worker.settings.rules = worker.settings.rules.map((r) => (r === source ? { ...r, guard: 'on' } : r))
  expect(worker.protection(url('/'), verified('/'))?.guard).toBe('on')
})

it('separates a Facebook-wide exemption from a single Reel switch', () => {
  const worker = new InsightsWorker()
  const path = '/reel/42'
  const page = verified(path)
  worker.settings = {
    ...initialSettings,
    rules: [{ ...source, kind: 'site', value: '', category: null, guard: 'off' }],
  }
  expect(worker.protection(url(path), page)?.wholeRoute).toBe(true)
  worker.settings.rules = [
    { ...source, kind: 'page', value: path, category: null, feed: 'inherit', guard: 'off' },
  ]
  expect(worker.protection(url(path), page)).toEqual({ page, feed: 'inherit', guard: 'off' })
})

it('keeps the exact Facebook home rule in force over a matching inline author', () => {
  const worker = new InsightsWorker()
  const home: Rule = { ...source, kind: 'page', value: '/', id: 'root', guard: 'on', category: 'wasted' }
  worker.settings = { ...settings, rules: [...settings.rules, home] }
  expect(worker.protection(url('/'), verified('/'))?.guard).toBe('on')
  expect(policy(worker.settings)(verified('/')).decision.category).toBe('wasted')
  worker.settings.rules = [...settings.rules, { ...home, guard: 'off' }]
  expect(worker.protection(url('/'), verified('/'))?.wholeRoute).toBe(true)
  expect(worker.protection(url('/feeds'), verified('/feeds'))?.wholeRoute).toBeUndefined()
})
