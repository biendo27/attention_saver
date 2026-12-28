import { Select } from '../../ui/select'
import { useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { duration, heatmap } from '../metrics'
import { patterns, visitEvidence } from '../patterns'
import { type Segment, type Motive } from '../types'
import { useReport } from './report'
import { Empty } from './overview'

function Heatmap() {
  const { t, language, time, data, inspect } = useReport()
  const cells = useMemo(() => heatmap(data.segments), [data])
  const max = Math.max(...cells.flat().map((c) => c.ms))
  const peak = cells.flat().findIndex((c) => c.ms === max)
  const [start, set] = useState(() => Math.floor((peak % 24) / 6) * 6)
  const hours = Array.from({ length: 6 }, (_, i) => i + start)
  const hour = (n: number) => String(n).padStart(2, '0')
  const day = (index: number) =>
    new Date(2023, 0, index + 2).toLocaleDateString(language, { weekday: 'short' })
  const title = (d: number, h: number) => day(d) + ' · ' + hour(h) + ':00–' + hour(h + 1) + ':00'
  if (!max) return null
  return (
    <section className="ai-section ai-stack">
      <div className="ai-row">
        <h3>{t('When time slipped away', 'Khung giờ lãng phí')}</h3>
        <Select
          className="ai-end"
          aria-label={t('Hours', 'Khung giờ')}
          value={start}
          onChange={(e) => set(+e.target.value)}
        >
          {[0, 6, 12, 18].map((n) => (
            <option key={n} value={n}>
              {hour(n)}:00 – {hour(n + 6)}:00
            </option>
          ))}
        </Select>
      </div>
      <p>
        {t(
          'Darker cells mean more wasted time in that local hour. Select a cell to see only the overlapping minutes.',
          'Màu đậm hơn nghĩa là lãng phí nhiều hơn trong giờ địa phương đó. Chọn ô để xem riêng các phút trong giờ.',
        )}
      </p>
      <div className="ai-heat">
        <span />
        {hours.map((h) => (
          <span key={h}>{hour(h)}</span>
        ))}
        {cells.map((row, d) => (
          <div key={d}>
            <span>{day(d)}</span>
            {hours.map((h) => {
              const cell = row[h]
              const label = title(d, h)
              const text = label + ' · ' + time(cell.ms)
              return (
                <button
                  disabled={!cell.ms}
                  key={h}
                  aria-label={text}
                  title={text}
                  onClick={() => inspect(label, cell.rows)}
                >
                  <i style={{ opacity: cell.ms ? 0.24 + (0.76 * cell.ms) / max : 0 }} />
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div>
        <button className="ai-soft" onClick={() => set(Math.floor((peak % 24) / 6) * 6)}>
          {t('Highest', 'Cao nhất')} · {title(Math.floor(peak / 24), peak % 24)} · {time(max)}
        </button>
      </div>
    </section>
  )
}
export function Patterns() {
  const [limit, show] = useState(10)
  const { data, t, time, inspect, percent, motive, page, area } = useReport()
  const p = useMemo(() => patterns(data.segments), [data])
  const sum = (rows: Segment[]) => rows.reduce((n, s) => n + duration(s), 0)
  const count = (rows: Segment[]) => new Set(rows.map((s) => s.visit)).size
  const total = sum(p.answered)
  function evidence(title: string, result: string | number, rows: Segment[]) {
    return (
      <button key={title} disabled={!rows.length} onClick={() => inspect(title, rows)}>
        <span>{title}</span>
        <strong>{result}</strong>
        <ChevronRight aria-hidden />
      </button>
    )
  }
  if (!data.segments.length) return <Empty details />
  return (
    <div className="ai-stack">
      <section className="ai-stack ai-section">
        <h3>{t('Reasons you gave', 'Lý do bạn đã ghi')}</h3>
        <p>
          {p.answeredVisits} {t('answered', 'lượt trả lời')} · {p.missing}{' '}
          {t('unanswered or skipped', 'lượt chưa trả lời hoặc bỏ qua')} · {time(total)}{' '}
          {t('with a reason', 'có lý do')}
        </p>
        <p>
          {t(
            'Shares below use answered visits and time with a reason, respectively. Unplanned is a separate choice.',
            'Hai tỷ lệ lần lượt theo số lượt đã trả lời và thời gian có lý do. Ngoài dự định là lựa chọn riêng.',
          )}
        </p>
        <div className="ai-list">
          {p.reasons.map((r) =>
            evidence(
              motive(r.name as Motive),
              r.visits +
                ' · ' +
                percent(r.visits, p.answeredVisits) +
                ' / ' +
                time(r.tracked) +
                ' · ' +
                percent(r.tracked, total),
              r.rows,
            ),
          )}
          {evidence(
            t('Marked unplanned', 'Tự đánh dấu ngoài dự định'),
            count(p.unplanned) + ' · ' + time(sum(p.unplanned)),
            p.unplanned,
          )}
        </div>
      </section>
      <section className="ai-stack ai-section">
        <h3>{t('What followed a useful source', 'Sau nguồn hữu ích')}</h3>
        <p>
          {t(
            'Only directly observed exits from valuable source or page rules. A different label or gap ends the chain. This time already counts toward Wasted.',
            'Chỉ tính lần rời nguồn hay trang có quy tắc hữu ích được ghi nhận liên tục. Chuỗi dừng khi đổi nhóm hoặc mất dấu. Thời gian đã nằm trong Lãng phí.',
          )}
        </p>
        <div className="ai-list">
          {evidence(t('Observed exits', 'Lượt rời nguồn'), p.exits.length, p.exits)}
          {evidence(
            t('Straight to Wasted', 'Chuyển ngay sang Lãng phí'),
            p.lost.length + ' / ' + p.exits.length + ' · ' + percent(p.lost.length, p.exits.length),
            p.lostPairs,
          )}
          {evidence(
            t('Wasted time immediately after', 'Thời gian lãng phí ngay sau đó'),
            time(sum(p.after)),
            p.after,
          )}
        </div>
      </section>
      <Heatmap />
      <section className="ai-section ai-stack">
        <h3>{t('Time back to work', 'Thời gian quay lại việc')}</h3>
        <p>
          {t(
            'From leaving a matched work link to the first continuous return. This can include useful time. A gap ends observation.',
            'Từ khi rời link công việc đã khớp đến lần quay lại đầu tiên trong chuỗi liên tục. Có thể gồm cả thời gian hữu ích. Mất dấu thì ngừng tính.',
          )}
        </p>
        <div className="ai-list">
          {evidence(
            t('No return observed in this range', 'Chưa ghi nhận quay lại trong khoảng đã chọn'),
            p.incomplete.length,
            p.incomplete,
          )}
          <p>
            {t('Observed returns', 'Lần quay lại đã ghi nhận')} · {p.recoveries.length}
          </p>
          {[...p.recoveries]
            .reverse()
            .slice(0, limit)
            .map(({ from, to, ms }) => (
              <button
                key={from.id}
                onClick={() =>
                  inspect(
                    t('Time away from the work link', 'Thời gian rời link việc'),
                    data.segments.filter(
                      (s) => s.chain === from.chain && s.start >= from.end && s.end <= to.start,
                    ),
                  )
                }
              >
                <span>
                  {page(from.page)} · {from.day}
                </span>
                <strong>{time(ms)}</strong>
                <ChevronRight />
              </button>
            ))}
        </div>
        {p.recoveries.length > limit && (
          <button onClick={() => show(limit + 10)}>{t('Show more', 'Xem thêm')}</button>
        )}
      </section>
      <section className="ai-section ai-stack">
        <h3>{t('Frequent transitions', 'Lối chuyển thường gặp')}</h3>
        <p>
          {t(
            'Select a route to see its destination visits and their preceding pages.',
            'Chọn một lối chuyển để xem lượt đến và trang liền trước.',
          )}
        </p>
        <div className="ai-list">
          {evidence(
            t('Site reopened after another site', 'Mở lại sau khi sang trang khác'),
            p.reopens.length,
            visitEvidence(data.segments, p.reopens),
          )}
          {p.transitions.slice(0, 10).map(([key, rows]) => {
            const label = key.replace(/ \/ (\w+)/g, (_, name) => ' · ' + area(name))
            return evidence(label, rows.length, visitEvidence(data.segments, rows))
          })}
          {!p.transitions.length && (
            <p>{t('No continuous transitions observed.', 'Chưa ghi nhận lượt chuyển liên tục.')}</p>
          )}
        </div>
      </section>
    </div>
  )
}
