import { useState } from 'react'
import { Plus, ChevronRight } from 'lucide-react'
import { counts, spent } from '../budgets'
import { minute } from '../dates'
import { domain, siteKey } from '../context'
import { insights } from '../protocol'
import { budgetKey } from '../rules'
import type { Budget } from '../types'
import { useReport } from './report'

function BudgetForm({ initial, close }: { initial?: Budget; close: () => void }) {
  const { settings, save, t, group, run, busy } = useReport()
  const [draft, setDraft] = useState<Budget>(
    () => initial ?? { kind: 'site', id: crypto.randomUUID(), minutes: 30, value: '' },
  )
  const [removing, setRemoving] = useState(false)
  const budget = draft.kind === 'site' ? { ...draft, value: siteKey(domain(draft.value)) } : draft
  const duplicate = settings.budgets.some((b) => b.id !== budget.id && budgetKey(b) === budgetKey(budget))
  const invalid = duplicate || (budget.kind === 'site' && !budget.value)
  const children = settings.categories.filter((c) => c.group === 'wasted')
  async function submit() {
    const rest = settings.budgets.filter((b) => b.id !== budget.id)
    const budgets = removing
      ? rest
      : initial
        ? settings.budgets.map((b) => (b.id === budget.id ? budget : b))
        : [...rest, budget]
    await save({ ...settings, budgets })
    close()
  }
  return (
    <form
      className="ai-stack ai-banner"
      onSubmit={(e) => {
        e.preventDefault()
        void run(submit)
      }}
    >
      <h3>
        {initial ? t('Edit daily budget', 'Sửa hạn mức ngày') : t('New daily budget', 'Hạn mức ngày mới')}
      </h3>
      <div className="ai-cols">
        {draft.kind !== 'all' && (
          <>
            <label>
              {t('Budget for', 'Hạn mức theo')}
              <select
                value={draft.kind}
                disabled={!!initial}
                onChange={(e) => {
                  const kind = e.target.value === 'site' ? 'site' : 'category'
                  setDraft({ ...draft, kind, value: kind === 'site' ? '' : 'wasted' })
                }}
              >
                <option value="site">{t('Site', 'Tên miền')}</option>
                <option value="category">{t('Wasted category', 'Danh mục lãng phí')}</option>
              </select>
            </label>
            {draft.kind === 'site' ? (
              <label>
                {t('Domain', 'Tên miền')}
                <input
                  disabled={!!initial}
                  required
                  placeholder="example.org"
                  value={draft.value}
                  onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                />
              </label>
            ) : (
              <label>
                {t('Category', 'Danh mục')}
                <select
                  disabled={!!initial}
                  value={draft.value}
                  onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                >
                  <option value="wasted">{group('wasted')}</option>
                  {children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <label>
          {t('Minutes per day', 'Phút mỗi ngày')}
          <input
            type="number"
            min={1}
            max={1440}
            required
            value={draft.minutes || ''}
            onChange={(e) => setDraft({ ...draft, minutes: +e.target.value })}
          />
        </label>
      </div>
      {duplicate && (
        <p role="alert">{t('A budget already exists for this choice.', 'Lựa chọn này đã có hạn mức.')}</p>
      )}
      {!!initial && draft.kind !== 'all' && (
        <label className="ai-check">
          <input type="checkbox" checked={removing} onChange={(e) => setRemoving(e.target.checked)} />
          {t('Remove budget', 'Xóa hạn mức')}
        </label>
      )}
      <div className="ai-row">
        <button className={removing ? 'ai-danger' : 'ai-primary'} disabled={busy || invalid}>
          {removing ? t('Confirm removal', 'Xác nhận xóa') : t('Save budget', 'Lưu hạn mức')}
        </button>
        <button type="button" onClick={close}>
          {t('Cancel', 'Hủy')}
        </button>
      </div>
    </form>
  )
}
function Channels() {
  const { settings, t, status, run, busy, save } = useReport()
  const [warning, setWarning] = useState(settings.warning)
  const [onPage, setOnPage] = useState(settings.onPage)
  const [system, setSystem] = useState(settings.notifications && status.system)
  async function submit() {
    const notifications =
      system && (status.system || (await chrome.permissions.request({ permissions: ['notifications'] })))
    try {
      await save({ ...settings, warning, notifications, onPage: system && !notifications ? true : onPage })
    } catch (error) {
      if (notifications && !status.system) await insights({ op: 'cleanup' }).catch(() => {})
      throw error
    }
  }
  return (
    <form
      className="ai-section ai-stack"
      onSubmit={(e) => {
        e.preventDefault()
        void run(submit)
      }}
    >
      <h3>{t('Alerts', 'Cảnh báo')}</h3>
      <p>
        {t(
          'Once at the warning and once at 100% per budget and channel. Reaching a limit never blocks a site.',
          'Mỗi hạn mức và kênh nhắc một lần ở mốc sớm và một lần ở 100%. Đạt hạn mức không chặn trang.',
        )}
      </p>
      <div className="ai-cols">
        <label>
          {t('Early warning (%)', 'Nhắc sớm (%)')}
          <input
            type="number"
            min={1}
            max={99}
            required
            value={warning || ''}
            onChange={(e) => setWarning(+e.target.value)}
          />
        </label>
        <label className="ai-check">
          <input type="checkbox" checked={onPage} onChange={(e) => setOnPage(e.target.checked)} />
          {t('On the active page', 'Trên trang đang xem')}
        </label>
        <label className="ai-check">
          <input type="checkbox" checked={system} onChange={(e) => setSystem(e.target.checked)} />
          {t('System notifications', 'Thông báo hệ thống')}
        </label>
      </div>
      <p>
        {status.system
          ? t(
              'Chrome has granted notification access. Your system can silence alerts.',
              'Chrome đã cấp quyền thông báo. Hệ điều hành có thể ẩn cảnh báo.',
            )
          : t(
              'No notification access. System alerts require a separate grant. The lock screen may show a reminder without site or goal details.',
              'Chưa có quyền thông báo. Cần cấp riêng để gửi thông báo hệ thống. Màn hình khóa có thể hiện lời nhắc đã bỏ tên trang và mục tiêu.',
            )}
      </p>
      <div>
        <button className="ai-primary" disabled={busy || !settings.enabled}>
          {t('Save alerts', 'Lưu cảnh báo')}
        </button>
      </div>
    </form>
  )
}
export function Budgets() {
  const { settings, t, time, percent, data, category, inspect, group, dates, range, status } = useReport()
  const [editing, set] = useState<Budget | 'new'>()
  return (
    <div className="ai-stack">
      <div className="ai-row">
        <h3>
          {t('Today’s budgets', 'Hạn mức hôm nay')} · {dates(range)}
        </h3>
        <button className="ai-soft ai-end" onClick={() => set('new')}>
          <Plus />
          {t('Add budget', 'Thêm hạn mức')}
        </button>
      </div>
      <p>
        {t(
          'Only wasted time counts. The same minute can apply to several budgets but counts once in the total. Budgets reset at local midnight.',
          'Chỉ tính thời gian lãng phí. Một phút có thể trừ vào nhiều hạn mức nhưng tổng chỉ tăng một phút. Đặt lại lúc 0 giờ địa phương.',
        )}
      </p>
      {editing === 'new' && <BudgetForm close={() => set(undefined)} />}
      {settings.budgets.map((b) => {
        const name =
          b.kind === 'site'
            ? b.value
            : b.kind === 'category'
              ? category(b.value)
              : t('All wasted time', 'Tổng thời gian lãng phí')
        const ms = spent(b, data.segments)
        const max = b.minutes * minute
        return (
          <section className="ai-section ai-stack" key={b.id}>
            <div className="ai-row">
              <h3>{name}</h3>
              <button className="ai-end" onClick={() => set(b)}>
                {t('Edit', 'Sửa')}
                <ChevronRight />
              </button>
            </div>
            <div className="ai-row">
              <button
                disabled={!ms}
                onClick={() =>
                  inspect(
                    name,
                    data.segments.filter((s) => counts(b, s)),
                  )
                }
              >
                {time(ms)} / {time(max)} · {percent(ms, max)}
              </button>
              <strong className="ai-end">
                {time(Math.abs(max - ms))} {ms > max ? t('over', 'vượt mức') : t('left', 'còn lại')}
              </strong>
            </div>
            <div className="ai-track" aria-hidden>
              <i
                data-group={ms >= max ? 'wasted' : 'valuable'}
                style={{ width: Math.min(100, (ms / max) * 100) + '%' }}
              />
              <b style={{ left: settings.warning + '%' }} />
            </div>
            <small>
              {group('wasted')} · {settings.warning}% {t('at', 'khi đủ')}{' '}
              {time((max * settings.warning) / 100)}
            </small>
            {editing !== 'new' && editing?.id === b.id && (
              <BudgetForm initial={b} close={() => set(undefined)} />
            )}
          </section>
        )
      })}
      <Channels key={settings.revision + '-' + status.system} />
    </div>
  )
}
