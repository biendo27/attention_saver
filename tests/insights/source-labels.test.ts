// @vitest-environment jsdom
import { sourceLabel } from '../../src/insights/proof'
import { parseSource, targetLink, targetPage } from '../../src/insights/source-address'
import { displayName } from '../../src/insights/source-names'
import { expect, it } from 'vitest'
import { identify } from '../../src/insights/context'
import { labels } from '../../src/insights/labels'
import { initialSettings, policy, validateSettings } from '../../src/insights/rules'
import type { Rule } from '../../src/insights/types'

const id = '123456789012345'
const url = new URL('https://web.facebook.com/groups/' + id)
const group: Rule = {
  ...initialSettings.rules[0],
  id: 'saved',
  kind: 'scope',
  value: 'group:' + id,
  category: 'valuable',
}

it('replaces opaque source and page identifiers in both languages without losing the target', () => {
  for (const lang of ['en', 'vi'] as const) {
    const copy = labels(lang, initialSettings)
    const page = identify(url, group.value)
    const post = identify(new URL(url.href + '/posts/876543210'), group.value)
    for (const label of [
      copy.selector(group),
      copy.selector({ ...group, kind: 'page', value: post.page! }),
      copy.page(page),
      copy.page(post),
    ]) {
      expect(label).not.toMatch(/\d{6}|group:|\/groups\/|\/posts\//)
      expect(label).toMatch(/Facebook/i)
    }
    expect(page.scope).toBe(group.value)
    expect(post.page).toBe('/groups/' + id + '/posts/876543210')
  }
})

it('learns only a unique, visible source heading after proof, never the title or an article', () => {
  const page = identify(url, group.value)
  function name(body: string, title = 'Reading Room | Facebook', visible = page) {
    const doc = new DOMParser().parseFromString(
      '<title>' + title + '</title><main role="main">' + body + '</main>',
      'text/html',
    )
    return sourceLabel(visible, doc)
  }
  const heading = '<h1>Reading Room</h1>'
  expect(name(heading + '<article><h1>Private post</h1></article>', '(7) Reading Room | Facebook')).toBe(
    'Reading Room',
  )
  expect(name(heading, 'Private tab title', identify(url))).toBeUndefined()
  expect(name(heading, 'Different group | Facebook')).toBeUndefined()
  expect(name('<div hidden>' + heading + '</div><article>' + heading + '</article>')).toBeUndefined()
  expect(name(heading + '<h1>Next group</h1>')).toBeUndefined()
  expect(name('')).toBeUndefined()
  expect(name('<h1>Group ' + id + '</h1>', '')).toBeUndefined()
  expect(
    sourceLabel(
      identify(new URL('https://youtube.com/@test'), 'channel:@test'),
      new DOMParser().parseFromString(
        '<title>Other</title><ytd-browse page-subtype="channels"><div id="channel-header"><h1>My studio</h1></div></ytd-browse>',
        'text/html',
      ),
    ),
  ).toBe('My studio')
})

it('separates a nickname from the source name, decision and original address', () => {
  const source = { ...group, nickname: '  Thiết kế  ' }
  const settings = validateSettings({ ...initialSettings, rules: [source] })
  const page = identify(url, group.value)
  const saved = { [group.value]: 'Design Club' }
  const copy = labels('vi', settings, saved)
  expect(copy.describe(source)).toEqual({ title: 'Thiết kế', detail: 'Nhóm Facebook' })
  expect(copy.searchPages([{ page }])).toEqual(['thiet ke · nhom facebook'])
  expect(copy.selector({ ...source, kind: 'page', value: page.page! })).toContain('Thiết kế')
  expect(labels('en', { ...settings, rules: [group] }, saved).page(page)).toBe('Design Club · Facebook group')
  const outcome = policy(settings)(page)
  expect(outcome).toEqual(policy({ ...settings, rules: [group] })(page))
  expect(JSON.stringify(outcome)).not.toMatch(/Thiết|Design|nickname/)
  expect(targetLink(source)).toBe('https://www.facebook.com/groups/' + id)
  expect(targetPage(source)).toEqual(page)
  expect(policy(settings)(identify(url)).guard).toBe('inherit')
  expect(outcome.guard).toBe('off')
})

it('keeps search labels separate across posts, sections, sources and rule changes', () => {
  const post = identify(new URL(url.href + '/posts/876543210'), group.value)
  const another = identify(new URL(url.href + '/posts/876543211'), group.value)
  const home = identify(url, group.value)
  const other = identify(new URL('https://www.facebook.com/groups/987654321'), 'group:987654321')
  const nickname: Rule = { ...group, id: 'post', kind: 'page', value: post.page!, nickname: 'Cà phê' }
  const settings = { ...initialSettings, rules: [group, nickname] }
  const names = { [group.value]: 'Xưởng Đồ hoạ' }
  const rows = [post, another, home, other, another, post].map((page) => ({ page }))
  const copy = labels('vi', settings, names)
  expect(copy.searchPages(rows)).toEqual([
    'ca phe · bai viet facebook',
    'xuong do hoa · bai viet facebook',
    'xuong do hoa · nhom facebook',
    'nhom chua dat ten · nhom facebook',
    'xuong do hoa · bai viet facebook',
    'ca phe · bai viet facebook',
  ])
  const cleared = labels('vi', initialSettings).searchPages(rows)
  expect(cleared.join(' ')).not.toMatch(/ca phe|xuong|\d{6}/)
  expect(cleared[0]).toBe(cleared[1])
})

it('keeps an exact video nickname but omits the first source on mixed totals', () => {
  const clip = new URL('https://web.facebook.com/reel/876543210')
  const verified = identify(clip, group.value, url.pathname)
  const direct = identify(clip)
  const rule: Rule = { ...group, kind: 'page', value: verified.page!, id: 'clip', nickname: 'Học vẽ' }
  const copy = labels('vi', { ...initialSettings, rules: [group, rule] }, { [group.value]: 'Design Lab' })
  expect(copy.page(verified, true)).toBe('Học vẽ · Reel Facebook · Nhiều nguồn')
  expect(copy.page(direct, true)).toBe(copy.page(verified, true))
  expect(copy.page(verified)).toBe('Học vẽ · Reel Facebook')
})

it('disambiguates identical names independently of filtering or rule order', () => {
  const other = { ...group, value: 'group:432109876543210', id: 'other' }
  for (const rules of [
    [group, other],
    [other, group],
  ]) {
    const copy = labels(
      'en',
      { ...initialSettings, rules },
      { [group.value]: 'Same name', [other.value]: 'Same name' },
    )
    expect(copy.describe(group).title).toBe('Same name (1)')
    expect(copy.describe(other).title).toBe('Same name (2)')
    expect(copy.page(identify(url, group.value))).toBe('Same name (1) · Facebook group')
    const unknown = labels('vi', { ...initialSettings, rules })
    expect(unknown.describe(group).title).toBe('Nhóm chưa đặt tên (1)')
    expect(unknown.describe(other).title).toBe('Nhóm chưa đặt tên (2)')
  }
})

it('accepts direct links and handles, keeps only the canonical source, and rejects ambiguous destinations', () => {
  const channel = 'UC' + 'Ab'.repeat(11)
  const roots = [
    [url.href + '/?ref=private#extra', 'group:' + id, 'https://www.facebook.com/groups/' + id],
    [
      'm.facebook.com/profile.php?x=private&id=23456789',
      'profile:23456789',
      'https://www.facebook.com/profile.php?id=23456789',
    ],
    [
      'https://facebook.com/Studio.Founder',
      'profile:studio.founder',
      'https://www.facebook.com/studio.founder',
    ],
    ['@Đức.Trần', 'channel:@đức.trần', 'https://www.youtube.com/' + encodeURI('@đức.trần')],
    ['youtube.com/channel/' + channel, 'channel:' + channel, 'https://www.youtube.com/channel/' + channel],
    ['group:studio', 'group:studio', 'https://www.facebook.com/groups/studio'],
  ]
  for (const [input, value, href] of roots) {
    const source = parseSource(input)!
    expect(source.value).toBe(value)
    expect(targetLink(source)).toBe(href)
    expect(validateSettings({ ...initialSettings, rules: [{ ...group, ...source }] }).rules[0].value).toBe(
      value,
    )
    expect(labels('vi', initialSettings).selector(source)).not.toMatch(
      /23456789|private|\/groups|UCAb|profile:|group:|channel:/,
    )
  }
  for (const input of [
    'group:team/posts/12',
    'facebook.com/groups/team/user/123',
    'https://www.facebook.com/groups/team/posts/42',
    'facebook.com/profile.php?id=123&id=456',
    'https://facebook.com.evil.test/groups/team',
    'https://me@facebook.com/groups/team',
    'youtube.com/watch?v=12345678901',
    'facebook.com/feed',
    'facebook.com:123/groups/team',
    'javascript:void(0)',
  ])
    expect(parseSource(input), input).toBeUndefined()
  expect(targetLink({ ...group, kind: 'page', value: '//other.example' })).toBeUndefined()
})

it('excludes raw IDs, URLs, control characters and opaque post or channel keys from names', () => {
  for (const nickname of [
    id,
    'Group ' + id,
    'group:team',
    'https://example.com/private',
    'UC' + 'Ab'.repeat(11),
    'pfbidAAAAAAAAAAAAA',
  ]) {
    expect(displayName(nickname)).toBeUndefined()
    expect(() => validateSettings({ ...initialSettings, rules: [{ ...group, nickname }] })).toThrow()
  }
  expect(displayName('  Đồ\n họa \u202e Studio  ')).toBe('Đồ họa Studio')
  expect(() =>
    validateSettings({ ...initialSettings, rules: [{ ...initialSettings.rules[0], nickname: 'Main site' }] }),
  ).toThrow()
  expect(() =>
    validateSettings({ ...initialSettings, rules: [{ ...group, nickname: 'x'.repeat(81) }] }),
  ).toThrow()
})
