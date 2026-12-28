import { Select } from '../ui/select'
import { valuableSource } from './rules'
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
  inlineControls,
  categoryOnly,
}: {
  rule: Rule
  settings: Catalog
  copy: Labels
  onChange: (r: Rule) => void
  disabled?: boolean
  inlineControls?: boolean
  categoryOnly?: boolean
}) {
  const { t } = copy
  function control(key: 'feed' | 'guard') {
    const guard = key === 'guard'
    const name = guard ? t('Videos', 'Video') : t('Feed', 'Bảng tin')
    const automatic = guard && valuableSource(rule)
    const choices: [Control, string][] = [
      [
        'inherit',
        inlineControls
          ? t('Auto', 'Tự động')
          : automatic
            ? t('Auto · Allow', 'Tự động · Cho phép')
            : t('Use defaults', 'Theo cài đặt'),
      ],
      ['off', guard ? t('Allow', 'Cho phép') : t('Show all', 'Hiện đủ')],
      ['on', guard ? t('Block', 'Chặn') : t('Filter', 'Lọc')],
    ]
    if (inlineControls) {
      return (
        <fieldset className="rule-choices" disabled={disabled}>
          <legend>
            {name}
            {automatic && rule.guard === 'inherit' && (
              <span>{t('Auto allows videos', 'Tự động cho phép')}</span>
            )}
          </legend>
          <section>
            {choices.map(([value, label]) => (
              <label key={value}>
                <input
                  type="radio"
                  name={key}
                  value={value}
                  checked={rule[key] === value}
                  onChange={() => onChange({ ...rule, [key]: value })}
                />
                <span>{label}</span>
              </label>
            ))}
          </section>
        </fieldset>
      )
    }
    return (
      <label>
        {name}
        <Select
          disabled={disabled}
          value={rule[key]}
          onChange={(e) => onChange({ ...rule, [key]: e.target.value as Control })}
        >
          {choices.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </label>
    )
  }
  const facebook = rule.site === 'facebook.com'
  const filters = facebook || rule.site === 'youtube.com'
  return (
    <>
      <label>
        {t('Category', 'Danh mục')}
        <Select
          disabled={disabled}
          value={rule.category ?? ''}
          onChange={(e) => onChange({ ...rule, category: e.target.value || null })}
        >
          {filters && <option value="">{t('Inherit', 'Kế thừa')}</option>}
          <Choices copy={copy} settings={settings} />
        </Select>
      </label>
      {!categoryOnly && filters && control('feed')}
      {!categoryOnly && facebook && control('guard')}
    </>
  )
}
