import { useState } from 'react'
import { ChevronDown, ExternalLink, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react'
import { localClock } from '../dates'
import { reopen } from '../context'
import { breakdown, duration, previousVisits } from '../metrics'
import { insights } from '../protocol'
import { Choices } from '../rule-fields'
import { groups, motives, type Decision, type Motive, type Segment } from '../types'
import { type Selection, useReport } from './report'
import { Empty } from './overview'

function VisitEditor({ row, prior }: { row: Segment; prior?: Segment }) {
  const report = useReport()
  const { t, settings, kind, category, motive, edit, run, busy, changed, page, selector } = report
  const [label, setLabel] = useState(row.decision.category)
  const [why, setWhy] = useState(row.reflection?.motive)
  const [note, setNote] = useState(row.reflection?.note ?? '')
  const [unplanned, setUnplanned] = useState(row.reflection?.unplanned ?? false)
  const href = reopen(row.page)
  function source(d: Decision) {
    const reason = d.manual
      ? t('Manual edit', 'Sửa tay')
      : d.rule
        ? kind(d.rule.kind) + ' · ' + selector({ ...d.rule, site: row.page.site })
        : t('No matching rule', 'Không khớp quy tắc')
    return category(d.category, d.group) + ' · ' + reason + ' · v' + d.version
  }
  async function submit(skip = false) {
    const skipped = skip || (!!row.reflection?.skipped && !why && !unplanned)
    await insights({
      op: 'visit',
      expected: settings.revision,
      generation: report.generation,
      visit: row.visit,
      category: label !== row.decision.category ? label : undefined,
      reflection: skipped
        ? { skipped: true, note: note.trim() }
        : { motive: why, note: note.trim(), unplanned },
    })
    changed()
  }
  const media =
    row.media === 'guard'
      ? t('Video Guard', 'Khóa video')
      : row.media === 'playing'
        ? t('Video playing', 'Video đang phát')
        : ''
  return (
    <div className="ai-visit">
      <div className="ai-stack">
        <dl>
          <dt>{t('Context', 'Ngữ cảnh')}</dt>
          <dd>
            {row.page.site}
            {row.page.page} · {report.area(row.page.area)}
            {media && ' · ' + media}
            {row.focusId && ' · Focus'}
          </dd>
          <dt>{t('Previous visit', 'Lượt trước')}</dt>
          <dd>
            {prior
              ? page(prior.page)
              : t('Not observed in this range', 'Không ghi nhận trong khoảng đã chọn')}
          </dd>
          <dt>{t('Why this label', 'Vì sao có nhãn này')}</dt>
          <dd>{source(row.decision)}</dd>
          <dt>{t('Originally recorded', 'Khi ghi nhận')}</dt>
          <dd>{source(row.original)}</dd>
          {row.reflection?.skipped && <dd>{t('Skipped', 'Đã bỏ qua')}</dd>}
        </dl>
        <div className="ai-row">
          {href && (
            <a href={href} target="_blank" rel="noreferrer noopener">
              <ExternalLink />
              {t('Reopen page', 'Mở lại trang')}
            </a>
          )}
          <button type="button" className="ai-soft" onClick={() => edit({ page: row.page })}>
            <SlidersHorizontal />
            {t('Set a rule', 'Đặt quy tắc')}
          </button>
        </div>
      </div>
      <form
        className="ai-stack"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => submit())
        }}
      >
        <div className="ai-cols">
          <label>
            {t('Label this visit', 'Nhãn cho lượt này')}
            <select value={label} onChange={(e) => setLabel(e.target.value)}>
              <Choices copy={report} settings={settings} />
            </select>
          </label>
          <label>
            {t('Why did you visit?', 'Bạn vào để làm gì?')}
            <select
              value={why ?? ''}
              onChange={(e) => setWhy((e.target.value || undefined) as Motive | undefined)}
            >
              <option value="">{t('No answer', 'Chưa trả lời')}</option>
              {motives.map((m) => (
                <option key={m} value={m}>
                  {motive(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          {t('Private note', 'Ghi chú riêng')}
          <textarea maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="ai-check">
          <input type="checkbox" checked={unplanned} onChange={(e) => setUnplanned(e.target.checked)} />
          {t('I didn’t plan this visit', 'Lượt này ngoài dự định của tôi')}
        </label>
        <small>
          {t(
            'Updates this entire visit, including any segments across midnight.',
            'Áp dụng cho cả lượt, kể cả phần qua nửa đêm.',
          )}
        </small>
        <div className="ai-row">
          <button className="ai-primary" disabled={busy}>
            {t('Save visit', 'Lưu lượt')}
          </button>
          {!why && !unplanned && !row.reflection?.skipped && (
            <button type="button" disabled={busy} onClick={() => run(() => submit(true))}>
              {t('Skip question', 'Bỏ qua câu hỏi')}
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

const size = 20
export function Activity({ selection, clear }: { selection?: Selection; clear: () => void }) {
  const { t, data, stats, time, page, group, category, target } = useReport()
  const [search, setSearch] = useState('')
  const [focus, setFocus] = useState(false)
  const [filter, setFilter] = useState('')
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState<string | undefined>(
    target?.type === 'visit' ? data.segments.find((s) => s.visit === target.id)?.id : undefined,
  )
  const previous = previousVisits(data.segments)
  const bounds = selection && new Map(selection.rows.map((s) => [s.id, s]))
  const rows = data.segments
    .flatMap((row) => {
      if (target?.type === 'visit' && target.id !== row.visit) return []
      if (
        (focus && !row.focusId) ||
        (filter && row.decision.group !== filter) ||
        !page(row.page).toLowerCase().includes(search.toLowerCase().trim())
      )
        return []
      if (!bounds) return [row]
      const match = bounds.get(row.id)
      if (!match) return []
      const start = Math.max(row.start, match.start),
        end = Math.min(row.end, match.end)
      return start < end ? [{ ...row, start, end }] : []
    })
    .reverse()
  const totals =
    focus || selection || target
      ? []
      : data.totals.filter(
          (a) => (!filter || filter === a.group) && a.site.includes(search.toLowerCase().trim()),
        )
  const value = breakdown(rows, totals)
  const total = rows.length + totals.length
  const at = open ? rows.findIndex((row) => row.id === open) : -1
  const offset =
    at >= 0
      ? Math.floor(at / size) * size
      : Math.min(index, Math.max(0, Math.floor((total - 1) / size) * size))
  function changePage(start: number) {
    setOpen(undefined)
    setIndex(start)
  }
  const selected = rows.slice(offset, offset + size)
  const summaries = totals.slice(Math.max(0, offset - rows.length), Math.max(0, offset + size - rows.length))
  if (!stats.tracked) return <Empty />
  return (
    <section className="ai-stack">
      <div className="ai-row">
        <h3>{selection?.title ?? t('Timeline', 'Dòng thời gian')}</h3>
        {(selection || target) && (
          <button
            className="ai-soft"
            onClick={() => {
              clear()
              changePage(0)
              setOpen(undefined)
            }}
          >
            {t('Show all activity', 'Xem mọi hoạt động')}
          </button>
        )}
        <strong className="ai-end">{time(value.tracked)}</strong>
      </div>
      <div className="ai-row">
        <label className="ai-grow">
          <span className="visually-hidden">{t('Find a visit', 'Tìm lượt')}</span>
          <input
            type="search"
            value={search}
            placeholder={t('Find a site or section', 'Tìm trang hoặc khu vực')}
            onChange={(e) => {
              setSearch(e.target.value)
              changePage(0)
            }}
          />
        </label>
        <select
          aria-label={t('Filter by group', 'Lọc theo nhóm')}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            changePage(0)
          }}
        >
          <option value="">{t('All groups', 'Mọi nhóm')}</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {group(g)}
            </option>
          ))}
        </select>
        <label className="ai-check">
          <input
            type="checkbox"
            checked={focus}
            onChange={(e) => {
              setFocus(e.target.checked)
              changePage(0)
            }}
          />
          {t('During Focus', 'Trong Focus')}
        </label>
      </div>
      <p>
        {t(
          'Each row is an observed segment in local time. Open it to inspect the rule or edit a visit.',
          'Mỗi dòng là một khoảng đã đo theo giờ địa phương. Mở để xem quy tắc hoặc sửa lượt.',
        )}
      </p>
      <div className="ai-timeline">
        {selected.map((s) => {
          const expanded = s.id === open
          return (
            <div key={s.id} className="ai-item">
              <button
                aria-expanded={expanded}
                onClick={() => {
                  setIndex(offset)
                  setOpen(expanded ? undefined : s.id)
                }}
              >
                <span>
                  <small>{s.day}</small>
                  {localClock(s.start, s.offset)} – {localClock(s.end, s.offset)}
                </span>
                <span>
                  <i data-group={s.decision.group} />
                  {page(s.page)}
                  {s.focusId && <small>Focus</small>}
                </span>
                <span>
                  {category(s.decision.category, s.decision.group)}
                  {s.reflection?.motive && <small>{t('Answered', 'Đã trả lời')}</small>}
                </span>
                <strong>{time(duration(s))}</strong>
                <ChevronDown aria-hidden />
              </button>
              {expanded && (
                <VisitEditor
                  key={JSON.stringify([s.decision, s.reflection])}
                  row={s}
                  prior={previous.get(s.visit)}
                />
              )}
            </div>
          )
        })}
      </div>
      {!!summaries.length && (
        <div className="ai-list">
          <h3>{t('Archived daily totals', 'Tổng ngày đã lưu')}</h3>
          {summaries.map((a) => (
            <div key={a.day + a.site + a.group}>
              <span>
                {a.day} · {a.site}
              </span>
              <span>{group(a.group)}</span>
              <strong>{time(a.ms)}</strong>
            </div>
          ))}
        </div>
      )}
      {!total && <p>{t('No matching visits or totals.', 'Không có lượt hay tổng phù hợp.')}</p>}
      {total > size && (
        <div className="ai-row ai-pages">
          <button
            aria-label={t('Previous page', 'Trang trước')}
            disabled={!offset}
            onClick={() => changePage(offset - size)}
          >
            <ChevronLeft />
          </button>
          <span>
            {offset + 1}–{Math.min(offset + size, total)} / {total}
          </span>
          <button
            aria-label={t('Next page', 'Trang tiếp')}
            disabled={offset + size >= total}
            onClick={() => changePage(offset + size)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  )
}
