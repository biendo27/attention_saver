import { check, integer, only, string } from '../core/state-validation'
import {
  areas,
  groups,
  type Budget,
  type Decision,
  type Group,
  type PageContext,
  type Rule,
  type Settings,
  type Segment,
} from './types'
import { domain, siteKey, identify } from './context'

export const initialSettings: Settings = {
  revision: 0,
  enabled: false,
  mode: 'all',
  include: [],
  exclude: [],
  idleSeconds: 120,
  names: {},
  categories: [],
  rules: ['facebook.com', 'youtube.com'].map((site) => ({
    id: site,
    kind: 'site',
    site,
    value: '',
    category: 'wasted',
    feed: 'inherit',
    guard: 'inherit',
  })),
  budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 30 }],
  warning: 80,
  onPage: true,
  notifications: true,
  intensity: 5,
  profanity: true,
  askAfter: 0,
  dailyReview: true,
  reviewHour: 20,
  weeklyDay: 0,
  scopeVersion: 0,
}
export const isGroup = (value: string): value is Group => groups.some((g) => g === value)
export function groupFor(settings: Settings, id: string): Group {
  return isGroup(id) ? id : (settings.categories.find((c) => c.id === id)?.group ?? 'unclassified')
}
export function normalizedSites(values: string[]) {
  const sites = values.map(domain)
  check(sites.every(Boolean) && sites.length <= 100)
  return [...new Set(sites)].sort()
}
export function ruleKey(rule: Pick<Rule, 'site' | 'kind' | 'value'>) {
  return [rule.site, rule.kind, rule.value].join('|')
}
export function budgetKey(budget: Pick<Budget, 'kind' | 'value'>) {
  return [budget.kind, budget.value].join('|')
}
export function validSelector(rule: Rule) {
  const { site, kind, value } = rule
  if (!domain(site) || siteKey(domain(site)) !== site) return false
  if (kind === 'site') return value === ''
  if (kind === 'area') return areas.some((a) => a === value)
  if (kind === 'scope') {
    const [type, id, ...rest] = value.split(':')
    if (!id || rest.length) return false
    const path =
      type === 'group'
        ? '/groups/' + id
        : type === 'channel' && !id.startsWith('@')
          ? '/channel/' + id
          : '/' + id
    return identify(new URL('https://' + site + path), value).scope === value
  }
  if (kind !== 'page' || !value.startsWith('/') || value.length > 220) return false
  const url = new URL('https://' + site + value)
  const [, first, second] = url.pathname.split('/')
  const scope =
    site === 'facebook.com'
      ? first === 'groups'
        ? 'group:' + second
        : 'profile:' + (first === 'profile.php' ? url.searchParams.get('id') : first)
      : site === 'youtube.com'
        ? 'channel:' + (first === 'channel' ? second : first)
        : undefined
  return identify(url, scope).page === value
}
function unique<T>(entries: T[], key: (item: T) => string) {
  check(new Set(entries.map(key)).size === entries.length, 'Duplicate rule or budget')
}
export function validateSettings(input: Settings): Settings {
  const s = structuredClone(input)
  only(s, Object.keys(initialSettings))
  check(integer(s.revision) && integer(s.scopeVersion))
  for (const key of ['enabled', 'onPage', 'notifications', 'profanity', 'dailyReview'] as const)
    check(typeof s[key] === 'boolean')
  check(s.mode === 'all' || s.mode === 'selected')
  s.include = normalizedSites(s.include)
  s.exclude = normalizedSites(s.exclude)
  check(!s.enabled || s.mode === 'all' || s.include.length > 0)
  check(integer(s.idleSeconds, 15, 3600) && integer(s.intensity, 0, 5) && integer(s.warning, 1, 99))
  check(integer(s.reviewHour, 0, 23) && integer(s.weeklyDay, -1, 6) && integer(s.askAfter, 0, 240))
  only(s.names, [...groups])
  for (const value of Object.values(s.names)) string(value, 48)
  const categoryIds = new Set<string>(groups)
  check(s.categories.length <= 100)
  for (const c of s.categories) {
    only(c, ['id', 'group', 'name'])
    string(c.id, 64)
    string(c.name, 48)
    check(isGroup(c.group) && !categoryIds.has(c.id))
    categoryIds.add(c.id)
  }
  unique(s.categories, (c) => c.name.trim().toLowerCase())
  check(s.rules.length <= 1000)
  for (const r of s.rules) {
    only(r, ['id', 'site', 'kind', 'value', 'category', 'feed', 'guard'])
    string(r.id, 80)
    check(validSelector(r) && (r.category === null || categoryIds.has(r.category)))
    for (const control of [r.feed, r.guard]) check(['inherit', 'on', 'off'].includes(control))
    check(r.site === 'facebook.com' || r.guard === 'inherit')
    check(['facebook.com', 'youtube.com'].includes(r.site) || r.feed === 'inherit')
    check(r.category !== null || r.feed !== 'inherit' || r.guard !== 'inherit')
  }
  unique(s.rules, (r) => r.id)
  unique(s.rules, ruleKey)
  check(s.budgets.length >= 1 && s.budgets.length <= 100)
  for (const b of s.budgets) {
    only(b, ['id', 'kind', 'value', 'minutes'])
    string(b.id, 80)
    check(integer(b.minutes, 1, 1440))
    check(
      b.kind === 'all'
        ? b.value === '' && b.id === 'daily'
        : b.kind === 'site'
          ? !!domain(b.value) && siteKey(domain(b.value)) === b.value
          : b.kind === 'category' && categoryIds.has(b.value) && groupFor(s, b.value) === 'wasted',
    )
  }
  check(s.budgets.some((b) => b.kind === 'all'))
  unique(s.budgets, (b) => b.id)
  unique(s.budgets, budgetKey)
  return s
}

