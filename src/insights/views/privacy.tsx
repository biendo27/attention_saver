import { Select } from '../../ui/select'
import { useMemo, useState } from 'react'
import { Download, Trash2 } from 'lucide-react'
import { exportRows, serialize } from '../export'
import { domain, siteKey } from '../context'
import { insights } from '../protocol'
import { readRange, useReport } from './report'

export function Privacy({ eraseOnly = false }: { eraseOnly?: boolean }) {
  const { data, t, range, today, busy, run, settings, changed, reload, generation } = useReport()
  const [scope, setScope] = useState('day')
  const [day, setDay] = useState(today)
  const [site, setSite] = useState('')
  const [format, setFormat] = useState<'csv' | 'json'>('csv')
  const [confirm, setConfirm] = useState(false)
  const [selection, setSource] = useState('')
  const [preview, setPreview] = useState(false)
  const sites = useMemo(
    () => [...new Set([...data.segments.map((s) => s.page.site), ...data.totals.map((s) => s.site)])].sort(),
    [data],
  )
  const source = sites.includes(selection) ? selection : ''
  const rows = useMemo(() => exportRows(data, source), [data, source])
  const host = domain(site)
  const selectedSite = siteKey(host)
  async function remove() {
    if (scope === 'site' && !selectedSite) throw Error('Domain')
    await insights({
      op: 'erase',
      expected: settings.revision,
      generation,
      day: scope === 'day' ? day : undefined,
      site: scope === 'site' ? selectedSite : undefined,
    })
    setConfirm(false)
    setSite('')
    setSource('')
    setPreview(false)
    changed()
  }
  async function download() {
    // Re-read after the preview. Do not retain expired or deleted entries in a blob URL.
    const current = exportRows(await readRange(range), source)
    if (!current.length || JSON.stringify(current) !== JSON.stringify(rows)) {
      setPreview(false)
      reload()
      throw Error('Conflict')
    }
    const link = document.createElement('a')
    link.download = 'attention-' + range.from + '-' + range.to + '.' + format
    link.href = URL.createObjectURL(
      new Blob([serialize(current, format)], {
        type: format === 'json' ? 'application/json' : 'text/csv;charset=utf-8',
      }),
    )
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const scopeName =
    scope === 'day'
      ? day
      : scope === 'site'
        ? selectedSite
        : t('all days and all sites', 'mọi ngày và mọi trang')
  return (
    <div className="ai-stack">
      {!eraseOnly && (
        <section className="ai-section ai-stack">
          <h3>{t('Export activity', 'Xuất hoạt động')}</h3>
          <p>
            {t(
              'Only the selected dates. Includes domains, sections, times, groups, Focus and video state. Excludes notes, reasons, source names, IDs, URLs and titles. Downloads are outside the extension and will not be deleted automatically.',
              'Chỉ xuất các ngày đã chọn. Gồm tên miền, khu vực, giờ, nhóm, trạng thái tập trung và phát video. Bỏ ghi chú, lý do, tên nguồn, mã định danh, liên kết và tiêu đề. Tệp tải xuống nằm ngoài tiện ích và không tự xóa.',
            )}
          </p>
          <div className="ai-row">
            <label>
              {t('Site', 'Tên miền')}
              <Select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value)
                  setPreview(false)
                }}
              >
                <option value="">{t('All sites', 'Mọi trang')}</option>
                {sites.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </Select>
            </label>
            <label>
              {t('Format', 'Định dạng')}
              <Select value={format} onChange={(e) => setFormat(e.target.value === 'csv' ? 'csv' : 'json')}>
                <option value="csv">CSV</option>
                <option value="json">JSON</option>
              </Select>
            </label>
            <button className="ai-soft" disabled={!rows.length} onClick={() => setPreview(true)}>
              {t('Preview export', 'Xem trước')}
            </button>
          </div>
          {!rows.length && <p>{t('No rows for this selection.', 'Không có dữ liệu phù hợp.')}</p>}
          {preview && !!rows.length && (
            <>
              <p>
                {rows.length} {t('rows · First 5 shown below', 'dòng · Hiện tối đa 5 dòng đầu')}
              </p>
              <pre tabIndex={0}>{serialize(rows.slice(0, 5), format)}</pre>
              <div>
                <button className="ai-primary" onClick={() => run(download)} disabled={busy}>
                  <Download />
                  {t('Download', 'Tải xuống')} {format.toUpperCase()}
                </button>
              </div>
            </>
          )}
        </section>
      )}
      <section className="ai-section ai-stack">
        <h3>{t('Delete activity', 'Xóa hoạt động')}</h3>
        <p>
          {t(
            'This also removes matching notes, older totals and affected alerts. Site deletion covers every day. Rules and budgets stay. Turn off tracking first to stop new entries.',
            'Xóa cả ghi chú, tổng cũ và cảnh báo liên quan. Xóa theo trang áp dụng cho tất cả ngày. Giữ quy tắc và hạn mức. Tắt đo trước nếu muốn ngừng ghi mới.',
          )}
        </p>
        <form
          className="ai-row"
          onSubmit={(e) => {
            e.preventDefault()
            setConfirm(true)
          }}
        >
          <label>
            {t('Delete by', 'Phạm vi xóa')}
            <Select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value)
                setConfirm(false)
              }}
            >
              <option value="day">{t('One day', 'Một ngày')}</option>
              <option value="site">{t('One site, all days', 'Một trang, mọi ngày')}</option>
              <option value="all">{t('All activity', 'Toàn bộ hoạt động')}</option>
            </Select>
          </label>
          {scope === 'day' && (
            <label>
              {t('Date', 'Ngày')}
              <input
                type="date"
                required
                value={day}
                max={today}
                onChange={(e) => {
                  setDay(e.target.value)
                  setConfirm(false)
                }}
              />
            </label>
          )}
          {scope === 'site' && (
            <label>
              {t('Domain', 'Tên miền')}
              <input
                required
                list="ai-sites"
                value={site}
                placeholder="example.org"
                onChange={(e) => {
                  setSite(e.target.value)
                  setConfirm(false)
                }}
              />
              <datalist id="ai-sites">
                {sites.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </datalist>
            </label>
          )}
          <button className="ai-danger" disabled={busy || (scope === 'site' && !host)}>
            <Trash2 />
            {t('Delete…', 'Xóa…')}
          </button>
        </form>
        {confirm && (
          <div className="ai-banner" role="group" aria-label={t('Confirm deletion', 'Xác nhận xóa')}>
            <strong>
              {t('Permanently delete activity for ', 'Xóa vĩnh viễn hoạt động của ')}
              {scopeName}?
            </strong>
            <p>{t('This cannot be undone.', 'Thao tác này không thể hoàn tác.')}</p>
            <div className="ai-row">
              <button onClick={() => setConfirm(false)}>{t('Cancel', 'Hủy')}</button>
              <button className="ai-danger" disabled={busy} onClick={() => run(remove)}>
                {t('Delete permanently', 'Xóa vĩnh viễn')}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
