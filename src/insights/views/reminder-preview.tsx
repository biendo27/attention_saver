import { useState } from 'react'
import { Bell } from 'lucide-react'
import { budgetFact } from '../feedback'
import { thresholdMs } from '../budgets'
import { pageWarning, systemWarning } from '../budget-copy'
import type { Settings } from '../types'
import { useReport } from './report'

// The example uses just the configured daily limit, never the browsing diary.
export function ReminderPreview({ values }: { values: Settings }) {
  const { language, t } = useReport()
  const [limit, setLimit] = useState(false)
  const [system, setSystem] = useState(false)
  const budget = values.budgets.find((item) => item.kind === 'all')!
  const threshold = limit ? 100 : values.warning
  const hit = { budget, threshold, used: thresholdMs(budget, threshold) }
  const example = pageWarning(hit, limit ? 'limit' : 'warning', language, values, limit ? 1 : 0, false)
  const title = t('Reminder preview', 'Xem trước lời nhắc')
  return (
    <section className="ai-preview" aria-label={title}>
      <div className="ai-preview-bar">
        <strong>{title}</strong>
        <section className="ai-preview-choices">
          <div role="group" aria-label={t('Channel', 'Kênh')}>
            <button type="button" aria-pressed={!system} onClick={() => setSystem(false)}>
              {t('On page', 'Trên trang')}
            </button>
            <button type="button" aria-pressed={system} onClick={() => setSystem(true)}>
              {t('System', 'Hệ thống')}
            </button>
          </div>
          <div role="group" aria-label={t('Threshold', 'Mốc cảnh báo')}>
            <button type="button" aria-pressed={!limit} onClick={() => setLimit(false)}>
              {values.warning}%
            </button>
            <button type="button" aria-pressed={limit} onClick={() => setLimit(true)}>
              100%
            </button>
          </div>
        </section>
      </div>
      <div className="ai-sample" role="status" aria-atomic="true">
        <span>
          <Bell aria-hidden /> Attention{!system && t(' · Daily budget', ' · Hạn mức hôm nay')}
        </span>
        {system ? (
          <p>{systemWarning(limit ? 'limit' : 'warning', language, values, limit ? 1 : 0)}</p>
        ) : (
          <>
            {example.headline && <strong>{example.headline}</strong>}
            {example.detail && <p>{example.detail}</p>}
            <b>{budgetFact(hit, language)}</b>
          </>
        )}
      </div>
    </section>
  )
}
