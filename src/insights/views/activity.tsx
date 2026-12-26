import { PageControls } from '../../ui/page-controls'
import { searchText } from '../../ui/search'
import { useMemo, useRef, useState } from 'react'
import { ChevronDown, ExternalLink, Search, SlidersHorizontal } from 'lucide-react'
import { localClock, previous as previousPeriod } from '../dates'
import { reopen } from '../context'
import { breakdown, duration } from '../metrics'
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
            {row.focusId && ' · ' + t('Focus', 'Tập trung')}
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
  const { t, data, stats, summaries, time, page, group, category, target, dates, language } = useReport()
  const [search, setSearch] = useState('')
  const [focus, setFocus] = useState(false)
  const [filter, setFilter] = useState('')
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState<string | undefined>(
    target?.type === 'visit' ? data.segments.find((s) => s.visit === target.id)?.id : undefined,
  )
  const list = useRef<HTMLDivElement>(null)
  const bounds = useMemo(() => selection && new Map(selection.rows.map((s) => [s.id, s])), [selection])
  const query = searchText(search.trim())
  const searching = !!query
  // A site or section often repeats across visits. Normalize each displayed label once.
  const text = useMemo(() => {
    if (!searching) return
    const labels = new Map<string, string>()
    return data.segments.map((s) => {
      const label = page(s.page)
      const match = labels.get(label)
      if (match !== undefined) return match
      const normalized = searchText(label)
      labels.set(label, normalized)
      return normalized
    })
  }, [data, page, searching])
  const { rows, totals, value } = useMemo(() => {
    if (!focus && !filter && !bounds && !target && !query) {
      return { rows: data.segments.slice().reverse(), totals: data.totals, value: stats }
    }
    const rows: Segment[] = []
    for (let i = data.segments.length - 1; i >= 0; i--) {
      const row = data.segments[i]
      if (target?.type === 'visit' && target.id !== row.visit) continue
      if (
        (focus && !row.focusId) ||
        (filter && row.decision.group !== filter) ||
        (text && !text[i].includes(query))
      )
        continue
      if (!bounds) {
        rows.push(row)
        continue
      }
      const match = bounds.get(row.id)
      if (!match) continue
      const start = Math.max(row.start, match.start)
      const end = Math.min(row.end, match.end)
      if (start < end) rows.push(start === row.start && end === row.end ? row : { ...row, start, end })
    }
    const totals =
      focus || bounds || target
        ? []
        : data.totals.filter((a) => (!filter || filter === a.group) && a.site.includes(query))
    return { rows, totals, value: breakdown(rows, totals) }
  }, [data, stats, focus, filter, bounds, target, text, query])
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
  function turnPage(start: number) {
    changePage(start)
    list.current?.focus({ preventScroll: true })
    list.current?.scrollIntoView({ block: 'start' })
  }
  const selected = rows.slice(offset, offset + size)
  const compared = selection?.compared
  const latest = compared
    ? rows.reduce((ms, row) => (row.day >= compared.from ? ms + duration(row) : ms), 0)
    : 0
  const archived = totals.slice(Math.max(0, offset - rows.length), Math.max(0, offset + size - rows.length))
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
              setSearch('')
              setFilter('')
              setFocus(false)
              changePage(0)
            }}
          >
            {t('Show all activity', 'Xem mọi hoạt động')}
          </button>
        )}
        <strong className="ai-end">{time(value.tracked)}</strong>
      </div>
      {compared && (
        <div className="ai-periods">
          <div>
            {dates(compared)}
            <strong>{time(latest)}</strong>
          </div>
          <div>
            {dates(previousPeriod(compared))}
            <strong>{time(value.tracked - latest)}</strong>
          </div>
        </div>
      )}
      <div className="ai-row ai-filter">
        <label className="ai-grow ai-search">
          <Search aria-hidden />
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
          {t('During Focus', 'Trong phiên tập trung')}
        </label>
      </div>
      <p>
        {t(
          'Each row is an observed segment in local time. Open it to inspect the rule or edit a visit.',
          'Mỗi dòng là một khoảng đã đo theo giờ địa phương. Mở để xem quy tắc hoặc sửa lượt.',
        )}
      </p>
      <div
        className="ai-timeline"
        ref={list}
        role="group"
        aria-label={t('Activity results', 'Kết quả hoạt động')}
        tabIndex={-1}
      >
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
                  <span className="ai-clock">
                    {localClock(s.start, s.offset)} – {localClock(s.end, s.offset)}
                  </span>
                </span>
                <span>
                  <i data-group={s.decision.group} />
                  {page(s.page)}
                  {s.focusId && <small>{t('Focus', 'Tập trung')}</small>}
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
                  prior={summaries.previous.get(s.visit)}
                />
              )}
            </div>
          )
        })}
      </div>
      {!!archived.length && (
        <div className="ai-list">
          <h3>{t('Archived daily totals', 'Tổng ngày đã lưu')}</h3>
          {archived.map((a) => (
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
      {!total && (
        <div className="ai-row">
          <p role="status">{t('No matching visits or totals.', 'Không có lượt hay tổng phù hợp.')}</p>
          {(search || filter || focus) && (
            <button
              className="ai-soft"
              onClick={() => {
                setSearch('')
                setFilter('')
                setFocus(false)
                changePage(0)
              }}
            >
              {t('Clear filters', 'Xóa bộ lọc')}
            </button>
          )}
        </div>
      )}
      {total > size && (
        <div className="ai-pages">
          <PageControls language={language} start={offset} total={total} size={size} turn={turnPage} />
        </div>
      )}
    </section>
  )
}
