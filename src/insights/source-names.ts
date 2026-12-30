import { searchText } from '../ui/search'
import { targetPage, type Target } from './source-address'
import type { Area, PageContext, Rule } from './types'

export type SourceNames = Record<string, string>

// Only readable display text is eligible. A page title, URL, opaque ID or
// control character must not become a label just because it was in a heading.
export function displayName(input?: string) {
  if (typeof input !== 'string') return
  const name = input
    .replace(
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,
      '',
    )
    .replace(/\s+/gu, ' ')
    .trim()
  if (
    !name ||
    !/\p{L}/u.test(name) ||
    /(?:https?:\/\/|www\.|(?:facebook|youtube)\.com\/|^\/|^(?:group|channel|profile):|\d{6,}|\bUC[\w-]{22}\b|\bpfbid[\w-]{10,}\b)/iu.test(
      name,
    )
  )
    return
  return Array.from(name).slice(0, 100).join('')
}

function handle(scope: string) {
  const [kind, id] = scope.split(':')
  if (!id || (kind === 'channel' && !id.startsWith('@'))) return
  if (/^[a-z\d_-]{18,}$/i.test(id) && /\d/.test(id)) return
  const name = displayName(id)
  if (!name) return
  if (kind === 'group') return name.charAt(0).toUpperCase() + name.slice(1).replace(/[.-]+/g, ' ')
  return name.startsWith('@') ? name : '@' + name
}

type Copy = (en: string, vi: string) => string
type Identity = { title: string; detail: string }

export function sourceNames(
  t: Copy,
  area: (id: Area) => string,
  rules: Rule[] = [],
  known: SourceNames = {},
) {
  const aliases = new Map<string, string>()
  const exact = new Map<string, string>()
  const saved = new Map<string, Identity>()
  const key = (r: Target) => r.site + '|' + r.kind + '|' + r.value
  const host = (site: string) =>
    site === 'facebook.com' ? 'Facebook' : site === 'youtube.com' ? 'YouTube' : site
  for (const r of rules) {
    const name = displayName(r.nickname)
    if (!name) continue
    if (r.kind === 'scope') aliases.set(r.value, name)
    if (r.kind === 'page') exact.set(r.site + r.value, name)
  }
  const scopeName = (scope: string) => aliases.get(scope) ?? displayName(known[scope]) ?? handle(scope)
  const scopeKind = (scope: string) =>
    scope.startsWith('group:')
      ? t('Facebook group', 'Nhóm Facebook')
      : scope.startsWith('profile:')
        ? t('Facebook Page or profile', 'Trang hoặc hồ sơ Facebook')
        : t('YouTube channel', 'Kênh YouTube')
  const noName = (scope: string) =>
    scope.startsWith('group:')
      ? t('Unnamed group', 'Nhóm chưa đặt tên')
      : scope.startsWith('profile:')
        ? t('Unnamed Page or profile', 'Trang hoặc hồ sơ chưa đặt tên')
        : t('Unnamed channel', 'Kênh chưa đặt tên')
  const specific = (p: PageContext) => {
    if (p.area === 'post') return t('Facebook post', 'Bài viết Facebook')
    if (p.area === 'reels') return t('Facebook Reel', 'Reel Facebook')
    if (p.area === 'watch') return t('YouTube video', 'Video YouTube')
    if (p.area === 'shorts') return t('YouTube Short', 'Video ngắn YouTube')
    return p.scope ? scopeKind(p.scope) : host(p.site) + ' · ' + area(p.area)
  }
  function raw(r: Target): Identity {
    if (r.kind === 'site') return { title: host(r.site), detail: t('Entire site', 'Toàn bộ trang web') }
    if (r.kind === 'area') return { title: area(r.value as Area), detail: host(r.site) }
    if (r.kind === 'scope')
      return { title: scopeName(r.value) ?? noName(r.value), detail: scopeKind(r.value) }
    const p = targetPage(r)
    if (!p) return { title: host(r.site), detail: t('This page only', 'Chỉ trang này') }
    const title = exact.get(p.site + r.value) ?? (p.scope && scopeName(p.scope))
    return title
      ? { title, detail: specific(p) + ' · ' + t('This page only', 'Chỉ trang này') }
      : { title: specific(p), detail: t('This page only', 'Chỉ trang này') }
  }
  // Distinguish colliding display names without merging targets or exposing
  // any part of an ID. Keep the same order when the rule list is filtered.
  const duplicates = new Map<string, string[]>()
  for (const r of rules) {
    const id = key(r),
      item = raw(r)
    saved.set(id, item)
    const name = searchText(item.title + '|' + item.detail)
    const matches = duplicates.get(name)
    if (matches) matches.push(id)
    else duplicates.set(name, [id])
  }
  for (const ids of duplicates.values())
    if (ids.length > 1) {
      ids.sort().forEach((id, i) => {
        const item = saved.get(id)!
        item.title += ' (' + (i + 1) + ')'
      })
    }
  const describe = (r: Target) => saved.get(key(r)) ?? raw(r)
  function selector(r: Target) {
    const { title, detail } = describe(r)
    return r.kind === 'site' ? title : title + ' · ' + detail
  }
  function page(p: PageContext, multipleSources = false) {
    const namedPage =
      exact.size && p.page && exact.has(p.site + p.page)
        ? describe({ site: p.site, kind: 'page', value: p.page }).title
        : undefined
    if (multipleSources)
      return [namedPage, specific(p), t('Multiple sources', 'Nhiều nguồn')].filter(Boolean).join(' · ')
    const source = p.scope ? describe({ site: p.site, kind: 'scope', value: p.scope }) : undefined
    const name = namedPage || source?.title
    return name ? name + ' · ' + specific(p) : p.site + ' · ' + area(p.area)
  }
  function searchPages(rows: { page: PageContext }[]) {
    // Thousands of visits can share a displayed source. Normalize it once
    // per section during this pass. Never retain addresses between searches.
    const sections: Partial<Record<Area, Map<string, string>>> = {}
    return rows.map(({ page: p }) => {
      const labels = (sections[p.area] ??= new Map<string, string>())
      let key = p.scope || p.site
      // Canonical paths start with / and neither a site nor a scope can contain |.
      if (exact.size && p.page && exact.has(p.site + p.page)) key += '|' + p.site + p.page
      const hit = labels.get(key)
      if (hit !== undefined) return hit
      const text = searchText(page(p))
      labels.set(key, text)
      return text
    })
  }
  return { describe, selector, page, searchPages }
}
