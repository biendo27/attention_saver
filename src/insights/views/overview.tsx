import { Select } from '../../ui/select'
import { useState } from 'react'
import { ArrowUpRight, ChevronRight, Compass, Timer } from 'lucide-react'
import { rank } from '../metrics'
import { previous, localClock, minute } from '../dates'
import { groups } from '../types'
import { incompleteDays, useReport } from './report'

export function Empty({ details = false }: { details?: boolean }) {
  const { t, settings, go } = useReport()
  return (
    <div className="ai-empty">
      <Compass aria-hidden />
      <h3>
        {details
          ? t('No detailed visits in this range', 'Không có chi tiết từng lượt trong khoảng này')
          : t('No measured time yet', 'Chưa ghi nhận hoạt động')}
      </h3>
      <p>
        {details
          ? t(
              'Choose more recent dates to inspect individual visits.',
              'Chọn những ngày gần hơn để xem từng lượt.',
            )
          : t(
              'Visit a supported site in the focused window, then return here. Insights never imports earlier browsing.',
              'Mở trang được hỗ trợ trong cửa sổ đang dùng rồi quay lại đây. Thống kê không nhập lịch sử duyệt web cũ.',
            )}
      </p>
      <button className="ai-soft" onClick={() => go('settings')}>
        {settings.enabled ? t('Check site access', 'Kiểm tra quyền đo') : t('Manage tracking', 'Cài đặt đo')}
      </button>
    </div>
  )
}
export function Comparison() {
  const { comparison, change, time, range, t, stats, status, today, dates } = useReport()
  const prior = previous(range)
  return (
    <p className="ai-comparison">
      {comparison === undefined ? (
        range.to < today && incompleteDays(status).some((day) => day >= prior.from && day <= range.to) ? (
          t(
            'At least one day in these periods has incomplete data. No comparison is shown.',
            'Có ngày thiếu dữ liệu trong hai giai đoạn nên không thể so sánh.',
          )
        ) : (
          t(
            'Compare completed days with the same tracking scope and data on each day.',
            'So sánh các ngày đã kết thúc, có cùng phạm vi đo và có dữ liệu từng ngày.',
          )
        )
      ) : (
        <>
          <strong data-change={comparison === 0 ? undefined : comparison > 0 ? 'up' : 'down'}>
            {change(comparison)}
          </strong>{' '}
          {t('vs.', 'so với')} {dates(prior)} · {time(stats.byGroup.wasted - comparison)}
        </>
      )}
    </p>
  )
}
function Trend() {
  const { t, data, time, inspect, summaries } = useReport()
  const days = summaries.days
  const [more, setMore] = useState(false)
  if (days.length < 2) return null
  const byDay = new Map<string, typeof data.segments>()
  for (const row of data.segments) {
    if (!byDay.has(row.day)) byDay.set(row.day, [])
    byDay.get(row.day)!.push(row)
  }
  const max = days.reduce((m, d) => Math.max(m, d.ms), 1)
  return (
    <section className="ai-section ai-stack">
      <h3>{t('Daily trend', 'Xu hướng theo ngày')}</h3>
      <p>
        {t(
          'Wasted / tracked. Days without observations are omitted.',
          'Lãng phí / đã đo. Bỏ qua ngày không ghi nhận.',
        )}
      </p>
      <div className="ai-list ai-trend">
        {days.slice(more ? 0 : -7).map(({ day, ms, waste }) => {
          const rows = byDay.get(day) ?? []
          return (
            <button disabled={!rows.length} key={day} onClick={() => inspect(day, rows)}>
              <span>{day}</span>
              <span className="ai-track" aria-hidden>
                <i style={{ width: (ms / max) * 100 + '%' }}>
                  <i data-group="wasted" style={{ width: (waste / ms) * 100 + '%' }} />
                </i>
              </span>
              <span>
                {time(waste)} / {time(ms)}
              </span>
            </button>
          )
        })}
      </div>
      {days.length > 7 && (
        <button onClick={() => setMore(!more)}>
          {more ? t('Latest 7', '7 ngày gần nhất') : t('Show all days', 'Xem mọi ngày')}
        </button>
      )}
    </section>
  )
}
function Ranking() {
  const { data, t, area, time, inspect, page, summaries, dates, today } = useReport()
  const [key, choose] = useState('site')
  const [limit, setLimit] = useState(6)
  const ranks =
    key === 'site'
      ? summaries.sites
      : rank(
          data.segments.filter((s) => key !== 'page' || s.page.page),
          (s) =>
            key === 'area'
              ? s.page.site + ' · ' + area(s.page.area)
              : key === 'visit'
                ? s.visit
                : s.page.site + s.page.page,
        )
  return (
    <section className="ai-section ai-stack">
      <div className="ai-row">
        <h3>{t('Where time went', 'Thời gian theo nguồn')}</h3>
        <label className="ai-end">
          <span className="visually-hidden">{t('Rank by', 'Xếp hạng theo')}</span>
          <Select
            value={key}
            onChange={(e) => {
              choose(e.target.value)
              setLimit(6)
            }}
          >
            <option value="site">{t('Site', 'Tên miền')}</option>
            <option value="area">{t('Section', 'Khu vực')}</option>
            <option value="page">{t('Saved page', 'Trang đã lưu')}</option>
            <option value="visit">{t('Visit', 'Lượt truy cập')}</option>
          </Select>
        </label>
      </div>
      <div className="ai-list ai-rank">
        <div>
          <span>{t('Source', 'Nguồn')}</span>
          <span>{t('Visits', 'Lượt')}</span>
          <span>{t('Wasted', 'Lãng phí')}</span>
          <span>{t('Tracked', 'Đã đo')}</span>
        </div>
        {ranks.slice(0, limit).map((r) => {
          const s = r.rows[0]
          const detailed = key === 'visit' || key === 'page'
          const multipleSources = key === 'page' && r.rows.some((row) => row.page.scope !== s.page.scope)
          const name = detailed ? page(s.page, multipleSources) : r.name
          const when = detailed
            ? (s.day === today ? t('Today', 'Hôm nay') : dates({ from: s.day, to: s.day })) +
              ' · ' +
              localClock(s.start, s.offset)
            : ''
          const detail = key === 'page' ? t('First visit', 'Lượt đầu') + ' · ' + when : when
          return (
            <button
              disabled={r.visits === null}
              key={r.name}
              onClick={() => inspect(detail ? name + ' · ' + detail : name, r.rows)}
            >
              <span>
                {name}
                {detail && <small>{detail}</small>}
              </span>
              <span>{r.visits ?? '—'}</span>
              <span>{time(r.byGroup.wasted)}</span>
              <span>{time(r.tracked)}</span>
            </button>
          )
        })}
      </div>
      {!ranks.length && (
        <p>
          {data.segments.length
            ? t('No saved pages in this range.', 'Chưa có trang đã lưu trong khoảng này.')
            : t(
                'Only site and group totals remain for these dates.',
                'Những ngày này chỉ còn tổng theo trang và nhóm.',
              )}
        </p>
      )}
      {ranks.length > limit && (
        <button onClick={() => setLimit(limit + 20)}>{t('Show more', 'Xem thêm')}</button>
      )}
    </section>
  )
}

