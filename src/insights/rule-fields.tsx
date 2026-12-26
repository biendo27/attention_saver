import type { Labels } from './labels'
import { groups, type Rule, type Settings, type Control } from './types'

type Catalog = Pick<Settings, 'categories' | 'names'>
export function Choices({ copy, settings }: { copy: Labels; settings: Catalog }) {
  return (
    <>
      {groups.map((g) => (
        <option key={g} value={g}>
          {copy.group(g)}
        </option>
      ))}
      {settings.categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} · {copy.group(c.group)}
        </option>
      ))}
    </>
  )
}

export function RuleFields({
  rule,
  settings,
  copy,
  onChange,
  disabled,
}: {
  rule: Rule
  settings: Catalog
  copy: Labels
  onChange: (r: Rule) => void
  disabled?: boolean
}) {
  const { t } = copy
  function control(key: 'feed' | 'guard', name: string) {
    return (
      <label>
        {name}
        <select
          disabled={disabled}
          value={rule[key]}
          onChange={(e) => onChange({ ...rule, [key]: e.target.value as Control })}
        >
          <option value="inherit">{t('Inherit', 'Kế thừa')}</option>
          <option value="on">{t('On', 'Bật')}</option>
          <option value="off">{t('Off', 'Tắt')}</option>
        </select>
      </label>
    )
  }
  const facebook = rule.site === 'facebook.com'
  const filters = facebook || rule.site === 'youtube.com'
  return (
    <>
      <label>
        {t('Category', 'Danh mục')}
        <select
          disabled={disabled}
          value={rule.category ?? ''}
          onChange={(e) => onChange({ ...rule, category: e.target.value || null })}
        >
          {filters && <option value="">{t('Inherit', 'Kế thừa')}</option>}
          <Choices copy={copy} settings={settings} />
        </select>
      </label>
      {filters && control('feed', t('Feed Filter', 'Lọc bảng tin'))}
      {facebook && control('guard', t('Video Guard', 'Khóa video'))}
    </>
  )
}
