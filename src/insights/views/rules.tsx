import { useState } from 'react'
import { Plus, ChevronRight } from 'lucide-react'
import { domain, siteKey, channelId } from '../context'
import { insights } from '../protocol'
import { groupFor, ruleKey, selectors, validSelector } from '../rules'
import { Choices, RuleFields } from '../rule-fields'
import { areas, groups, type Group, type Rule, type Settings } from '../types'
import { type RuleEdit, useReport } from './report'

export function Rules() {
  const { settings, t, selector, kind, category, edit } = useReport()
  const [query, setQuery] = useState('')
  const search = query.trim().toLowerCase()
  const options = settings.rules.filter((rule) => selector(rule).toLowerCase().includes(search))
  return (
    <div className="ai-stack ai-section">
      <h3>{t('Classification rules', 'Quy tắc phân loại')}</h3>
      <p>
        {t(
          'A manual edit wins, then exact page, verified group, profile or channel, section, and finally site. Unmatched visits are unclassified. Each filter follows its own first matching choice.',
          'Ưu tiên sửa tay, rồi trang cụ thể, nhóm, trang cá nhân hoặc kênh đã xác minh, khu vực và cuối cùng tên miền. Lượt không khớp sẽ chưa phân loại. Từng bộ lọc dùng lựa chọn khớp đầu tiên của riêng nó.',
        )}
      </p>
      <div className="ai-row">
        <label className="ai-grow">
          {t('Find a rule', 'Tìm quy tắc')}
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <button className="ai-primary" onClick={() => edit({})}>
          <Plus />
          {t('Add rule', 'Thêm quy tắc')}
        </button>
      </div>
      <div className="ai-list">
        {options.map((rule) => (
          <button key={rule.id} onClick={() => edit({ rule })}>
            <span>
              <small>{kind(rule.kind)}</small>
              {selector(rule)}
            </span>
            <span>{rule.category ? category(rule.category) : t('Inherit', 'Kế thừa')}</span>
            <ChevronRight />
          </button>
        ))}
        {!options.length && <p>{t('No matching rules.', 'Không có quy tắc phù hợp.')}</p>}
      </div>
    </div>
  )
}

