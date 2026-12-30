import { expect, it } from 'vitest'
import { identify } from '../../src/insights/context'
import {
  canEditRule,
  popupLocation,
  popupRule,
  samePopupLocation,
  unknownSource,
} from '../../src/insights/popup-rule'
import { initialSettings, policy } from '../../src/insights/rules'
import type { PopupContext } from '../../src/insights/protocol'
import type { Rule } from '../../src/insights/types'

const base = 'https://web.facebook.com'
const group: Rule = {
  site: 'facebook.com',
  id: 'group',
  kind: 'scope',
  value: 'group:team',
  category: 'valuable',
  feed: 'off',
  guard: 'off',
}

function context(path: string, proof?: string, extra: Rule[] = []): PopupContext {
  const url = new URL(path, base)
  const page = identify(url, proof)
  const loc = popupLocation(5, page, url)
  const rules = [...initialSettings.rules, group, ...extra]
  const { decision, feed, guard } = policy({ ...initialSettings, rules })(page)
  return {
    ...loc,
    ...popupRule(loc, rules),
    feed,
    guard,
    category: decision.category,
    categories: [],
    names: {},
    revision: 2,
    filter: true,
    disconnected: false,
  }
}

it('keeps the direct edit address separate from effective permissions and history', () => {
  const pending = context('/groups/TeaM/?ref=private#anchor')
  expect(pending).toMatchObject({
    target: { scope: 'group:team', path: '/groups/team' },
    rule: group,
    savedCategory: 'valuable',
    category: 'wasted',
    feed: 'inherit',
    guard: 'inherit',
  })
  expect(pending.inheritedCategory).toBeUndefined()
  expect(pending.page).toEqual({ site: 'facebook.com', area: 'group', verified: false })
  expect(JSON.stringify(pending)).not.toMatch(/private|anchor/)
  expect(unknownSource(pending)).toBe(false)
  const active = context('/groups/team', 'group:team')
  expect(samePopupLocation(active, pending)).toBe(true)
  expect(active.inheritedCategory).toBe('wasted')
  expect(active.inheritedFrom).toBe('site')
  expect(active).toMatchObject({ rule: group, category: 'valuable', feed: 'off', guard: 'off' })
  for (const path of [
    '/',
    '/groups/',
    '/groups/discover',
    '/groups/search',
    '/groups/team/user/2',
    '/groups/team/members',
    '/groups/team/posts/17',
    '/groups/team/permalink/17',
    '/groups/team%2Fother',
    '/groups/team//',
    '/reel/42',
    'https://web.facebook.com.example/groups/team',
  ]) {
    const other = context(path)
    expect(other.target, path).toBeUndefined()
    expect(other.rule, path).not.toEqual(group)
    expect(samePopupLocation(pending, other), path).toBe(false)
  }
})

it('only permits a category change on the same tab and group while proof is unavailable', () => {
  const pending = context('/groups/team')
  const active = context('/groups/team/', 'group:team')
  const change = { ...group, category: 'neutral' }
  for (const [current, draft] of [
    [pending, pending],
    [active, pending],
    [pending, active],
  ]) {
    expect(canEditRule(current, draft, change, [group])).toBe(true)
    for (const invalid of [
      { ...change, id: 'new' },
      { ...change, nickname: 'Misleading' },
      { ...change, guard: 'on' },
      { ...change, feed: 'inherit' },
      { ...change, kind: 'area', value: 'group' },
      { ...change, kind: 'site', value: '' },
      { ...change, value: 'group:other' },
      { ...change, kind: 'page', value: '/groups/team/posts/42' },
    ] as Rule[])
      expect(canEditRule(current, draft, invalid, [group])).toBe(false)
  }
  expect(canEditRule(pending, { ...pending, tab: 6 }, change, [group])).toBe(false)
  expect(canEditRule(context('/groups/other'), pending, change, [group])).toBe(false)
  const member = context('/groups/team/user/2')
  expect(canEditRule(member, member, { ...change, kind: 'area', value: 'member' }, [group])).toBe(false)
})

