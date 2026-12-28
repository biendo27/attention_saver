import { check, only, string } from '../core/state-validation'
import { motives, type Segment, type Settings, type Reflection } from './types'
import { groupFor, isGroup, manualDecision, recalculate, ruleKey, validateSettings } from './rules'
import type { Change } from './protocol'

export function settingsChange(change: Change, before: Settings) {
  const settings = validateSettings(change.settings)
  check(settings.revision === before.revision, 'Conflict')
  const scope = (s: Settings) => JSON.stringify([s.enabled, s.mode, s.include, s.exclude, s.idleSeconds])
  const different = scope(settings) !== scope(before)
  // A future-only rule change can change Wasted without any change in
  // browsing. Compare only periods using the same classification policy.
  const labels = (s: Settings) =>
    JSON.stringify(
      s.rules
        .filter((r) => r.category !== null)
        .map((r) => ruleKey(r) + '|' + groupFor(s, r.category!))
        .sort(),
    )
  const changedLabels = before.enabled && labels(settings) !== labels(before)
  settings.scopeVersion = before.scopeVersion + Number(different || changedLabels)
  settings.revision++
  const { replace, applyRule } = change
  if (applyRule) check([...before.rules, ...settings.rules].some((r) => r.id === applyRule))
  const has = (id: string) => isGroup(id) || settings.categories.some((c) => c.id === id)
  for (const c of before.categories) {
    if (!has(c.id)) check(replace && Object.hasOwn(replace, c.id) && has(replace[c.id]))
    else check(groupFor(settings, c.id) === c.group)
  }
  if (replace) {
    for (const [old, id] of Object.entries(replace)) {
      check(before.categories.some((c) => c.id === old) && !has(old) && has(id))
    }
  }
  const update = (rows: Segment[]) => recalculate(settings, rows, applyRule ?? '', replace)
  const alerts = (s: Settings) => JSON.stringify([s.onPage, s.notifications, s.warning, s.budgets])
  const resetWaiting =
    different || changedLabels || !!applyRule || !!replace || alerts(before) !== alerts(settings)
  return { settings, different, update, resetWaiting }
}
export function validateReflection(value: Reflection) {
  only(value, ['motive', 'note', 'unplanned', 'skipped'])
  if (value.motive !== undefined) check(motives.includes(value.motive))
  if (value.note !== undefined) string(value.note, 500, true)
  for (const flag of [value.unplanned, value.skipped]) check(flag === undefined || typeof flag === 'boolean')
  check(!value.skipped || (!value.motive && !value.unplanned))
  return value
}
export function editVisit(settings: Settings, rows: Segment[], category?: string, reflection?: Reflection) {
  const decision = category ? manualDecision(settings, category) : undefined
  if (reflection) validateReflection(reflection)
  check(decision || reflection)
  return rows.map((row) => ({
    ...row,
    decision: decision ?? row.decision,
    ...(reflection ? { reflection } : {}),
  }))
}
