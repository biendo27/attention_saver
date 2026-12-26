import { searchText } from '../ui/search'
import type { Language } from '../core/contracts'
import type { Area, Group, Motive, PageContext, Rule, Settings, Range } from './types'
import { displayBudgetDelta, formatTime } from './feedback'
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
  function balance(used: number, limit: number) {
    const delta = displayBudgetDelta(used, limit)
    if (!delta) return t('Budget reached', 'Đã đạt hạn mức')
    const amount = time(Math.abs(delta))
    return delta > 0
      ? t(amount + ' over budget', 'Vượt hạn mức ' + amount)
      : t(amount + ' left today', 'Còn ' + amount + ' hôm nay')
  }
  function change(difference: number) {
    if (!difference) return t('Unchanged', 'Không đổi')
    const amount = time(Math.abs(difference))
    return difference > 0
      ? t(amount + ' more wasted', 'Lãng phí nhiều hơn ' + amount)
      : t(amount + ' less wasted', 'Lãng phí ít hơn ' + amount)
  }
  const percent = (part: number, total: number) =>
    total ? (part / total).toLocaleString(language, { style: 'percent', maximumFractionDigits: 1 }) : '—'
  const group = (g: Group) => settings.names[g] || t(...groupNames[g])
  const category = (id: string, fallback: Group = 'unclassified') =>
    isGroup(id) ? group(id) : (settings.categories.find((c) => c.id === id)?.name ?? group(fallback))
  let format: Intl.DateTimeFormat | undefined
  function dates({ from, to }: Range) {
    // Day keys are calendar dates. Do not shift them when the time zone changes.
    if (vi) {
      const end = to.split('-').reverse().join('/')
      if (from === to) return end
      const [y, m, d] = from.split('-')
      if (from.slice(0, 7) === to.slice(0, 7)) return d + '–' + end
      const start = from.slice(0, 4) === to.slice(0, 4) ? [d, m] : [d, m, y]
      return start.join('/') + ' – ' + end
    }
    format ??= new Intl.DateTimeFormat('en-GB', {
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
  // Hosts are already canonical. Fold each localized section once, even
  // when thousands of visits have different verified source names.
  const sections: Partial<Record<Area, string>> = {}
  function page(p: PageContext, mode?: 'search') {
    const search = mode === 'search'
    const section = search ? (sections[p.area] ??= searchText(area(p.area))) : area(p.area)
    const label = p.site + ' · ' + section
    if (!p.scope) return label
    const name = p.scope.slice(p.scope.indexOf(':') + 1)
    return label + ' · ' + (search && /[^a-z0-9.-]/.test(name) ? searchText(name) : name)
  }
  return {
    language,
    vi,
    t,
    time,
    balance,
    change,
    percent,
    dates,
    group,
    category,
    area,
    motive,
    kind,
    selector,
    page,
  }
}
export type Labels = ReturnType<typeof labels>