it('preserves exact overrides and identifies inherited categories independently', () => {
  const exact: Rule = {
    ...group,
    kind: 'page',
    id: 'home',
    value: '/groups/team',
    category: null,
    guard: 'on',
  }
  for (const proof of [undefined, 'group:team']) {
    const home = context('/groups/team', proof, [exact])
    expect(home.rule).toEqual(exact)
    expect(home.savedCategory).toBe('valuable')
    expect(home.guard).toBe(proof ? 'on' : 'inherit')
    expect(canEditRule(home, home, { ...exact, category: 'wasted' }, [group, exact])).toBe(true)
  }
})

it('shows the specific YouTube video rule and previews the inherited channel label', () => {
  const channel: Rule = {
    ...group,
    site: 'youtube.com',
    id: 'channel',
    value: 'channel:@design',
    guard: 'inherit',
  }
  const video: Rule = {
    ...channel,
    kind: 'page',
    id: 'watch',
    value: '/watch?v=01234567890',
    category: 'neutral',
  }
  const current = context('https://youtube.com' + video.value, channel.value, [video, channel])
  expect(current.rule).toEqual(video)
  expect(current.inheritedCategory).toBe('valuable')
  expect(current.inheritedFrom).toBe('scope')
  expect(current.category).toBe('neutral')
  expect(current.savedCategory).toBe(current.category)
})

it.each([
  ['/Design.Lab/?ref=private#anchor', 'profile:design.lab', '/design.lab'],
  ['/profile.php?id=42&ref=private', 'profile:42', '/profile.php?id=42'],
])('allows only a category edit at a direct Facebook source %s before verification', (url, scope, path) => {
  const pending = context(url)
  expect(unknownSource(pending)).toBe(false)
  expect(pending.target).toEqual({ scope, path })
  expect(pending.page).toEqual({ site: 'facebook.com', area: 'profile', verified: false })
  expect(JSON.stringify(pending)).not.toMatch(/private|anchor/)
  expect(pending.selector).toEqual({ site: 'facebook.com', kind: 'scope', value: scope })
  const change: Rule = {
    ...pending.selector,
    id: 'source',
    category: 'valuable',
    guard: 'inherit',
    feed: 'inherit',
  }
  const active = context(path, scope)
  for (const [current, draft] of [
    [pending, pending],
    [active, pending],
    [pending, active],
  ]) {
    expect(canEditRule(current, draft, change, [])).toBe(true)
    expect(canEditRule(current, draft, { ...change, guard: 'off' }, [])).toBe(false)
    expect(canEditRule(current, draft, { ...change, feed: 'off' }, [])).toBe(false)
    expect(canEditRule(current, draft, { ...change, nickname: 'Wrong' }, [])).toBe(false)
  }
  const saved = context(url, undefined, [change])
  expect(saved).toMatchObject({
    rule: change,
    savedCategory: 'valuable',
    category: 'wasted',
    guard: 'inherit',
  })
  expect(saved.inheritedCategory).toBeUndefined()
  expect(context(url, scope, [change])).toMatchObject({ category: 'valuable', guard: 'off' })
  for (const other of ['/another', '/groups/design.lab', '/42', '/profile.php?id=43'])
    expect(canEditRule(context(other), pending, change, [])).toBe(false)
})

it('does not offer a pending source editor for ambiguous or indirect Facebook routes', () => {
  for (const path of [
    '/design//',
    '/design/posts/42',
    '/profile.php?id=2&id=3',
    '/profile.php?id=abc',
    '/photo.php?id=2',
    '/other.PHP',
    '/watch',
    '/groups/team//',
    '/groups/team/user/2',
    '/reel/42',
  ])
    expect(context(path).target, path).toBeUndefined()
})