export function RuleEditor({ options, cancel }: { options: RuleEdit; cancel: () => void }) {
  const report = useReport()
  const { settings, t, kind, selector, area, run, busy, save } = report
  const choices = options.page ? selectors(options.page) : []
  function draftFor(selection?: Pick<Rule, 'site' | 'kind' | 'value'>): Rule {
    const current = selection && settings.rules.find((r) => ruleKey(r) === ruleKey(selection))
    return (
      current ?? {
        id: crypto.randomUUID(),
        kind: 'site',
        value: '',
        site: '',
        ...selection,
        category: 'valuable',
        feed: 'inherit',
        guard: 'inherit',
      }
    )
  }
  const [draft, setDraft] = useState(
    () => options.rule ?? draftFor(choices.find((s) => s.kind === 'scope') ?? choices[0]),
  )
  const [apply, setApply] = useState(false)
  const [deleting, setDelete] = useState(false)
  const [count, setCount] = useState<number>()
  const existing = settings.rules.some((r) => r.id === draft.id)
  const site = siteKey(domain(draft.site))
  const fb = site === 'facebook.com'
  const rule: Rule = {
    ...draft,
    site,
    value:
      draft.kind === 'scope' && site === 'youtube.com' && draft.value.startsWith('channel:@')
        ? 'channel:' + (channelId(draft.value.slice(8)) ?? draft.value.slice(8))
        : draft.value,
    category: fb || site === 'youtube.com' ? draft.category : (draft.category ?? 'valuable'),
    guard: fb ? draft.guard : 'inherit',
    feed: fb || site === 'youtube.com' ? draft.feed : 'inherit',
  }
  const duplicate = settings.rules.some((r) => r.id !== rule.id && ruleKey(r) === ruleKey(rule))
  const invalid =
    !deleting &&
    (!validSelector(rule) ||
      duplicate ||
      (!rule.category && rule.feed === 'inherit' && rule.guard === 'inherit'))
  const needsPreview = apply && count === undefined
  async function submit() {
    const rules = settings.rules.filter((r) => r.id !== rule.id)
    if (!deleting) rules.push(rule)
    const next = { ...settings, rules }
    const applyRule = apply ? rule.id : undefined
    if (needsPreview) {
      setCount(
        await insights({
          op: 'preview',
          change: { settings: next, applyRule, generation: report.generation },
        }),
      )
      return
    }
    await save(next, { applyRule })
  }
  function updateDraft(value: Rule) {
    setDraft(value)
    setCount(undefined)
    setDelete(false)
  }
  return (
    <form
      className="ai-stack ai-section"
      onSubmit={(e) => {
        e.preventDefault()
        void run(submit)
      }}
    >
      <h3>{existing ? t('Edit rule', 'Sửa quy tắc') : t('Add rule', 'Thêm quy tắc')}</h3>
      {!!choices.length ? (
        <label>
          {t('Apply to', 'Phạm vi')}
          <select
            value={ruleKey(rule)}
            onChange={(e) => updateDraft(draftFor(choices.find((s) => ruleKey(s) === e.target.value)))}
          >
            {choices.map((s) => (
              <option value={ruleKey(s)} key={ruleKey(s)}>
                {kind(s.kind)} · {selector(s)}
              </option>
            ))}
          </select>
        </label>
      ) : options.rule ? (
        <strong>
          {kind(rule.kind)} · {selector(rule)}
        </strong>
      ) : (
        <>
          <div className="ai-cols">
            <label>
              {t('Domain', 'Tên miền')}
              <input
                required
                placeholder="example.org"
                value={draft.site}
                onChange={(e) => updateDraft({ ...draft, site: e.target.value })}
              />
            </label>
            <label>
              {t('Match by', 'Khớp theo')}
              <select
                value={draft.kind}
                onChange={(e) =>
                  updateDraft({
                    ...draft,
                    kind: e.target.value as Rule['kind'],
                    value: e.target.value === 'area' ? 'feed' : '',
                  })
                }
              >
                {(['site', 'area', 'scope'] as const).map((k) => (
                  <option key={k} value={k}>
                    {kind(k)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {draft.kind === 'area' && (
            <label>
              {t('Section', 'Khu vực')}
              <select value={draft.value} onChange={(e) => updateDraft({ ...draft, value: e.target.value })}>
                {areas.map((a) => (
                  <option value={a} key={a}>
                    {area(a)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {draft.kind === 'scope' && (
            <label>
              {t('Source key', 'Khóa nguồn')}
              <input
                required
                value={draft.value}
                onChange={(e) => updateDraft({ ...draft, value: e.target.value })}
                placeholder={fb ? 'group:team' : 'channel:@example'}
              />
              <small>
                {t(
                  'Use group:id or profile:id for Facebook and channel:@handle or channel:ID for YouTube. Only verified pages will match.',
                  'Dùng group:id hoặc profile:id cho Facebook và channel:@tên hoặc channel:ID cho YouTube. Chỉ khớp khi trang đã được xác minh.',
                )}
              </small>
            </label>
          )}
          <small>
            {t(
              'Choose a visit in Activity to match a specific page.',
              'Chọn một lượt trong Hoạt động để tạo quy tắc cho trang cụ thể.',
            )}
          </small>
        </>
      )}
      {duplicate && !deleting && (
        <p role="alert">
          {t(
            'A rule already covers this selection. Edit it in Rules.',
            'Phạm vi này đã có quy tắc. Hãy sửa trong Quy tắc.',
          )}
        </p>
      )}
      {!deleting && (
        <>
          <div className="ai-cols">
            <RuleFields
              settings={settings}
              copy={report}
              rule={rule}
              onChange={(r) => updateDraft({ ...r, site: draft.site })}
            />
          </div>
          {fb && (rule.kind === 'scope' || rule.kind === 'page') && (
            <p>
              {t(
                'Auto allows videos on a verified Facebook source marked Valuable. Choose Block to keep the guard on. Feed settings stay unchanged.',
                'Khi bạn đánh dấu một nguồn Facebook đã xác minh là Hữu ích, chế độ Tự động cho phép video ở đó. Chọn Chặn để giữ khóa video. Bảng tin vẫn được lọc như trước.',
              )}
            </p>
          )}
        </>
      )}
      {existing && (
        <label className="ai-check">
          <input
            type="checkbox"
            checked={deleting}
            onChange={(e) => {
              setDelete(e.target.checked)
              setCount(undefined)
            }}
          />
          {t('Remove this rule', 'Xóa quy tắc này')}
        </label>
      )}
      <label className="ai-check">
        <input
          type="checkbox"
          checked={apply}
          onChange={(e) => {
            setApply(e.target.checked)
            setCount(undefined)
          }}
        />
        {t('Also update matching history (up to 90 days)', 'Cập nhật cả lịch sử phù hợp (tối đa 90 ngày)')}
      </label>
      <p>
        {apply
          ? t(
              'Keeps manual edits. Recalculates time and budgets. Past filter behavior is unchanged.',
              'Giữ sửa tay. Tính lại thời gian và hạn mức. Không đổi hành vi lọc trong quá khứ.',
            )
          : t('Only future activity changes.', 'Chỉ đổi hoạt động từ bây giờ.')}
      </p>
      {count !== undefined && (
        <strong role="status">
          {count} {t('segments will change.', 'khoảng thời gian sẽ thay đổi.')}
        </strong>
      )}
      <div className="ai-row">
        <button className={deleting ? 'ai-danger' : 'ai-primary'} disabled={invalid || busy}>
          {needsPreview
            ? t('Preview changes', 'Xem trước thay đổi')
            : deleting
              ? t('Confirm removal', 'Xác nhận xóa')
              : t('Save rule', 'Lưu quy tắc')}
        </button>
        <button type="button" onClick={cancel}>
          {t('Cancel', 'Hủy')}
        </button>
      </div>
    </form>
  )
}

function removeCategory(settings: Settings, id: string, to: string) {
  const categories = settings.categories.filter((c) => c.id !== id)
  const rules = settings.rules.map((r) => (r.category === id ? { ...r, category: to } : r))
  const budgets = settings.budgets.flatMap((b) => {
    if (b.kind !== 'category' || b.value !== id) return [b]
    return groupFor(settings, to) !== 'wasted' ||
      settings.budgets.some((other) => other.kind === 'category' && other.value === to)
      ? []
      : [{ ...b, value: to }]
  })
  return { ...settings, categories, rules, budgets }
}
export function Categories() {
  const report = useReport()
  const { settings, t, group, run, busy, save } = report
  const [names, setNames] = useState(settings.names)
  const [items, setItems] = useState(settings.categories)
  const [name, setName] = useState('')
  const [parent, setParent] = useState<Group>('valuable')
  const [remove, setRemove] = useState('')
  const [to, setTo] = useState('unclassified')
  const replacement = removeCategory(settings, remove, to)
  return (
    <div className="ai-section ai-stack">
      <form
        className="ai-stack"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => save({ ...settings, names, categories: items }))
        }}
      >
        <h3>{t('Group names', 'Tên nhóm')}</h3>
        <div className="ai-cols">
          {groups.map((g) => (
            <label key={g}>
              {group(g)}
              <input
                value={names[g] ?? ''}
                maxLength={48}
                placeholder={group(g)}
                onChange={(e) => {
                  const next = { ...names, [g]: e.target.value }
                  if (!e.target.value) delete next[g]
                  setNames(next)
                }}
              />
            </label>
          ))}
        </div>
        {!!items.length && <h3>{t('Custom categories', 'Danh mục riêng')}</h3>}
        {items.map((c) => (
          <div className="ai-row" key={c.id}>
            <label className="ai-grow">
              {group(c.group)}
              <input
                required
                value={c.name}
                maxLength={48}
                onChange={(e) =>
                  setItems(items.map((item) => (item === c ? { ...item, name: e.target.value } : item)))
                }
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setRemove(c.id)
                setTo('unclassified')
              }}
            >
              {t('Remove', 'Xóa')}
            </button>
          </div>
        ))}
        <div>
          <button className="ai-soft" disabled={busy}>
            {t('Save names', 'Lưu tên')}
          </button>
        </div>
      </form>
      {remove && (
        <div className="ai-stack ai-banner">
          <label>
            {t('Move existing visits and rules for ', 'Chuyển lượt và quy tắc của ')}
            {report.category(remove)}
            {t(' to', ' sang')}
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              <Choices settings={replacement} copy={report} />
            </select>
          </label>
          <p>
            {t(
              'Manual labels move too. Older daily summaries stay unchanged.',
              'Bao gồm nhãn sửa tay. Giữ nguyên tổng ngày cũ.',
            )}
          </p>
          {settings.budgets.length !== replacement.budgets.length && (
            <p role="alert">
              {t('The old category budget will be removed.', 'Hạn mức của danh mục cũ sẽ bị xóa.')}
            </p>
          )}
          <div className="ai-row">
            <button
              className="ai-danger"
              disabled={busy}
              onClick={() => run(() => save(replacement, { replace: { [remove]: to } }))}
            >
              {t('Move and delete', 'Chuyển và xóa')}
            </button>
            <button onClick={() => setRemove('')}>{t('Cancel', 'Hủy')}</button>
          </div>
        </div>
      )}
      <form
        className="ai-row"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() =>
            save({
              ...settings,
              names,
              categories: [...items, { id: crypto.randomUUID(), name: name.trim(), group: parent }],
            }),
          )
        }}
      >
        <label className="ai-grow">
          {t('New category', 'Danh mục mới')}
          <input value={name} maxLength={48} required onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          {t('Group', 'Nhóm')}
          <select value={parent} onChange={(e) => setParent(e.target.value as Group)}>
            {groups.map((g) => (
              <option value={g} key={g}>
                {group(g)}
              </option>
            ))}
          </select>
        </label>
        <button disabled={busy || !name.trim()} className="ai-primary">
          <Plus />
          {t('Add category', 'Thêm danh mục')}
        </button>
      </form>
    </div>
  )
}
