import { Select } from '../../ui/select'
import { CalendarDays, RefreshCw } from 'lucide-react'
import type { Period } from '../dates'
import type { Labels } from '../labels'
import type { Range } from '../types'

const periods: Record<Period, [string, string]> = {
  today: ['Today', 'Hôm nay'],
  yesterday: ['Yesterday', 'Hôm qua'],
  week: ['This week', 'Tuần này'],
  lastSeven: ['Last 7 full days', '7 ngày trước hôm nay'],
  lastWeek: ['Previous week', 'Tuần trước'],
  month: ['This month', 'Tháng này'],
  custom: ['Custom dates', 'Tùy chọn'],
}

export function PeriodPicker({
  copy: { t, dates },
  period,
  range,
  today,
  valid,
  choose,
  reload,
}: {
  copy: Labels
  period: Period
  range: Range
  today: string
  valid: boolean
  choose: (period: Period, range: Range) => void
  reload: () => void
}) {
  return (
    <div className="ai-row ai-range" data-period={period}>
      <label className="ai-period">
        <CalendarDays aria-hidden />
        <span className="visually-hidden">{t('Period', 'Khoảng thời gian')}</span>
        <Select value={period} onChange={(e) => choose(e.target.value as Period, range)}>
          {Object.entries(periods).map(([key, pair]) => (
            <option value={key} key={key}>
              {t(...pair)}
            </option>
          ))}
        </Select>
      </label>
      {period === 'custom' ? (
        (['from', 'to'] as const).map((key) => (
          <label key={key}>
            {key === 'from' ? t('From', 'Từ') : t('Through', 'Đến')}
            <input
              type="date"
              min="1970-01-01"
              max={today}
              value={range[key]}
              aria-invalid={!valid || undefined}
              aria-describedby={!valid ? 'ai-date-error' : undefined}
              onChange={(e) => choose('custom', { ...range, [key]: e.target.value })}
            />
          </label>
        ))
      ) : (
        <span className="ai-dates">{dates(range)}</span>
      )}
      <button
        className="ai-end ai-refresh"
        title={t('Refresh', 'Tải lại')}
        aria-label={t('Refresh', 'Tải lại')}
        onClick={reload}
      >
        <RefreshCw />
      </button>
    </div>
  )
}
