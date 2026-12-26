import { useEffect, useRef, useState } from 'react'
import {
  ChartNoAxesCombined,
  History,
  Route,
  NotebookPen,
  Timer,
  Settings as Gear,
  RefreshCw,
} from 'lucide-react'
import type { Language } from '../../core/contracts'
import { dayKey, periodRange, validDay, shift, tomorrow, type Period } from '../dates'
import { labels } from '../labels'
import { insights, type InsightStatus } from '../protocol'
import { initialSettings, validateSettings } from '../rules'
import type { Range } from '../types'
import { Overview } from './overview'
import { Activity } from './activity'
import { Patterns } from './patterns'
import { Review } from './review'
import { Budgets } from './budgets'
import { Privacy } from './privacy'
import { Preferences, Tracking } from './preferences'
import { RuleEditor } from './rules'
import {
  ReportContext,
  pages,
  useHistory,
  unavailableHistory,
  type Report,
  type RuleEdit,
  type Selection,
  type View,
} from './report'
import './views.css'

const icons = {
  overview: ChartNoAxesCombined,
  activity: History,
  patterns: Route,
  review: NotebookPen,
  budgets: Timer,
  settings: Gear,
}
const names: Record<View, [string, string]> = {
  overview: ['Overview', 'Tổng quan'],
  activity: ['Activity', 'Hoạt động'],
  patterns: ['Patterns', 'Thói quen'],
  review: ['Review', 'Nhìn lại'],
  budgets: ['Budgets', 'Hạn mức'],
  settings: ['Settings', 'Cài đặt'],
}
const periods: Record<Period, [string, string]> = {
  today: ['Today', 'Hôm nay'],
  yesterday: ['Yesterday', 'Hôm qua'],
  week: ['This week', 'Tuần này'],
  month: ['This month', 'Tháng này'],
  custom: ['Custom dates', 'Tùy chọn'],
}
export default function Insights({ language, close }: { language: Language; close: () => void }) {
  const [today, setToday] = useState(() => dayKey(Date.now()))
  const [period, setPeriod] = useState<Period>('today')
  const [custom, setCustom] = useState<Range>({ from: today, to: today })
  const [status, setStatus] = useState<InsightStatus>()
  const [view, setView] = useState<View>('overview')
  const [due, setDue] = useState<'daily' | 'weekly' | null>(null)
  const [target, setTarget] = useState<Report['target']>()
  const [selection, select] = useState<Selection>()
  const [editor, setEditor] = useState<RuleEdit>()
  const [settingsTab, setSettingsTab] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [version, update] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [offer, setOffer] = useState(false)
  const generation = useRef<number | undefined>(undefined)
  const broadcasts = useRef<BroadcastChannel | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const settings = status?.settings ?? initialSettings
  const copy = labels(language, settings)
  const { t } = copy
  const range =
    view === 'budgets'
      ? periodRange('today', today)
      : period === 'custom'
        ? custom
        : periodRange(period, today)
  const valid =
    validDay(range.from) &&
    validDay(range.to) &&
    range.from >= '1970-01-01' &&
    range.from <= range.to &&
    range.to <= today
  const content = useHistory(range, version, today, status, refresh, !!status && valid)
  const fail = (e: unknown) => setError(e instanceof Error && e.message ? e.message : 'Unavailable')
  const message = (reason: string) => {
    if (reason === 'Expired')
      return t('This evidence was deleted or expired.', 'Bằng chứng đã bị xóa hoặc hết hạn.')
    if (reason === 'Conflict')
      return t(
        'Another tab changed this item. Refresh before editing.',
        'Mục này đã thay đổi ở tab khác. Tải lại trước khi sửa.',
      )
    if (reason === 'Permission denied')
      return t(
        'Chrome did not grant access. Check site access before trying again.',
        'Chrome chưa cấp quyền. Kiểm tra quyền truy cập trang rồi thử lại.',
      )
    if (reason === 'Duplicate rule or budget')
      return t(
        'That rule, name or budget already exists. Edit the existing entry.',
        'Quy tắc, tên hoặc hạn mức này đã có. Hãy sửa mục hiện tại.',
      )
    if (reason === 'Domain')
      return t('Enter domain names only, without a path.', 'Chỉ nhập tên miền, bỏ đường dẫn.')
    if (reason === 'Invalid') return t('Check the fields and try again.', 'Kiểm tra các trường và thử lại.')
    return t(
      'Could not complete this action. Refresh to check saved data.',
      'Không thể hoàn tất. Tải lại để kiểm tra dữ liệu đã lưu.',
    )
  }
  function reset() {
    setSaved(false)
    setError('')
    setTarget(undefined)
    select(undefined)
    setEditor(undefined)
  }
  function top() {
    const dialog = root.current?.closest('dialog')
    if (dialog) dialog.scrollTop = 0
  }
  function reviewRange(type: 'daily' | 'weekly', end = shift(today, -1)) {
    if (type === 'weekly') {
      setCustom({ from: shift(end, -6), to: end })
      setPeriod('custom')
    } else setPeriod('today')
  }
  function go(next: View) {
    reset()
    setView(next)
    if (next !== 'settings') setSettingsTab(0)
    if (next === 'budgets' || !valid) setPeriod('today')
    if (next === 'review' && due) reviewRange(due)
    top()
  }
  async function load(first = false) {
    const [state, review] = await Promise.all([insights({ op: 'status' }), insights({ op: 'due' })])
    if (generation.current !== undefined && generation.current !== state.generation) {
      select(undefined)
      setTarget(undefined)
      setEditor(undefined)
    }
    generation.current = state.generation
    setStatus(state)
    setDue(review)
    if (!state.settings.enabled || state.system || !state.settings.notifications) setOffer(false)
    setToday(dayKey(Date.now()))
    if (!first) return
    const [, path, id] = location.hash.split('/')
    if (path === 'alert' || path === 'visit') {
      const day = id && (await insights({ op: 'locate', type: path, id }))
      if (day) {
        setCustom({ from: day, to: day })
        setPeriod('custom')
        setTarget({ type: path, id })
      } else setError('Expired')
      setView(path === 'visit' ? 'activity' : 'review')
    } else if (pages.some((p) => p === path)) {
      if (path === 'review' && review) reviewRange(review)
      setView(path as View)
    }
  }
  function reload() {
    reset()
    update((v) => v + 1)
    void load().catch(fail)
  }
  useEffect(() => {
    void load(true).catch(fail)
    const channel = new BroadcastChannel('insights-changed')
    broadcasts.current = channel
    channel.onmessage = reload
    function visible() {
      if (document.hidden) return
      setToday(dayKey(Date.now()))
      // Reload foreground time without tearing down forms in this tab.
      void load()
        .then(() => setRefresh((n) => n + 1))
        .catch(fail)
    }
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        setToday(dayKey(Date.now()))
        void insights({ op: 'due' })
          .then(setDue)
          .catch(() => {})
      }
    }, 30000)
    document.addEventListener('visibilitychange', visible)
    return () => {
      channel.close()
      clearInterval(interval)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
  useEffect(() => {
    const now = Date.now()
    const refresh = window.setTimeout(
      () => {
        reset()
        setToday(dayKey(Date.now()))
        void load().catch(fail)
      },
      tomorrow(now) - now + 1,
    )
    return () => clearTimeout(refresh)
  }, [today])
  useEffect(() => {
    if (
      view === 'review' &&
      !target &&
      due &&
      content?.value &&
      range.to === (due === 'weekly' ? shift(today, -1) : today) &&
      range.from === (due === 'weekly' ? shift(today, -7) : today)
    ) {
      void insights({ op: 'review-open' })
        .then(() => setDue(null))
        .catch(fail)
    }
  }, [view, due, content, range.from, range.to, today, target])
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setSaved(false)
    setError('')
    try {
      await fn()
    } catch (e) {
      fail(e)
      top()
      await load().catch(() => {})
    } finally {
      setBusy(false)
    }
  }
  function changed() {
    update((v) => v + 1)
    select(undefined)
    setEditor(undefined)
    setTarget(undefined)
    void load().catch(fail)
    broadcasts.current?.postMessage(true)
    setSaved(true)
  }
  const save: Report['save'] = async (next, options) => {
    try {
      next = validateSettings(next)
    } catch (e) {
      if (e instanceof Error && ['Duplicate rule or budget', 'Domain'].includes(e.message)) throw e
      throw Error('Invalid')
    }
    const result = await insights({
      op: 'save',
      change: { settings: next, ...options, generation: content?.value?.generation },
    })
    setStatus(result)
    if (next.enabled && !settings.enabled) {
      setOffer(next.notifications && !result.system)
      go('overview')
    }
    if (!next.enabled) setOffer(false)
    changed()
  }
  const info = error
    ? message(error)
    : content && !content.value && t('Could not load activity.', 'Không thể tải hoạt động.')
  const onboarding = status && !settings.enabled && settings.scopeVersion === 0 && view === 'overview'
  const recovery = !!(status && (view === 'settings' || onboarding) && content && !content.value)
  const history = recovery && status ? unavailableHistory(status.generation) : content?.value
  const report: Report | undefined =
    history && status
      ? {
          ...copy,
          ...history,
          status,
          settings,
          busy,
          range,
          today,
          go,
          run,
          save,
          reload,
          changed,
          target,
          inspect: (title, rows, combined) => {
            go('activity')
            if (combined) {
              setPeriod('custom')
              setCustom(combined)
            }
            select({ title, rows: rows.map(({ id, start, end }) => ({ id, start, end })) })
          },
          edit: (options) => {
            setEditor(options)
            top()
          },
        }
      : undefined
  const choose = (period: Period) => {
    reset()
    if (period === 'custom') setCustom(range)
    setPeriod(period)
  }
  return (
    <div className="ai" ref={root}>
      {info && (
        <div className="ai-row ai-error" role="alert">
          {info}
          <button onClick={reload}>
            <RefreshCw />
            {t('Refresh', 'Tải lại')}
          </button>
        </div>
      )}
      {status && !onboarding && (
        <nav aria-label={t('Insights sections', 'Mục thống kê')}>
          {pages.map((key) => {
            const Icon = icons[key]
            return (
              <button key={key} aria-current={key === view ? 'page' : undefined} onClick={() => go(key)}>
                <Icon aria-hidden />
                {t(...names[key])}
                {key === 'review' && due && (
                  <span className="ai-dot" title={t('Review due', 'Đến giờ nhìn lại')} />
                )}
              </button>
            )
          })}
        </nav>
      )}
      <div className="ai-main" aria-busy={busy}>
        {status?.storageError && (
          <div role="alert">
            {t(
              'Recording stopped. Storage is unavailable. Free space, then retry.',
              'Đã dừng ghi vì lỗi lưu trữ. Giải phóng dung lượng rồi thử lại.',
            )}
            <button onClick={() => run(() => save(settings))}>{t('Retry', 'Thử lại')}</button>
          </div>
        )}
        {status && !onboarding && !editor && view !== 'budgets' && (
          <div className="ai-row ai-range">
            <label>
              <span className="visually-hidden">{t('Period', 'Khoảng thời gian')}</span>
              <select value={period} onChange={(e) => choose(e.target.value as Period)}>
                {Object.entries(periods).map(([key, pair]) => (
                  <option value={key} key={key}>
                    {t(...pair)}
                  </option>
                ))}
              </select>
            </label>
            {period === 'custom' ? (
              <>
                <input
                  aria-label={t('From', 'Từ')}
                  type="date"
                  min="1970-01-01"
                  max={today}
                  value={custom.from}
                  onChange={(e) => {
                    reset()
                    setCustom({ ...custom, from: e.target.value })
                  }}
                />
                <span>–</span>
                <input
                  aria-label={t('Through', 'Đến')}
                  type="date"
                  min="1970-01-01"
                  max={today}
                  value={custom.to}
                  onChange={(e) => {
                    reset()
                    setCustom({ ...custom, to: e.target.value })
                  }}
                />
              </>
            ) : (
              <span>
                {range.from}
                {range.to !== range.from && ' – ' + range.to}
              </span>
            )}
            <button
              className="ai-end"
              title={t('Refresh', 'Tải lại')}
              aria-label={t('Refresh', 'Tải lại')}
              onClick={reload}
            >
              <RefreshCw />
            </button>
          </div>
        )}
        {saved && !info && (
          <span className="ai-saved" role="status">
            {t('Saved on this device', 'Đã lưu trên máy')}
          </span>
        )}
        {!valid ? (
          <p role="alert">
            {t(
              'Choose a valid date range ending no later than today.',
              'Chọn khoảng ngày hợp lệ kết thúc chậm nhất hôm nay.',
            )}
          </p>
        ) : !report ? (
          !info && <p role="status">{t('Loading…', 'Đang tải…')}</p>
        ) : (
          <ReportContext.Provider value={report}>
            {offer && (
              <section className="ai-banner">
                <h3>{t('Also show system alerts?', 'Nhận thêm thông báo hệ thống?')}</h3>
                <p>
                  {t(
                    'No site names, URLs or goal text. Strong language may appear on a lock screen.',
                    'Không hiện tên trang, URL hay mục tiêu. Lời nhắc có thể chứa từ tục trên màn hình khóa.',
                  )}
                </p>
                <div className="ai-row">
                  <button
                    className="ai-primary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const granted = await chrome.permissions.request({ permissions: ['notifications'] })
                        setOffer(false)
                        if (!granted) await save({ ...settings, notifications: false })
                        else await load()
                      })
                    }
                  >
                    {t('Allow system alerts', 'Cho phép thông báo hệ thống')}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await save({ ...settings, notifications: false })
                        setOffer(false)
                      })
                    }
                  >
                    {t('On page only', 'Chỉ trên trang')}
                  </button>
                </div>
              </section>
            )}
            {!onboarding && !settings.enabled && view !== 'settings' && (
              <p className="ai-banner">
                {t('Tracking is off. Saved data stays local.', 'Đo đang tắt. Dữ liệu vẫn ở trên máy.')}{' '}
                <button onClick={() => go('settings')}>{t('Manage tracking', 'Cài đặt đo')}</button>
              </p>
            )}
            {status?.gaps.some((day) => day >= range.from && day <= range.to) && (
              <p>
                {t(
                  'Some time could not be verified and was left out.',
                  'Đã bỏ qua khoảng thời gian không thể xác minh.',
                )}
              </p>
            )}
            {report.data.totals.length > 0 && (
              <p className="ai-banner">
                {t(
                  'Older days include only totals by site and group. Visits, charts by hour and behavior use available details only.',
                  'Ngày cũ chỉ còn tổng theo trang và nhóm. Lượt truy cập, biểu đồ giờ và hành vi chỉ dùng phần còn chi tiết.',
                )}
              </p>
            )}
            {view === 'review' && !editor && (
              <div className="ai-row ai-subnav">
                <button
                  onClick={() => {
                    reset()
                    reviewRange('daily')
                  }}
                >
                  {t('Daily Review', 'Nhìn lại ngày')}
                </button>
                <button
                  onClick={() => {
                    reset()
                    reviewRange('weekly')
                  }}
                >
                  {t('Last 7 full days', '7 ngày trọn vẹn gần nhất')}
                </button>
                <button
                  onClick={() => {
                    reset()
                    reviewRange('weekly', shift(periodRange('week', today).from, -1))
                  }}
                >
                  {t('Previous week', 'Tuần trước')}
                </button>
              </div>
            )}
            {recovery ? (
              <>
                <Tracking />
                <Privacy eraseOnly />
              </>
            ) : onboarding ? (
              <Tracking close={close} />
            ) : editor ? (
              <RuleEditor options={editor} cancel={() => setEditor(undefined)} />
            ) : view === 'overview' ? (
              <Overview />
            ) : view === 'activity' ? (
              <Activity selection={selection} clear={() => go('activity')} />
            ) : view === 'patterns' ? (
              <Patterns />
            ) : view === 'review' ? (
              <Review />
            ) : view === 'budgets' ? (
              <Budgets />
            ) : (
              <Preferences tab={settingsTab} set={setSettingsTab} />
            )}
          </ReportContext.Provider>
        )}
      </div>
    </div>
  )
}
