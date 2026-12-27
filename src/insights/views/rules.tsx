import { Select } from '../../ui/select'
import { useState } from 'react'
import { Plus, ChevronRight, ExternalLink, Search, ChevronDown } from 'lucide-react'
import { domain, siteKey } from '../context'
import { searchText } from '../../ui/search'
import { parseSource, targetLink, targetScope } from '../source-address'
import { displayName } from '../source-names'
import { insights } from '../protocol'
import { groupFor, ruleKey, selectors, validSelector } from '../rules'
import { Choices, RuleFields } from '../rule-fields'
import { areas, groups, type Group, type Rule, type Settings } from '../types'
import { type RuleEdit, useReport } from './report'

export function Rules() {
  const { settings, t, selector, describe, category, edit, busy, run, save } = useReport()
  const [query, setQuery] = useState('')
  const [savingNames, setSavingNames] = useState<boolean>()
  const search = searchText(query.trim())
  const options = settings.rules.filter((rule) =>
    searchText(selector(rule) + ' ' + rule.site + ' ' + rule.value).includes(search),
  )
  return (
    <div className="ai-stack ai-section">
      <h3>{t('Classification rules', 'Quy tắc phân loại')}</h3>
      <p>
        {t(
          'Choose how to count time and filter content on each site.',
          'Chọn cách tính thời gian và lọc nội dung trên từng trang.',
        )}
      </p>
      <div className="ai-row">
        <label className="ai-grow ai-search">
          <Search aria-hidden />
          <span className="visually-hidden">{t('Find a rule', 'Tìm quy tắc')}</span>
          <input
            type="search"
            placeholder={t(
              'Find a site, group, profile or channel',
              'Tìm trang, nhóm, trang cá nhân hoặc kênh',
            )}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button className="ai-primary" onClick={() => edit({})}>
          <Plus />
          {t('Add rule', 'Thêm quy tắc')}
        </button>
      </div>
      <div className="ai-list ai-rules">
        {options.map((rule) => (
          <button key={rule.id} onClick={() => edit({ rule })}>
            <span>
              <strong dir="auto">{describe(rule).title}</strong>
              <small>{describe(rule).detail}</small>
            </span>
            <span className="ai-rule-category">
              {rule.category && <i aria-hidden data-group={groupFor(settings, rule.category)} />}
              {rule.category ? category(rule.category) : t('Default', 'Mặc định')}
            </span>
            <ChevronRight />
          </button>
        ))}
        {!options.length && <p>{t('No matching rules.', 'Không có quy tắc phù hợp.')}</p>}
      </div>
      <details className="ai-rule-help">
        <summary>
          <ChevronDown aria-hidden />
          {t('Which rule applies?', 'Quy tắc nào được áp dụng?')}
        </summary>
        <p>
          {t(
            'Your edits to individual visits come first. Attention then checks the exact page, verified group, profile or channel, section and finally the whole site. Each filter uses its first matching setting. Visits with no category stay unclassified.',
            'Ưu tiên nhãn bạn đặt cho từng lượt. Tiếp theo là trang cụ thể, nhóm, trang cá nhân hoặc kênh đã xác minh, khu vực rồi toàn bộ trang web. Mỗi bộ lọc dùng cài đặt khớp đầu tiên. Lượt chưa có nhãn sẽ ở mục Chưa phân loại.',
          )}
        </p>
      </details>
      <div className="ai-names">
        <label className="ai-check">
          <input
            type="checkbox"
            checked={savingNames ?? settings.rememberNames !== false}
            disabled={busy}
            aria-describedby="ai-remember-names"
            onChange={(e) => {
              const rememberNames = e.currentTarget.checked
              setSavingNames(rememberNames)
              void run(() => save({ ...settings, rememberNames })).finally(() => setSavingNames(undefined))
            }}
          />
          {t('Remember source names on this device', 'Ghi nhớ tên nguồn trên thiết bị này')}
        </label>
        <small id="ai-remember-names">
          {t(
            'Only for saved rules. Turn this off to forget names read from Facebook and YouTube. Names you enter stay with their rules.',
            'Chỉ áp dụng cho quy tắc đã lưu. Tắt để xóa tên tự nhận từ Facebook và YouTube. Tên bạn tự đặt vẫn được giữ trong quy tắc.',
          )}
        </small>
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
  const [link, setLink] = useState('')
  const [apply, setApply] = useState(false)
  const [deleting, setDelete] = useState(false)
  const [count, setCount] = useState<number>()
  const existing = settings.rules.some((r) => r.id === draft.id)
  const enteringLink = !options.rule && !options.page && draft.kind === 'scope'
  const target = enteringLink ? parseSource(link) : undefined
  const site = enteringLink ? (target?.site ?? '') : siteKey(domain(draft.site))
  const fb = site === 'facebook.com'
  const rule: Rule = {
    ...draft,
    site,
    value: enteringLink ? (target?.value ?? '') : draft.value,
    category: fb || site === 'youtube.com' ? draft.category : (draft.category ?? 'valuable'),
    guard: fb ? draft.guard : 'inherit',
    feed: fb || site === 'youtube.com' ? draft.feed : 'inherit',
  }
  const canName = rule.kind === 'scope' || rule.kind === 'page'
  const nickname = canName && draft.nickname?.trim()
  if (!nickname) delete rule.nickname
  const invalidName = !!nickname && !displayName(nickname)
  const destination = targetLink(rule)
  const { title, detail } = report.describe(rule)
  const scope = targetScope(rule)
  const original = scope && report.status.sourceNames?.[scope]
  const openLabel =
    rule.kind === 'page'
      ? t('Open page', 'Mở trang')
      : scope?.startsWith('group:')
        ? t('Open group', 'Mở nhóm')
        : scope?.startsWith('profile:')
          ? t('Open profile', 'Mở trang cá nhân')
          : t('Open channel', 'Mở kênh')
  const duplicate = settings.rules.some((r) => r.id !== rule.id && ruleKey(r) === ruleKey(rule))
  const invalid =
    !deleting &&
    (invalidName ||
      !validSelector(rule) ||
      duplicate ||
      (!rule.nickname && !rule.category && rule.feed === 'inherit' && rule.guard === 'inherit'))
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
        if (!invalid && !busy) void run(submit)
      }}
    >
      <h3>{existing ? t('Edit rule', 'Sửa quy tắc') : t('Add rule', 'Thêm quy tắc')}</h3>
      {!!choices.length ? (
        <label>
          {t('Apply to', 'Phạm vi')}
          <Select
            value={choices.findIndex((s) => ruleKey(s) === ruleKey(rule))}
            onChange={(e) => updateDraft(draftFor(choices[e.target.selectedIndex]))}
          >
            {choices.map((s, index) => (
              <option value={index} key={ruleKey(s)}>
                {s.kind === 'site' ? selector(s) + ' · ' + report.describe(s).detail : selector(s)}
              </option>
            ))}
          </Select>
        </label>
      ) : options.rule ? (
        <div className="ai-row ai-rule-target">
          <span>
            <strong dir="auto">{title}</strong>
            <small>{detail}</small>
          </span>
          {destination && (
            <a href={destination} target="_blank" rel="noreferrer noopener">
              <ExternalLink aria-hidden />
              {openLabel}
            </a>
          )}
        </div>
      ) : (
        <>
          <div className="ai-cols">
            {!enteringLink && (
              <label>
                {t('Domain', 'Tên miền')}
                <input
                  required
                  placeholder="example.org"
                  value={draft.site}
                  onChange={(e) => updateDraft({ ...draft, site: e.target.value })}
                />
              </label>
            )}
            <label>
              {t('Match by', 'Khớp theo')}
              <Select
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
              </Select>
            </label>
          </div>
          {draft.kind === 'area' && (
            <label>
              {t('Section', 'Khu vực')}
              <Select value={draft.value} onChange={(e) => updateDraft({ ...draft, value: e.target.value })}>
                {areas.map((a) => (
                  <option value={a} key={a}>
                    {area(a)}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {enteringLink && (
            <label>
              {t('Group, profile or channel link', 'Liên kết nhóm, trang cá nhân hoặc kênh')}
              <input
                required
                autoComplete="off"
                spellCheck={false}
                value={link}
                onChange={(e) => {
                  setLink(e.target.value)
                  setCount(undefined)
                }}
                placeholder={t('Paste a Facebook or YouTube link', 'Dán liên kết Facebook hoặc YouTube')}
                aria-invalid={!!link && !target}
              />
              <small>
                {target
                  ? detail
                  : link
                    ? t(
                        'Use a direct link to the group, profile or channel.',
                        'Dùng liên kết trực tiếp đến nhóm, trang cá nhân hoặc kênh.',
                      )
                    : t('You can also enter a YouTube @handle.', 'Bạn cũng có thể nhập @tên_kênh YouTube.')}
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
      {canName && !deleting && (
        <label>
          {t('Name in Attention', 'Tên trong Attention')}
          <input
            dir="auto"
            maxLength={80}
            value={draft.nickname ?? ''}
            placeholder={t('Optional nickname', 'Tên gợi nhớ (tùy chọn)')}
            aria-label={t('Name in Attention', 'Tên trong Attention')}
            aria-describedby="ai-rule-name-hint"
            aria-invalid={invalidName}
            onChange={(e) => updateDraft({ ...draft, nickname: e.target.value })}
          />
          <small id="ai-rule-name-hint">
            {invalidName
              ? t('Enter a name instead of a link or ID.', 'Hãy nhập tên, tránh liên kết hoặc mã số.')
              : original
                ? draft.nickname
                  ? t('Original name', 'Tên gốc') + ' · ' + original
                  : t('Leave blank to keep the original name.', 'Để trống để giữ tên gốc.')
                : rule.kind === 'scope' && settings.rememberNames !== false
                  ? t(
                      'Attention can learn the name when you open this source after saving.',
                      'Sau khi lưu, Attention có thể tự nhận tên khi bạn mở trang này.',
                    )
                  : t('Use a name you’ll recognize in Activity.', 'Đặt tên dễ nhận ra trong Hoạt động.')}
          </small>
        </label>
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
              onChange={(r) => updateDraft({ ...r, site: draft.site, value: draft.value })}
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
            <Select value={to} onChange={(e) => setTo(e.target.value)}>
              <Choices settings={replacement} copy={report} />
            </Select>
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
          <Select value={parent} onChange={(e) => setParent(e.target.value as Group)}>
            {groups.map((g) => (
              <option value={g} key={g}>
                {group(g)}
              </option>
            ))}
          </Select>
        </label>
        <button disabled={busy || !name.trim()} className="ai-primary">
          <Plus />
          {t('Add category', 'Thêm danh mục')}
        </button>
      </form>
    </div>
  )
}
