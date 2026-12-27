import { useEffect, useState } from 'react'
import { Check, RefreshCw } from 'lucide-react'
import type { Labels } from '../../insights/labels'
import { samePopupLocation } from '../../insights/popup-rule'
import { insights, type PopupContext } from '../../insights/protocol'

type Props = { data: PopupContext; copy: Labels; busy: boolean }

export function GroupCategory({
  data,
  copy,
  busy,
  choose,
}: Props & { choose: (category: 'valuable' | 'wasted') => void }) {
  const { t } = copy
  const categories = ['valuable', 'wasted'] as const
  return (
    <section
      className="group-category"
      role="group"
      aria-label={t('Category', 'Danh mục')}
      data-long={categories.some((category) => copy.group(category).length > 9)}
    >
      {categories.map((category) => {
        const selected = data.rule?.category === category
        return (
          <button
            type="button"
            key={category}
            data-category={category}
            aria-pressed={selected}
            disabled={busy}
            onClick={() => {
              if (!selected) choose(category)
            }}
          >
            {selected && <Check aria-hidden />}
            {copy.group(category)}
          </button>
        )
      })}
    </section>
  )
}

export function PendingGroup({
  data,
  copy,
  busy,
  onVerified,
}: Props & { onVerified: (data: PopupContext) => void }) {
  const { t } = copy
  const [retry, setRetry] = useState(0)
  const [checking, setChecking] = useState(true)
  // Only mounted while the direct group is unverified and no draft is open.
  // The two lightweight probes don't read the day's history again.
  useEffect(() => {
    if (busy) return
    let live = true
    let timer: number
    setChecking(true)
    const check = async (last: boolean) => {
      const next = await insights({ op: 'popup', recheck: true }).catch(() => null)
      if (!live) return
      if (next && samePopupLocation(data, next) && next.revision === data.revision && next.page.verified) {
        onVerified({ ...next, daily: data.daily })
      } else if (!last) {
        timer = window.setTimeout(() => check(true), 1200)
        return
      }
      setChecking(false)
    }
    timer = window.setTimeout(() => check(false), retry ? 0 : 450)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [data, busy, retry, onVerified])
  return (
    <section className="source-pending">
      <small role="status">
        {data.disconnected ? (
          t('Reload the group tab to apply this rule.', 'Tải lại tab nhóm để áp dụng quy tắc này.')
        ) : (
          <>
            {checking
              ? t('Checking group…', 'Đang xác minh nhóm…')
              : t('Group not verified.', 'Chưa xác minh được nhóm.')}{' '}
            {t('Currently using', 'Tạm dùng nhãn')} “{copy.category(data.category)}”.
            {data.filter && t(' Video exceptions are paused.', ' Ngoại lệ video tạm dừng.')}
          </>
        )}
      </small>
      <button
        type="button"
        aria-label={t('Check again', 'Kiểm tra lại')}
        title={t('Check again', 'Kiểm tra lại')}
        disabled={busy || checking}
        onClick={() => setRetry((value) => value + 1)}
      >
        <RefreshCw aria-hidden />
      </button>
    </section>
  )
}
