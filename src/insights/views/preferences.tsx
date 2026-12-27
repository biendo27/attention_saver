import { Select } from '../../ui/select'
import { useState } from 'react'
import { ShieldCheck, Clock3, Globe2, ChevronRight, LockKeyhole } from 'lucide-react'
import { insights } from '../protocol'
import { grants } from '../access'
import { normalizedSites } from '../rules'
import { useReport } from './report'
import { Categories } from './rules'
import { Rules } from './rule-list'
import { Privacy } from './privacy'
import { ReminderPreview } from './reminder-preview'

const split = (text: string) => {
  try {
    return normalizedSites(text.split(/[\s,;]+/).filter(Boolean))
  } catch {
    throw Error('Domain')
  }
}
export function Tracking({ close }: { close?: () => void }) {
  const { settings, t, status, run, busy, save, group, reload } = useReport()
  const [mode, setMode] = useState(settings.mode)
  const [include, setInclude] = useState(settings.include.join(', '))
  const [exclude, setExclude] = useState(settings.exclude.join(', '))
  const [idle, setIdle] = useState(settings.idleSeconds)
  const daily = settings.budgets.find((b) => b.kind === 'all')!
  const [minutes, setMinutes] = useState(daily.minutes)
  const active = settings.enabled
  const onboarding = !!close
  async function enable() {
    const next = {
      ...settings,
      mode,
      enabled: true,
      include: mode === 'selected' ? split(include) : [],
      exclude: split(exclude),
      idleSeconds: idle,
      budgets: settings.budgets.map((b) => (b === daily ? { ...b, minutes } : b)),
    }
    if (mode === 'selected' && !next.include.length) throw Error('Domain')
    if (!(await chrome.permissions.request(grants(next)))) throw Error('Permission denied')
    try {
      await save(next)
    } catch (error) {
      await insights({ op: 'cleanup' }).catch(() => {})
      throw error
    }
  }
  return (
    <div className={onboarding ? 'ai-welcome' : 'ai-section'}>
      <div className="ai-scope">
        {onboarding ? (
          <>
            <span className="ai-kicker">
              <ShieldCheck aria-hidden />
              {t('Off by default · On this device', 'Mặc định tắt · Chỉ trên máy này')}
            </span>
            <h3>{t('Where did your time go?', 'Thời gian của bạn đi đâu?')}</h3>
          </>
        ) : (
          <h3>{t('Tracking & access', 'Đo thời gian và quyền')}</h3>
        )}
        <p>
          {t(
            'See your active time in Chrome and trace it back to each visit. Only the focused window and visible tab count.',
            'Xem thời gian dùng Chrome và truy lại từng lượt. Chỉ tính tab hiển thị trong cửa sổ đang dùng.',
          )}
        </p>
        <ul>
          <li>
            <Globe2 aria-hidden />
            <div>
              <strong>{t('What stays on your device', 'Dữ liệu trên máy bạn')}</strong>
              {t(
                'Site access identifies pages. Insights saves domains, sections and selected safe paths or IDs. It never imports Chrome history.',
                'Quyền trang web giúp nhận diện trang. Thống kê lưu tên miền, khu vực và một số đường dẫn hoặc mã an toàn. Không nhập lịch sử Chrome.',
              )}
            </div>
          </li>
          <li>
            <Clock3 aria-hidden />
            <div>
              <strong>{t('When the clock stops', 'Khi nào ngừng đo')}</strong>
              {t(
                'Idle detection pauses the clock when you step away. Visible video playback can still count. Private windows are excluded.',
                'Quyền phát hiện không hoạt động giúp dừng đo khi bạn rời máy. Video đang phát và hiển thị vẫn có thể được tính. Bỏ qua cửa sổ ẩn danh.',
              )}
            </div>
          </li>
          <li>
            <LockKeyhole aria-hidden />
            <div>
              <strong>{t('How long data stays', 'Thời gian lưu trữ')}</strong>
              {t(
                'Details stay for 90 days. Daily totals by site and group remain until deleted. Site names still reveal browsing activity.',
                'Giữ chi tiết 90 ngày. Tổng ngày theo tên miền và nhóm được giữ đến khi xóa. Tên miền vẫn tiết lộ hoạt động duyệt web.',
              )}
            </div>
          </li>
        </ul>
        <p>
          {t(
            'Mark a verified Facebook group, page or profile Valuable to allow videos there. Feed filters stay unchanged.',
            'Đánh dấu Hữu ích để mở video riêng trong nhóm, trang hoặc hồ sơ Facebook đã xác minh. Bộ lọc bảng tin vẫn giữ nguyên.',
          )}
        </p>
        {status.remaining && (
          <div className="ai-stack">
            <p>
              {t(
                'Chrome still has unused access. Release it here to keep only the permissions your active features need.',
                'Chrome còn giữ quyền chưa dùng. Thu hồi ở đây để chỉ giữ các quyền cần cho tính năng đang bật.',
              )}
            </p>
            <button
              className="ai-soft"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await insights({ op: 'cleanup' })
                  reload()
                })
              }
            >
              {t('Release unused access', 'Thu hồi quyền đo còn lại')}
            </button>
          </div>
        )}
        {!onboarding && (
          <div className="ai-row">
            <strong>{active ? t('Tracking on', 'Đang đo') : t('Tracking off', 'Đã tắt đo')}</strong>
            <span>
              {status.access
                ? t('Site and idle access granted', 'Đã có quyền trang và phát hiện không hoạt động')
                : t('Required access missing', 'Thiếu quyền đo')}
            </span>
            {active && (
              <button
                className="ai-danger"
                disabled={busy}
                onClick={() => run(() => save({ ...settings, enabled: false }))}
              >
                {t('Turn off tracking', 'Tắt đo')}
              </button>
            )}
          </div>
        )}
      </div>
      <form
        className="ai-stack"
        onSubmit={(e) => {
          e.preventDefault()
          void run(enable)
        }}
      >
        <fieldset className="ai-sites">
          <legend>{t('Sites to measure', 'Trang cần đo')}</legend>
          {(['all', 'selected'] as const).map((key) => (
            <label key={key}>
              <input
                type="radio"
                name="scope"
                value={key}
                checked={mode === key}
                onChange={() => setMode(key)}
              />
              {key === 'all'
                ? t('All supported sites', 'Tất cả trang được hỗ trợ')
                : t('Only sites I choose', 'Chỉ các trang tôi chọn')}
            </label>
          ))}
        </fieldset>
        {mode === 'selected' && (
          <label>
            {t('Included domains', 'Tên miền cần đo')}
            <textarea
              required
              value={include}
              onChange={(e) => setInclude(e.target.value)}
              placeholder="facebook.com, youtube.com"
            />
          </label>
        )}
        <label>
          {t('Excluded domains (optional)', 'Tên miền loại trừ (tùy chọn)')}
          <textarea
            rows={2}
            value={exclude}
            onChange={(e) => setExclude(e.target.value)}
            placeholder="example.org, mail.example.com"
          />
          <small>
            {t(
              'Separate domains with commas. Includes subdomains. Exclusions always win.',
              'Phân cách bằng dấu phẩy. Gồm cả tên miền con. Luôn ưu tiên loại trừ.',
            )}
          </small>
        </label>
        <div className="ai-cols">
          <label>
            {group('wasted')} · {t('minutes per day', 'phút mỗi ngày')}
            <input
              type="number"
              required
              min={1}
              max={1440}
              value={minutes || ''}
              onChange={(e) => setMinutes(+e.target.value)}
            />
          </label>
          <label>
            {t('Idle after (seconds)', 'Dừng sau (giây)')}
            <input
              type="number"
              required
              min={15}
              max={3600}
              value={idle || ''}
              onChange={(e) => setIdle(+e.target.value)}
            />
          </label>
        </div>
        {onboarding && (
          <small>
            {t(
              'Facebook and YouTube default to Wasted. Alerts start at 80% and 100%. Level 5 includes profanity and insults by default. Preview or adjust the tone in Reminders. System alerts need separate permission.',
              'Facebook và YouTube mặc định là Lãng phí. Cảnh báo ban đầu ở 80% và 100%. Mức 5 mặc định có lời chửi tục và công kích cá nhân. Xem trước hoặc đổi giọng trong Lời nhắc. Thông báo hệ thống cần quyền riêng.',
            )}
          </small>
        )}
        <div className="ai-row">
          <button className="ai-primary" disabled={busy}>
            {active ? t('Save access settings', 'Lưu quyền đo') : t('Enable tracking', 'Bật đo thời gian')}
            <ChevronRight aria-hidden />
          </button>
          {close && (
            <button type="button" onClick={close} disabled={busy}>
              {t('Not now', 'Để sau')}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
function Reminders() {
  const { settings, t, language, busy, run, save } = useReport()
  const [values, set] = useState(settings)
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2023, 0, i + 1).toLocaleDateString(language, { weekday: 'long' }),
  )
  return (
    <form
      className="ai-stack ai-section"
      onSubmit={(e) => {
        e.preventDefault()
        void run(() => save(values))
      }}
    >
      <h3>{t('Reviews & reminders', 'Lịch nhìn lại và lời nhắc')}</h3>
      <p>
        {t(
          'A dot on the extension icon marks a review. Open Review to clear it. A weekly review replaces the daily one when both are due.',
          'Dấu chấm trên biểu tượng báo đến giờ. Mở Nhìn lại để xóa dấu. Nếu trùng lịch, bản tuần thay cho bản ngày.',
        )}
      </p>
      <div className="ai-cols ai-schedule">
        <label className="ai-check">
          <input
            type="checkbox"
            checked={values.dailyReview}
            onChange={(e) => set({ ...values, dailyReview: e.target.checked })}
          />
          {t('Daily review', 'Nhìn lại mỗi ngày')}
        </label>
        <label>
          {t('Weekly review', 'Nhìn lại mỗi tuần')}
          <Select value={values.weeklyDay} onChange={(e) => set({ ...values, weeklyDay: +e.target.value })}>
            <option value={-1}>{t('Off', 'Tắt')}</option>
            {weekdays.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <label>
          {t('Review time (local)', 'Giờ nhìn lại (giờ máy)')}
          <Select value={values.reviewHour} onChange={(e) => set({ ...values, reviewHour: +e.target.value })}>
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {String(i).padStart(2, '0') + ':00'}
              </option>
            ))}
          </Select>
        </label>
        <label>
          {t('Ask why after wasted minutes (0 turns off)', 'Hỏi lý do sau số phút lãng phí (0 để tắt)')}
          <input
            type="number"
            required
            value={values.askAfter}
            min={0}
            max={240}
            onChange={(e) => set({ ...values, askAfter: +e.target.value })}
          />
        </label>
      </div>
      <div className="ai-tone">
        <div className="ai-stack">
          <label>
            {t('Alert and review intensity', 'Độ gắt khi nhắc và nhìn lại')}
            <Select value={values.intensity} onChange={(e) => set({ ...values, intensity: +e.target.value })}>
              {[
                t('Facts only', 'Chỉ số liệu'),
                t('Gentle', 'Nhẹ nhàng'),
                t('Encouraging', 'Thúc giục'),
                t('Direct', 'Thẳng thắn'),
                t('Firm', 'Dứt khoát'),
                t('Maximum', 'Tối đa'),
              ].map((label, n) => (
                <option key={n} value={n}>
                  {n} · {label}
                </option>
              ))}
            </Select>
          </label>
          <label className="ai-check">
            <input
              type="checkbox"
              checked={values.profanity}
              disabled={values.intensity !== 5}
              onChange={(e) => set({ ...values, profanity: e.target.checked })}
            />
            {t('Allow profanity at maximum intensity', 'Cho phép chửi tục ở mức cao nhất')}
          </label>
          <small>
            {t(
              'System messages can appear on your lock screen. They omit sites, tasks and time totals.',
              'Thông báo hệ thống có thể hiện trên màn hình khóa. Tên trang, mục tiêu và thời lượng đều được ẩn.',
            )}
          </small>
        </div>
        <ReminderPreview values={values} />
      </div>
      <div>
        <button className="ai-primary" disabled={busy}>
          {t('Save reminders', 'Lưu lời nhắc')}
        </button>
      </div>
    </form>
  )
}
export function Preferences({ tab, set }: { tab: number; set: (i: number) => void }) {
  const { t, settings } = useReport()
  const items = [
    t('Access', 'Quyền đo'),
    t('Rules', 'Quy tắc'),
    t('Categories', 'Danh mục'),
    t('Reminders', 'Lời nhắc'),
    t('Export & delete', 'Xuất và xóa'),
  ]
  return (
    <>
      <div className="ai-row ai-subnav">
        {items.map((name, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => set(i)}>
            {name}
          </button>
        ))}
      </div>
      <div key={settings.revision}>
        {[<Tracking />, <Rules />, <Categories />, <Reminders />, <Privacy />][tab]}
      </div>
    </>
  )
}
