import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { budgetFact, feedback, projection, workdays } from '../feedback'
import { dayMs, localClock, minute, previous } from '../dates'
import { counts } from '../budgets'
import { duration, wasted } from '../metrics'
import { patterns, visitEvidence } from '../patterns'
import { insights } from '../protocol'
import type { Delivery, Segment } from '../types'
import { incompleteDays, useReport } from './report'
import { PageControls } from '../../ui/page-controls'
import { Comparison, Empty } from './overview'

function Receipt({ entry: d, segments }: { entry: Delivery; segments: Segment[] }) {
  const { t, language, category, inspect, time } = useReport()
  const page = d.channel === 'page'
  const title =
    (page ? t('On page', 'Trên trang') : t('System', 'Hệ thống')) +
    ' · ' +
    d.day +
    ' · ' +
    localClock(
      d.requested,
      segments.find((s) => s.visit === d.visit)?.offset ?? new Date(d.requested).getTimezoneOffset(),
    )
  return (
    <div className="ai-receipt">
      <strong>{title}</strong>
      <p>
        {d.clicked
          ? t('Interacted', 'Đã tương tác')
          : d.displayed
            ? t('Display confirmed', 'Xác nhận hiển thị')
            : d.accepted
              ? t('Chrome accepted', 'Chrome đã nhận')
              : d.failed
                ? t('Failed', 'Gửi lỗi')
                : t('Requested · unconfirmed', 'Đã yêu cầu · chưa xác nhận')}
        {d.retried && t(' · Retried once', ' · Đã thử lại một lần')}
        {d.navigationFailed && t(' · Could not open tab', ' · Không mở được tab')}
        {d.action === 'work' && t(' · Back to work', ' · Quay lại làm việc')}
        {d.returned && t(' · Work link observed', ' · Ghi nhận link công việc')}
      </p>
      {d.hits.map((h) => {
        const b = h.budget
        const name =
          b.kind === 'site'
            ? b.value
            : b.kind === 'category'
              ? category(b.value, 'wasted')
              : t('All wasted time', 'Tổng thời gian lãng phí')
        const rows = segments
          .filter((s) => s.day === d.day && s.start < d.requested && counts(b, s))
          .map((s) => ({ ...s, end: Math.min(s.end, d.requested) }))
        const now = rows.reduce((n, s) => n + s.end - s.start, 0)
        return (
          <div key={b.id + '-' + h.threshold}>
            <strong>
              {name} · {h.threshold}%
            </strong>
            <p>
              {t('At request', 'Khi yêu cầu')} · {budgetFact(h, language)}
            </p>
            {now !== h.used && (
              <p>
                {t('After edits', 'Sau chỉnh sửa')} · {time(now)}
              </p>
            )}
            <button disabled={!rows.length} onClick={() => inspect(name + ' · ' + title, rows)}>
              {t('View evidence', 'Xem bằng chứng')}
              <ArrowUpRight />
            </button>
          </div>
        )
      })}
    </div>
  )
}
// A closed <details> still mounts its children. Only prepare receipt evidence
// while the list is open, and scan the relevant day's segments for each hit.
const pageSize = 10
function Receipts({ deliveries }: { deliveries: Delivery[] }) {
  const { t, language, data } = useReport()
  const [open, setOpen] = useState(false)
  const [offset, setOffset] = useState(0)
  const ordered = useMemo(
    () => (open ? [...deliveries].sort((a, b) => b.requested - a.requested) : []),
    [open, deliveries],
  )
  const byDay = useMemo(() => {
    const days = new Map<string, Segment[]>()
    if (open)
      for (const row of data.segments) {
        if (!days.has(row.day)) days.set(row.day, [])
        days.get(row.day)!.push(row)
      }
    return days
  }, [open, data])
  const start = Math.min(offset, Math.max(0, Math.floor((ordered.length - 1) / pageSize) * pageSize))
  return (
    <details
      onToggle={(event) => {
        setOpen(event.currentTarget.open)
        if (!event.currentTarget.open) setOffset(0)
      }}
    >
      <summary>
        {t('View evidence', 'Xem bằng chứng')} · {deliveries.length}
      </summary>
      {ordered.length > pageSize && (
        <PageControls
          language={language}
          start={start}
          total={ordered.length}
          size={pageSize}
          turn={setOffset}
        />
      )}
      {ordered.slice(start, start + pageSize).map((d) => (
        <Receipt key={d.id} entry={d} segments={byDay.get(d.day) ?? []} />
      ))}
    </details>
  )
}
export function Review() {
  const {
    t,
    settings,
    language,
    time,
    percent,
    stats,
    summaries,
    data,
    inspect,
    comparison,
    range,
    target,
    busy,
    run,
    today,
    prior,
    status,
  } = useReport()
  const rows = data.segments
  const days = summaries.days
  const week = Date.parse(range.to) - Date.parse(range.from) === 6 * dayMs
  const one = range.from === range.to
  const targetAlert = target?.type === 'alert' ? data.deliveries.find((d) => d.id === target.id) : undefined
  const wastedRows = summaries.waste
  const ms = stats.byGroup.wasted
  const share = percent(ms, stats.tracked)
  const primary = summaries.sites.find((r) => r.byGroup.wasted > 0)
  const limit = settings.budgets.find((b) => b.kind === 'all')!.minutes * minute
  const over = new Set(days.filter((d) => d.waste > limit).map((d) => d.day))
  const { shown, clicked, returned, ms: after, after: extra, unanswered } = summaries.review
  const improved = comparison !== undefined && comparison < 0
  const repeated =
    improved || after || summaries.sites.length < 2 ? [] : patterns(rows).reopens.filter(wasted)
  const commentEvidence = improved
    ? [...prior.segments, ...rows].filter(wasted)
    : after
      ? extra
      : repeated.length
        ? visitEvidence(rows, repeated).filter(wasted)
        : stats.focusMs
          ? stats.interruptions
          : wastedRows
  const commentTitle = improved
    ? t('Both comparison periods', 'Cả hai kỳ so sánh')
    : after
      ? t('After the first page alert', 'Sau cảnh báo trang đầu tiên')
      : repeated.length
        ? t('Repeat visits', 'Lượt mở lại')
        : stats.focusMs
          ? t('During Focus', 'Trong phiên tập trung')
          : t('Wasted', 'Lãng phí')
  const commentFact = improved
    ? t('Less time wasted', 'Giảm thời gian lãng phí') + ' · ' + time(-comparison)
    : commentTitle +
      ' · ' +
      time(
        after ||
          (repeated.length
            ? commentEvidence.reduce((total, row) => total + duration(row), 0)
            : stats.focusMs || ms),
      )
  const tone = feedback(
    improved
      ? 'improved'
      : after
        ? 'afterReview'
        : repeated.length
          ? 'returnReview'
          : stats.focusMs
            ? 'focusReview'
            : 'review',
    language,
    settings,
    Math.floor(Date.parse(range.to) / dayMs) + shown.length,
  )
  const awaiting =
    unanswered.length === rows.length ? stats.visits : new Set(unanswered.map((s) => s.visit)).size
  function link(name: string, result: string, list: Segment[], matches?: (s: Segment) => boolean) {
    // Only materialize a link's evidence if the user opens it.
    const available = matches ? list.some(matches) : list.length > 0
    return (
      <button disabled={!available} onClick={() => inspect(name, matches ? list.filter(matches) : list)}>
        <span>{name}</span>
        <strong>{result}</strong>
        {available && <ChevronRight aria-hidden />}
      </button>
    )
  }
  const receipt = targetAlert ? (
    <Receipt entry={targetAlert} segments={data.segments} />
  ) : (
    target && <p role="alert">{t('This alert is no longer available.', 'Cảnh báo này không còn.')}</p>
  )
  if (!stats.tracked) return receipt || <Empty />
  return (
    <div className="ai-stack">
      {receipt}
      <section className="ai-lead">
        <div>
          <h3>
            {week
              ? t('Weekly Reality Check', 'Nhìn thẳng vào tuần qua')
              : one
                ? t('Daily Review', 'Nhìn lại một ngày')
                : t('Period review', 'Nhìn lại giai đoạn')}
          </h3>
          <button
            className="ai-number"
            disabled={!wastedRows.length || !!data.totals.length}
            onClick={() => inspect(t('Wasted', 'Lãng phí'), wastedRows)}
          >
            {time(ms)}
          </button>
          <p>{t(share + ' of tracked time was wasted.', 'Lãng phí ' + share + ' thời gian đã đo.')}</p>
        </div>
        <Comparison />
      </section>
      <div className="ai-list">
        {primary &&
          link(
            t('Top source', 'Trang gây lãng phí nhất') + ' · ' + primary.name,
            time(primary.byGroup.wasted),
            primary.visits === null ? [] : primary.rows,
            wasted,
          )}
        {!!rows.length &&
          link(
            t('Focus interruptions', 'Gián đoạn khi tập trung'),
            stats.focusCount ? stats.focusCount + ' · ' + time(stats.focusMs) : t('None', 'Không có'),
            stats.interruptions,
          )}
        {!!rows.length &&
          link(
            t(
              'Time wasted after each day’s first on-page alert',
              'Lãng phí sau cảnh báo đầu ngày trên trang',
            ),
            shown.length ? time(after) : t('No page alerts', 'Chưa có cảnh báo trên trang'),
            extra,
          )}
        {link(
          t('Days above today’s limit', 'Ngày vượt hạn mức hiện tại') + ' · ' + time(limit),
          over.size + ' / ' + days.length,
          data.totals.length || !over.size ? [] : wastedRows,
          (s) => over.has(s.day),
        )}
        {!!rows.length &&
          link(t('Visits awaiting a reason', 'Lượt chưa ghi lý do'), String(awaiting), unanswered)}
      </div>
      <p>
        {t(
          'Only days with observations count. At 8 hours a day, the measured wasted time equals ',
          'Chỉ tính ngày có dữ liệu. Với 8 giờ mỗi ngày, thời gian lãng phí đã đo tương đương ',
        )}
        <strong>
          {workdays(ms).toLocaleString(language, { maximumFractionDigits: 2 })}{' '}
          {t('workdays.', 'ngày làm việc.')}
        </strong>
        {week &&
          range.to < today &&
          days.length === 7 &&
          !data.totals.length &&
          !incompleteDays(status).some((day) => day >= range.from && day <= range.to) &&
          new Set(rows.map((s) => s.scopeVersion)).size === 1 && (
            <>
              {' '}
              {t(
                'If this same week repeated 52 times, that would be ',
                'Nếu tuần này lặp lại 52 lần, tổng sẽ là ',
              )}
              {time(projection(ms))}.
            </>
          )}
      </p>
      <section className="ai-banner ai-stack">
        {(ms > 0 || improved) && tone && (
          <div className="ai-comment">
            <span className="ai-kicker">{commentFact}</span>
            <h3>{tone}</h3>
          </div>
        )}
        <div className="ai-row">
          <button className="ai-primary" disabled={busy} onClick={() => run(() => insights({ op: 'work' }))}>
            {t('Back to work', 'Quay lại làm việc')}
            <ArrowUpRight />
          </button>
          {!!commentEvidence.length && !data.totals.length && (
            <button
              id="ai-review-evidence"
              onClick={() =>
                inspect(
                  commentTitle,
                  commentEvidence,
                  improved ? { from: previous(range).from, to: range.to } : undefined,
                )
              }
            >
              {t('View evidence', 'Xem bằng chứng')}
            </button>
          )}
        </div>
      </section>
      {!!rows.length && (
        <section className="ai-stack ai-section">
          <h3>{t('Alert outcomes', 'Kết quả cảnh báo')}</h3>
          <p>
            {shown.length}{' '}
            {t(
              'confirmed on page. Display and system acceptance do not prove that you read an alert.',
              'lần xác nhận hiển thị trên trang. Việc hiển thị hoặc hệ thống tiếp nhận không chứng minh bạn đã đọc.',
            )}
          </p>
          <p>
            {t('Return clicks', 'Lượt chọn quay lại')} · {clicked.length} / {shown.length} ·{' '}
            {percent(clicked.length, shown.length)}
          </p>
          <p>
            {t('Matched work link within 5 minutes of a click', 'Khớp link việc trong 5 phút sau khi bấm')} ·{' '}
            {returned.length} / {clicked.length} · {percent(returned.length, clicked.length)}
          </p>
          {data.deliveries.length > 0 && <Receipts deliveries={data.deliveries} />}
        </section>
      )}
    </div>
  )
}