export function selectors(page: PageContext) {
  const { site, area, scope, page: path } = page
  const list: Pick<Rule, 'site' | 'kind' | 'value'>[] = []
  if (path && (page.verified || !['group', 'profile', 'post', 'channel'].includes(area)))
    list.push({ site, kind: 'page', value: path })
  if (page.verified && page.via) list.push({ site, kind: 'page', value: page.via })
  if (page.verified && scope) list.push({ site, kind: 'scope', value: scope })
  list.push({ site, kind: 'area', value: area }, { site, kind: 'site', value: '' })
  return list
}
export function valuableSource(rule: Rule) {
  if (rule.site !== 'facebook.com' || rule.category !== 'valuable') return false
  if (rule.kind === 'scope') return true
  if (rule.kind !== 'page' || !rule.value.startsWith('/')) return false
  const area = identify(new URL('https://facebook.com' + rule.value)).area
  return area === 'group' || area === 'profile' || area === 'post'
}
export function policy(settings: Settings) {
  const index = new Map(settings.rules.map((r) => [ruleKey(r), r]))
  return (page: PageContext, manual?: string) => {
    const matches = selectors(page)
      .map((s) => index.get(ruleKey(s)))
      .filter((r): r is Rule => !!r)
    const winner = matches.find((r) => r.category !== null)
    const category = manual ?? winner?.category ?? 'unclassified'
    const decision: Decision = { category, group: groupFor(settings, category), version: settings.revision }
    if (manual) decision.manual = true
    else if (winner) decision.rule = { id: winner.id, kind: winner.kind, value: winner.value }
    // Unknown Facebook/YouTube sources cannot relax an enabled filter.
    const unsafe =
      !page.verified &&
      ['profile', 'group', 'post', 'member', 'channel', 'page', 'watch', 'groups'].includes(page.area)
    const control = (field: 'guard' | 'feed') => {
      for (const rule of matches) {
        if (rule[field] !== 'inherit' && !(unsafe && rule[field] === 'off')) return rule[field]
        if (field === 'guard' && page.verified && rule === winner && valuableSource(rule)) return 'off'
      }
      return 'inherit' as const
    }
    return { decision, feed: control('feed'), guard: control('guard') }
  }
}
export function manualDecision(settings: Settings, category: string): Decision {
  check(isGroup(category) || settings.categories.some((c) => c.id === category))
  return { category, group: groupFor(settings, category), manual: true, version: settings.revision }
}
export function recalculate(
  settings: Settings,
  segments: Segment[],
  ruleId?: string,
  replacement?: Record<string, string>,
) {
  const classify = policy(settings)
  const changed: Segment[] = []
  for (const row of segments) {
    const previous = row.decision
    const remap =
      replacement && Object.hasOwn(replacement, previous.category)
        ? replacement[previous.category]
        : undefined
    let decision = previous
    if (remap)
      decision = {
        ...previous,
        category: remap,
        group: groupFor(settings, remap),
        version: settings.revision,
      }
    else if (!previous.manual && ruleId !== '') {
      const next = classify(row.page).decision
      if (
        (!ruleId || next.rule?.id === ruleId || previous.rule?.id === ruleId) &&
        (next.category !== previous.category ||
          next.group !== previous.group ||
          next.rule?.id !== previous.rule?.id)
      )
        decision = next
    }
    if (decision !== previous) changed.push({ ...row, decision })
  }
  return changed
}
