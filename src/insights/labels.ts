import type { Language } from '../core/contracts'
import type { Area, Group, Motive, PageContext, Rule, Settings, Range } from './types'
import { formatTime } from './feedback'
import { isGroup } from './rules'

type Pair = [string, string]
const groupNames: Record<Group, Pair> = {
  valuable: ['Valuable', 'Hữu ích'],
  wasted: ['Wasted', 'Lãng phí'],
  neutral: ['Neutral', 'Trung tính'],
  unclassified: ['Unclassified', 'Chưa phân loại'],
}
const areas: Record<Area, Pair> = {
  home: ['Home', 'Trang chủ'],
  page: ['Other page', 'Trang khác'],
  feed: ['Feed', 'Bảng tin'],
  groups: ['Groups', 'Các nhóm'],
  group: ['Group', 'Nhóm'],
  member: ['Group member', 'Thành viên nhóm'],
  profile: ['Profile', 'Trang cá nhân'],
  post: ['Post', 'Bài viết'],
  reels: ['Reels', 'Reels'],
  videos: ['Videos', 'Video'],
  messages: ['Messages', 'Tin nhắn'],
  search: ['Search', 'Tìm kiếm'],
  channel: ['Channel', 'Kênh'],
  watch: ['Watch', 'Xem video'],
  shorts: ['Shorts', 'Shorts'],
}
const motives: Record<Motive, Pair> = {
  habit: ['Habit', 'Thói quen'],
  bored: ['Boredom', 'Chán'],
  avoidance: ['Avoiding a hard task', 'Né việc khó'],
  break: ['A break', 'Nghỉ ngơi'],
  research: ['Finding information', 'Tìm thông tin'],
  notification: ['A notification', 'Thông báo'],
  work: ['Work', 'Công việc'],
  other: ['Other', 'Khác'],
}
const kinds: Record<Rule['kind'], Pair> = {
  site: ['Site', 'Tên miền'],
  area: ['Section', 'Khu vực'],
  page: ['Exact page', 'Trang cụ thể'],
  scope: ['Verified source', 'Nguồn đã xác minh'],
}
export function labels(language: Language, settings: Pick<Settings, 'categories' | 'names'>) {
  const vi = language === 'vi'
  const t = (en: string, viText: string) => (vi ? viText : en)
  const time = (ms: number) => formatTime(ms, vi)
  const percent = (part: number, total: number) =>
    total ? (part / total).toLocaleString(language, { style: 'percent', maximumFractionDigits: 1 }) : '—'
  const group = (g: Group) => settings.names[g] || t(...groupNames[g])
  const category = (id: string, fallback: Group = 'unclassified') =>
    isGroup(id) ? group(id) : (settings.categories.find((c) => c.id === id)?.name ?? group(fallback))
  let format: Intl.DateTimeFormat | undefined
  function dates({ from, to }: Range) {
    // Day keys are calendar dates. Do not shift them when the time zone changes.
    if (vi && from === to) return from.split('-').reverse().join('/')
    format ??= new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    return format.formatRange(new Date(from), new Date(to))
  }
  const area = (key: Area) => t(...areas[key])
  const motive = (key: Motive) => t(...motives[key])
  const kind = (key: Rule['kind']) => t(...kinds[key])
  function scope(value: string) {
    const [type, id] = value.split(':')
    return [area(type as Area), id].join(' · ')
  }
  function selector(rule: Pick<Rule, 'kind' | 'value' | 'site'>) {
    if (rule.kind === 'site') return rule.site
    return (
      rule.site +
      (rule.kind === 'page'
        ? rule.value
        : ' · ' + (rule.kind === 'scope' ? scope(rule.value) : area(rule.value as Area)))
    )
  }
  function page(p: PageContext) {
    return p.site + ' · ' + area(p.area) + (p.scope ? ' · ' + p.scope.split(':')[1] : '')
  }
  return { language, vi, t, time, percent, dates, group, category, area, motive, kind, selector, page }
}
export type Labels = ReturnType<typeof labels>
