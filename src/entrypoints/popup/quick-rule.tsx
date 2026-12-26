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
  // Keep the original revision and page with the draft, even if language or
  // site access changes refresh the rest of the popup in the meantime.
  const [draft, setDraft] = useState<{ base: PopupContext; rule: Rule }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<'conflict' | 'failed'>()
  useEffect(() => {
    let live = true
    void insights({ op: 'popup' })
      .then((info) => {
        if (!live) return
        setData(info)
        if (!info) cancel()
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
  const info = draft?.base ?? data
  const stale = !!draft && (info.revision !== data.revision || error === 'conflict')
  function cancel() {
    setDraft(undefined)
    setError(undefined)
  }
  async function save(value: Rule) {
    if (stale || busy) return
    setBusy(true)
    setError(undefined)
    try {
      await insights({ op: 'quick', page: info.page, revision: info.revision, rule: value })
      const update = new BroadcastChannel('insights-changed')
      update.postMessage(true)
      update.close()
      setData(await insights({ op: 'popup' }).catch(() => null))
      setDraft(undefined)
    } catch (e) {
      if (e instanceof Error && e.message === 'Conflict') {
        setError(draft ? 'conflict' : 'failed')
        setData(await insights({ op: 'popup' }).catch(() => null))
      } else setError('failed')
    } finally {
      setBusy(false)
    }
  }
  const explicit = data.rule?.category === 'valuable'
  return (
    <section className="quick-rule" aria-busy={busy}>
      <small>
        {copy.kind(rule.kind)} · {copy.selector(rule)}
      </small>
      <strong>{copy.category(data.category)}</strong>
      {!draft ? (
        <div>
          {!explicit && (
            <button disabled={busy} onClick={() => save({ ...rule, category: 'valuable' })}>
              <Check aria-hidden />
              {busy ? t('Saving…', 'Đang lưu…') : t('Mark valuable', 'Đánh dấu hữu ích')}
            </button>
          )}
          <button
            disabled={busy}
            aria-label={t('Edit rule', 'Sửa quy tắc')}
            onClick={() => {
              setError(undefined)
              setDraft({ base: data, rule })
            }}
          >
            <Pencil aria-hidden />
            {explicit && t('Edit rule', 'Sửa quy tắc')}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save(draft.rule)
          }}
        >
          <RuleFields
            disabled={busy}
            rule={draft.rule}
            copy={labels(language, info)}
            settings={info}
            onChange={(value) => setDraft({ ...draft, rule: value })}
          />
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
                stale ||
                (!info.rule &&
                  !draft.rule.category &&
                  draft.rule.feed === 'inherit' &&
                  draft.rule.guard === 'inherit')
              }
              type="submit"
            >
              {busy ? t('Saving…', 'Đang lưu…') : t('Save', 'Lưu')}
            </button>
            <button disabled={busy} type="button" onClick={cancel}>
              {t('Cancel', 'Hủy')}
            </button>
          </div>
        </form>
      )}
      {stale && !busy ? (
        <p role="alert">
          {t(
            'Settings changed. Cancel to load the latest rule.',
            'Cài đặt đã thay đổi. Nhấn Hủy để tải quy tắc mới nhất.',
          )}
        </p>
      ) : (
        error && (
          <p role="alert">
            {t('Check the rule or reopen this popup.', 'Kiểm tra quy tắc hoặc mở lại cửa sổ này.')}
          </p>
        )
      )}
    </section>
  )
}
