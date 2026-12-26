import { useEffect, useState } from 'react'
import { Pencil, Check } from 'lucide-react'
import type { Language } from '../../core/contracts'
import { insights, type PopupContext } from '../../insights/protocol'
import { labels } from '../../insights/labels'
import { selectors } from '../../insights/rules'
import type { Rule } from '../../insights/types'
import { RuleFields } from '../../insights/rule-fields'

function shortcut(data: PopupContext): Rule {
  if (data.rule) return data.rule
  const choices = selectors(data.page)
  const key = choices.find((s) => s.kind === 'scope') ?? choices[0]
  return {
    ...key,
    id: crypto.randomUUID(),
    category: ['facebook.com', 'youtube.com'].includes(key.site) ? null : data.category,
    feed: 'inherit',
    guard: 'inherit',
  }
}
export function QuickRule({ language, revision }: { language: Language; revision: number }) {
  const [data, setData] = useState<PopupContext | null>(null)
  const [draft, setDraft] = useState<Rule>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    let live = true
    void insights({ op: 'popup' })
      .then((info) => {
        if (live) setData(info)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [revision])
  if (!data) return null
  const copy = labels(language, data)
  const { t } = copy
  const rule = shortcut(data)
  const info = data
  async function save(value: Rule) {
    setBusy(true)
    setError(false)
    try {
      await insights({ op: 'quick', page: info.page, revision: info.revision, rule: value })
      const update = new BroadcastChannel('insights-changed')
      update.postMessage(true)
      update.close()
      setData(await insights({ op: 'popup' }))
      setDraft(undefined)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  const explicit = data.rule?.category === 'valuable'
  return (
    <section className="quick-rule">
      <small>
        {copy.kind(rule.kind)} · {copy.selector(rule)}
      </small>
      <strong>{copy.category(data.category)}</strong>
      {!draft ? (
        <div>
          {!explicit && (
            <button disabled={busy} onClick={() => save({ ...rule, category: 'valuable' })}>
              <Check aria-hidden />
              {t('Mark valuable', 'Đánh dấu hữu ích')}
            </button>
          )}
          <button disabled={busy} aria-label={t('Edit rule', 'Sửa quy tắc')} onClick={() => setDraft(rule)}>
            <Pencil aria-hidden />
            {explicit && t('Edit rule', 'Sửa quy tắc')}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save(draft)
          }}
        >
          <RuleFields rule={draft} copy={copy} settings={data} onChange={setDraft} />
          <small>
            {t(
              'Future visits only. Filters need site access.',
              'Chỉ áp dụng từ giờ. Bộ lọc cần quyền truy cập trang.',
            )}
          </small>
          <div>
            <button
              disabled={
                busy ||
                (!data.rule && !draft.category && draft.feed === 'inherit' && draft.guard === 'inherit')
              }
              type="submit"
            >
              {t('Save', 'Lưu')}
            </button>
            <button disabled={busy} type="button" onClick={() => setDraft(undefined)}>
              {t('Cancel', 'Hủy')}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert">
          {t('Check the rule or reopen this popup.', 'Kiểm tra quy tắc hoặc mở lại cửa sổ này.')}
        </p>
      )}
    </section>
  )
}