function TodayBudget() {
  const { stats, settings, t, time, balance, go } = useReport()
  const limit = settings.budgets.find((b) => b.kind === 'all')!.minutes * minute
  const used = stats.byGroup.wasted
  const ratio = Math.min(used / limit, 1)
  const state = used >= limit ? 'spent' : ratio * 100 >= settings.warning ? 'warning' : 'normal'
  return (
    <button className="ai-balance" data-budget={state} onClick={() => go('budgets')}>
      <span className="ai-dial" aria-hidden>
        <svg viewBox="0 0 48 48" fill="none" strokeWidth="4">
          <circle cx="24" cy="24" r="21" stroke="var(--ui-line)" />
          <circle
            cx="24"
            cy="24"
            r="21"
            stroke="currentColor"
            pathLength="1"
            strokeDasharray={ratio + ' 1'}
            transform="rotate(-90 24 24)"
          />
        </svg>
        <Timer />
      </span>
      <span>
        <small>
          {t('Daily budget', 'Hạn mức ngày')} · {time(limit)}
        </small>
        <strong>{balance(used, limit)}</strong>
      </span>
      <ChevronRight aria-hidden />
    </button>
  )
}
export function Overview() {
  const { stats: s, summaries, t, time, percent, group, data, inspect, go, range, today } = useReport()
  const rows = data.segments
  const waste = summaries.waste
  if (!s.tracked) return <Empty />
  return (
    <div className="ai-stack">
      <section className="ai-lead">
        <div>
          <h3>
            {group('wasted')} <span>· {percent(s.byGroup.wasted, s.tracked)}</span>
          </h3>
          <button
            className="ai-number"
            disabled={!waste.length || !!data.totals.length}
            onClick={() => inspect(group('wasted'), waste)}
          >
            {time(s.byGroup.wasted)}
            {!!waste.length && !data.totals.length && <ArrowUpRight aria-hidden />}
          </button>
          <p>
            {t('of ', 'trong ')}
            {time(s.tracked)} {t('tracked in Chrome', 'đã đo trong Chrome')}
          </p>
        </div>
        {range.from === today && range.to === today ? <TodayBudget /> : <Comparison />}
      </section>
      <div className="ai-band" aria-hidden>
        {groups.map((g) => (
          <i key={g} data-group={g} style={{ width: (100 * s.byGroup[g]) / s.tracked + '%' }} />
        ))}
      </div>
      <div className="ai-groups">
        {groups.map((g) => {
          const selected = rows.filter((s) => s.decision.group === g)
          const archived = data.totals.some((a) => a.group === g)
          return (
            <button
              key={g}
              disabled={!selected.length || archived}
              onClick={() => inspect(group(g), selected)}
            >
              <span>
                <i data-group={g} />
                {group(g)}
              </span>
              <span className="ai-group-time">
                <strong>{time(s.byGroup[g])}</strong>
                {s.byGroup[g] > 0 && <span>{percent(s.byGroup[g], s.tracked)}</span>}
              </span>
            </button>
          )
        })}
      </div>
      {!!rows.length && (
        <>
          <section className="ai-metrics">
            <button onClick={() => inspect(t('Page visits', 'Lượt truy cập'), data.segments)}>
              <strong>{s.visits}</strong>
              {t('Page visits', 'Lượt truy cập')}
            </button>
            <button disabled={!waste.length} onClick={() => inspect(group('wasted'), waste)}>
              <strong>{s.runs}</strong>
              {t('Distractions', 'Lần xao nhãng')}
            </button>
            <button disabled={!waste.length} onClick={() => inspect(group('wasted'), waste)}>
              <strong>{s.runs ? time(s.average) : '—'}</strong>
              {t('Average distraction', 'Trung bình mỗi lần')}
            </button>
            <button
              disabled={!waste.length}
              onClick={() => inspect(t('Longest distraction', 'Lần dài nhất'), s.longestRows)}
            >
              <strong>{s.runs ? time(s.longest) : '—'}</strong>
              {t('Longest distraction', 'Lần dài nhất')}
            </button>
            <button
              disabled={!s.focusMs}
              onClick={() => inspect(t('During Focus', 'Trong phiên tập trung'), s.interruptions)}
            >
              <strong>
                {s.focusCount} · {time(s.focusMs)}
              </strong>
              {t('Focus interruptions', 'Gián đoạn khi tập trung')}
            </button>
          </section>
          <p>
            {t(
              'Consecutive wasted segments count as one distraction. Video playback and time at a guard are parts of the total.',
              'Các đoạn lãng phí nối tiếp tính là một lần xao nhãng. Thời gian xem và chờ mở khóa đã nằm trong tổng.',
            )}
          </p>
          {!!(s.guardMs || s.playedMs) && (
            <div className="ai-row">
              {(['guard', 'playing'] as const).map((key) => {
                const ms = key === 'guard' ? s.guardMs : s.playedMs
                const label =
                  key === 'guard' ? t('Video Guard', 'Chờ mở khóa') : t('Playing video', 'Video đang phát')
                return (
                  <button
                    key={key}
                    disabled={!ms}
                    onClick={() =>
                      inspect(
                        label,
                        rows.filter((s) => s.media === key),
                      )
                    }
                  >
                    {label} · {time(ms)}
                  </button>
                )
              })}
            </div>
          )}
        </>
      )}
      <Ranking />
      <Trend />
      {!!data.totals.length && (
        <button className="ai-soft" onClick={() => go('activity')}>
          {t('See archived totals', 'Xem tổng đã lưu')}
        </button>
      )}
    </div>
  )
}
