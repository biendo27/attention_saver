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
  const [choice, setChoice] = useState(0)
  const system = choice === 2
  const budget = values.budgets.find((item) => item.kind === 'all')!
  const threshold = choice === 1 ? 100 : values.warning
  const hit = { budget, threshold, used: thresholdMs(budget, threshold) }
  const example = pageWarning(
    hit,
    choice === 1 ? 'limit' : 'warning',
    language,
    values,
    choice === 1 ? 1 : 0,
    false,
  )
  const title = t('Reminder preview', 'Xem trước lời nhắc')
  return (
    <section className="ai-preview" aria-label={title}>
      <div className="ai-preview-bar">
        <strong>{title}</strong>
        <div role="group" aria-label={t('Example', 'Tình huống')}>
          {[values.warning + '%', '100%', t('System', 'Hệ thống')].map((label, i) => (
            <button key={label} type="button" aria-pressed={choice === i} onClick={() => setChoice(i)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="ai-sample" role="status" aria-atomic="true">
        <span>
          <Bell aria-hidden /> Attention{!system && t(' · Daily budget', ' · Hạn mức hôm nay')}
        </span>
        {system ? (
          <p>{systemWarning('warning', language, values, 0)}</p>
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
