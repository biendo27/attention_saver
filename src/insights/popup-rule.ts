import { samePage } from './context'
import { address } from './source-address'
import type { PopupContext, PopupLocation } from './protocol'
import { ruleKey, selectors } from './rules'
import type { PageContext, Rule } from './types'

// A direct URL can address a saved rule. It cannot establish the identity
// of the content currently displayed by Facebook's single-page router.
export function directTarget(url: URL) {
  if (url.pathname.includes('//')) return
  const { site, area, scope, page } = address(url)
  if (site !== 'facebook.com' || (area !== 'group' && area !== 'profile') || !scope || !page) return
  // Exclude Facebook endpoints. A canonical numeric profile includes its id.
  if (area === 'profile' && /\.php$/i.test(page)) return
  return { scope, path: page }
}

export function popupLocation(tab: number, page: PageContext, url: URL): PopupLocation {
  const target = directTarget(url)
  return target ? { tab, page, target } : { tab, page }
}

export function samePopupLocation(a: PopupLocation, b: PopupLocation) {
  if (a.tab !== b.tab) return false
  if (a.target || b.target) return a.target?.scope === b.target?.scope && a.target?.path === b.target?.path
  return samePage(a.page, b.page)
}

export function unknownSource({ page, target }: PopupLocation) {
  return (
    !target &&
    page.site === 'facebook.com' &&
    !page.verified &&
    ['groups', 'group', 'profile', 'post', 'member'].includes(page.area)
  )
}

function choices({ page, target }: PopupLocation): PopupContext['selector'][] {
  if (target)
    return [
      { site: page.site, kind: 'page', value: target.path },
      { site: page.site, kind: 'scope', value: target.scope },
    ]
  return selectors(page)
}

export function popupRule(location: PopupLocation, rules: Rule[]) {
  const { page, target } = location
  const options = choices(location)
  const selector = options.find((s) => s.kind === 'scope') ?? options[0]
  const index = new Map(rules.map((r) => [ruleKey(r), r]))
  const primary = index.get(ruleKey(selector))
  // Exact page overrides take precedence, including the source of a Reel.
  const exact = options
    .filter((s) => s.kind === 'page')
    .map((s) => index.get(ruleKey(s)))
    .find(Boolean)
  const rule = exact ?? primary
  // The default option previews what removing this one category would do.
  // A direct address without proof cannot predict the applied category yet.
  const parent = selectors(page)
    .map((s) => index.get(ruleKey(s)))
    .find((r) => r !== rule && r?.category)
  return {
    selector,
    rule,
    inheritedCategory: target && !page.verified ? undefined : (parent?.category ?? 'unclassified'),
    inheritedFrom: target && !page.verified ? undefined : parent?.kind,
    savedCategory: exact?.category ?? primary?.category ?? undefined,
  }
}

export function canEditRule(current: PopupContext, draft: PopupLocation, rule: Rule, rules: Rule[]) {
  if (!samePopupLocation(current, draft) || unknownSource(current)) return false
  const key = ruleKey(rule)
  if (!choices(current).some((s) => ruleKey(s) === key)) return false
  if (!current.target || (current.page.verified && draft.page.verified)) return true
  // A pending source editor may only change the category. Preserve explicit
  // filter choices even if the source finishes loading while the user edits.
  const previous = rules.find((r) => ruleKey(r) === key)
  return (
    (!previous || previous.id === rule.id) &&
    rule.nickname === previous?.nickname &&
    rule.guard === (previous?.guard ?? 'inherit') &&
    rule.feed === (previous?.feed ?? 'inherit')
  )
}
