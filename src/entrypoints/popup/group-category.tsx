import { Select } from '../../ui/select'
import { useEffect, useState, useRef, useLayoutEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { Choices } from '../../insights/rule-fields'
import type { Labels } from '../../insights/labels'
import { samePopupLocation } from '../../insights/popup-rule'
import { insights, type PopupContext } from '../../insights/protocol'

type Props = { data: PopupContext; copy: Labels; busy: boolean }

function defaultLabel(data: PopupContext, copy: Labels) {
  const { t } = copy
  const category = data.inheritedCategory ?? (!data.rule?.category ? data.savedCategory : undefined)
  if (!category) return { option: t('Use default', 'Dùng mặc định') }
  const from = {
    site: t('Site rule', 'Theo trang web'),
    area: t('Section rule', 'Theo khu vực'),
    scope: data.page.scope?.startsWith('group:')
      ? t('Group rule', 'Theo nhóm')
      : data.page.site === 'youtube.com'
        ? t('Channel rule', 'Theo kênh')
        : t('Profile rule', 'Theo hồ sơ'),
    page: t('Page rule', 'Theo trang'),
  }
  const basis = data.inheritedFrom ? from[data.inheritedFrom] : t('Default', 'Mặc định')
  const value = copy.category(category)
  return { basis, value, option: basis + ' (' + value + ')' }
}

export function QuickCategory({
  data,
  copy,
  busy,
  choose,
  dismiss,
}: Props & { choose: (category: string | null) => void; dismiss: (field: HTMLSelectElement) => void }) {
  const { t } = copy
  const selected = data.rule?.category
  const fallback = defaultLabel(data, copy)
  const pending = !!data.group && !data.page.verified
  // Keep the category on its own line. Only the expanded menu needs both
  // pieces of text together, e.g. "Site rule (Wasted)".
  const inherited = !selected ? fallback.value : undefined
  const saved = pending && (selected || inherited)
  const label = saved
    ? t('Saved category', 'Danh mục đã lưu')
    : inherited
      ? t('Category · ', 'Danh mục · ') + fallback.basis
      : t('Category', 'Danh mục')
  const compact = saved ? t('Saved as', 'Đã lưu') : inherited ? fallback.basis : undefined
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLSelectElement>(null)
  const list = useRef<HTMLSelectElement>(null)
  const firstKey = useRef('')
  // Chrome 120 commits a highlighted item even when Escape closes its
  // platform menu. In that renderer use a native listbox inside a popover
  // so that only an explicit click, Space or Enter can apply a change.
  const legacy = () =>
    !CSS.supports('appearance', 'base-select') || matchMedia('(forced-colors: active)').matches
  const options = (menu: boolean) => (
    <>
      <option value="">{menu ? fallback.option : (inherited ?? fallback.option)}</option>
      <Choices copy={copy} settings={data} />
    </>
  )
  useLayoutEffect(() => {
    const node = list.current
    const anchor = trigger.current
    if (!open || !node || !anchor) return
    const box = anchor.getBoundingClientRect()
    const above = box.top > innerHeight - box.bottom
    node.style.left = box.left - 6 + 'px'
    node.style.width = (anchor.closest('.rule-actions')?.clientWidth ?? box.width) + 12 + 'px'
    node.style.maxHeight = Math.max(84, (above ? box.top : innerHeight - box.bottom) - 14) + 'px'
    node.style[above ? 'bottom' : 'top'] = (above ? innerHeight - box.top : box.bottom) + 6 + 'px'
    // With auto dismissal Chrome 120 interprets the opening pointerup on
    // the trigger as an outside click. Blur and Escape dismiss this list.
    node.showPopover()
    node.focus({ preventScroll: true })
    const key = firstKey.current
    firstKey.current = ''
    if (key) {
      const index = Array.from(node.options).findIndex((option) =>
        option.label.toLocaleLowerCase().startsWith(key),
      )
      if (index >= 0) node.selectedIndex = index
    }
    node.selectedOptions[0]?.scrollIntoView({ block: 'nearest' })
    const abort = () => setOpen(false)
    const contrast = matchMedia('(forced-colors:active)')
    contrast.addEventListener('change', abort)
    return () => contrast.removeEventListener('change', abort)
  }, [open])
  function close(commit: boolean) {
    const choice = list.current?.value
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
    if (commit && choice !== undefined && choice !== (selected ?? '')) choose(choice || null)
  }
  return (
    <section className="quick-category" data-valuable={!pending && selected === 'valuable'}>
      <span aria-hidden>{label}</span>
      {compact && (
        <span aria-hidden className="compact-caption">
          {compact}
        </span>
      )}
      <Select
        ref={trigger}
        aria-expanded={legacy() ? open : undefined}
        onMouseDown={(event) => {
          if (!legacy() || event.button !== 0) return
          event.preventDefault()
          setOpen(!open)
        }}
        onClick={(event) => {
          if (legacy() && event.detail === 0) {
            event.preventDefault()
            setOpen(true)
          }
        }}
        aria-label={label}
        title={selected ? copy.category(selected) : fallback.option}
        triggerText={inherited}
        value={selected ?? ''}
        disabled={busy}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          const letter =
            event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && event.key !== ' '
          if (
            legacy() &&
            (letter ||
              [' ', 'Enter', 'F4', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'].includes(
                event.key,
              ))
          ) {
            firstKey.current = letter ? event.key.toLocaleLowerCase() : ''
            event.preventDefault()
            if (!event.repeat) setOpen(true)
            return
          }
          if (
            event.key === 'Escape' &&
            CSS.supports('selector(select:open)') &&
            event.currentTarget.matches(':open')
          ) {
            event.stopPropagation()
            event.preventDefault()
            dismiss(event.currentTarget)
          }
        }}
        onChange={(event) => choose(event.currentTarget.value || null)}
      >
        {options(!legacy())}
      </Select>
      {open && (
        <select
          ref={list}
          className="category-list"
          popover="manual"
          size={Math.min(6, 5 + data.categories.length)}
          aria-label={label}
          defaultValue={selected ?? ''}
          onBlur={() => setOpen(false)}
          onClick={(event) => {
            if (event.target instanceof HTMLOptionElement && !event.target.disabled) close(true)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !['Escape', 'Enter', ' '].includes(event.key)) return
            event.stopPropagation()
            event.preventDefault()
            if (!event.repeat) close(event.key !== 'Escape')
          }}
        >
          {options(true)}
        </select>
      )}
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
            <b>
              {t('Temporarily using', 'Tạm xếp vào')} “{copy.category(data.category)}”
            </b>
            {checking
              ? t('Checking group…', 'Đang xác minh nhóm…')
              : data.rule
                ? t(
                    'The saved rule is on hold until the group is verified.',
                    'Chưa xác minh được nhóm nên quy tắc đã lưu chưa có hiệu lực.',
                  )
                : t('Group not verified.', 'Chưa xác minh được nhóm.')}
          </>
        )}
      </small>
      <button
        type="button"
        aria-label={t('Retry', 'Thử lại')}
        title={t('Check again', 'Kiểm tra lại')}
        disabled={busy || checking}
        onClick={() => setRetry((value) => value + 1)}
      >
        <RefreshCw aria-hidden />
        {t('Retry', 'Thử lại')}
      </button>
    </section>
  )
}
