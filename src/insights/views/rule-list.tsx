import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Plus, ChevronRight, Search, ChevronDown } from 'lucide-react'
import { PageControls } from '../../ui/page-controls'
import { searchText } from '../../ui/search'
import { groupFor, ruleLimit } from '../rules'
import type { Rule } from '../types'
import { useReport } from './report'

const pageSize = 20

export function Rules() {
  const { settings, t, language, selector, describe, category, edit, busy, run, save, ruleOrigin } =
    useReport()
  const [query, setQuery] = useState(ruleOrigin?.query ?? '')
  const [browse, setBrowse] = useState(ruleOrigin?.browse ?? 0)
  const [matches, setMatches] = useState(ruleOrigin?.matches ?? 0)
  const [savingNames, setSavingNames] = useState<boolean>()
  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const { rules } = settings
  const full = rules.length >= ruleLimit
  const search = searchText(query.trim())
  const searching = !!search
  const index = useMemo(
    () => (searching ? rules.map((r) => searchText(selector(r) + ' ' + r.site + ' ' + r.value)) : undefined),
    [rules, selector, searching],
  )
  const options = index ? rules.filter((_, i) => index[i].includes(search)) : rules
  const total = options.length
  const start = Math.min(
    searching ? matches : browse,
    Math.max(0, Math.floor((total - 1) / pageSize) * pageSize),
  )
  function turn(offset: number) {
    if (searching) setMatches(offset)
    else setBrowse(offset)
    list.current?.focus({ preventScroll: true })
    field.current?.scrollIntoView({ block: 'start' })
  }
  function open(rule?: Rule) {
    const top = list.current?.closest('dialog')?.scrollTop ?? 0
    edit({ rule }, { query, browse, matches, top, id: rule?.id })
  }
  useLayoutEffect(() => {
    if (!ruleOrigin) return
    const dialog = list.current?.closest('dialog')
    if (dialog) dialog.scrollTop = ruleOrigin.top
    // The rule can disappear from these results after a rename or deletion.
    const target = trigger.current
    if (target && !target.disabled) target.focus()
    else field.current?.focus()
  }, [ruleOrigin])
  return (
    <div className="ai-stack ai-section">
      <div className="ai-row">
        <h3>{t('Classification rules', 'Quy tắc phân loại')}</h3>
        {rules.length > pageSize && (
          <small className="ai-end">
            {searching
              ? t(total + (total === 1 ? ' match' : ' matches'), total + ' kết quả')
              : t(total + ' rules', total + ' quy tắc')}
          </small>
        )}
      </div>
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
            ref={field}
            type="search"
            placeholder={t(
              'Find a site, group, profile or channel',
              'Tìm trang, nhóm, trang cá nhân hoặc kênh',
            )}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setMatches(0)
            }}
          />
        </label>
        <button
          ref={ruleOrigin && !ruleOrigin.id ? trigger : undefined}
          className="ai-primary"
          disabled={full}
          aria-describedby={full ? 'ai-rule-limit' : undefined}
          onClick={() => open()}
        >
          <Plus />
          {t('Add rule', 'Thêm quy tắc')}
        </button>
      </div>
      {full && (
        <small id="ai-rule-limit">
          {t('Remove a rule before adding another.', 'Hãy xóa bớt quy tắc trước khi thêm mới.')}
        </small>
      )}
      <div
        className="ai-list ai-rules"
        ref={list}
        role="group"
        aria-label={
          t('Rule results', 'Kết quả tìm quy tắc') +
          (total > pageSize ? ' ' + (start + 1) + '–' + Math.min(start + pageSize, total) : '')
        }
        tabIndex={-1}
      >
        {options.slice(start, start + pageSize).map((rule) => (
          <button
            key={rule.id}
            ref={ruleOrigin?.id === rule.id ? trigger : undefined}
            onClick={() => open(rule)}
          >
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
        {!total && <p role="status">{t('No matching rules.', 'Không có quy tắc phù hợp.')}</p>}
      </div>
      {total > pageSize && (
        <PageControls language={language} start={start} total={total} size={pageSize} turn={turn} />
      )}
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
