import type { History, Segment } from './types'

const safeCell = (value: string | number) => {
  const text = String(value)
  const safe = typeof value === 'string' && /^(?:'|\s*[=+@-]|[\t\r\n])/.test(text) ? "'" + text : text
  return '"' + safe.replaceAll('"', '""') + '"'
}
function exportRow(s: Segment) {
  return {
    type: 'visit',
    day: s.day,
    site: s.page.site,
    area: s.page.area,
    group: s.decision.group,
    start: s.start,
    end: s.end,
    offsetMinutes: s.offset,
    durationMs: s.end - s.start,
    source: s.decision.manual ? 'manual' : (s.decision.rule?.kind ?? 'default'),
    focus: !!s.focusId,
    media: s.media,
  }
}
export function exportRows(history: History, site = '') {
  return [
    ...history.segments.filter((s) => !site || s.page.site === site).map(exportRow),
    ...history.totals
      .filter((t) => !site || t.site === site)
      .map((t) => ({ type: 'summary', day: t.day, site: t.site, group: t.group, durationMs: t.ms })),
  ]
}
export function serialize(rows: ReturnType<typeof exportRows>, format: 'csv' | 'json') {
  if (format === 'json') return JSON.stringify(rows, null, 2)
  const keys = [
    'type',
    'day',
    'site',
    'area',
    'group',
    'start',
    'end',
    'offsetMinutes',
    'durationMs',
    'source',
    'focus',
    'media',
  ]
  return [
    keys.join(','),
    ...rows.map((row) =>
      keys.map((k) => safeCell((row as Record<string, string | number>)[k] ?? '')).join(','),
    ),
  ].join('\r\n')
}
