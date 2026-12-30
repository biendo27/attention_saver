import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pencil, BadgeCheck, Video, VideoOff, ListFilter, Undo2, Link2 } from 'lucide-react'
import type { Language } from '../../core/contracts'
import { insights, type PopupContext, type PopupLocation } from '../../insights/protocol'
import { displayBudgetDelta } from '../../insights/feedback'
import { labels } from '../../insights/labels'
import { ruleKey, valuableSource } from '../../insights/rules'
import { samePopupLocation, unknownSource } from '../../insights/popup-rule'
import type { Rule } from '../../insights/types'
import { RuleFields } from '../../insights/rule-fields'
import { QuickCategory, PendingSource } from './source-category'

function shortcut(data: PopupContext): Rule {
  if (data.rule) return data.rule
  const key = data.selector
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
  const [undo, setUndo] = useState<{ rule: Rule; revision: number; location: PopupLocation }>()
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(0)
  const edit = useRef<HTMLButtonElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  function rememberFocus() {
    const active = document.activeElement
    if (active instanceof HTMLElement && active.matches(':focus-visible') && active.closest('.quick-rule'))
      restoreFocus.current = active.closest('select') ?? active
  }
  useLayoutEffect(() => {
    const previous = restoreFocus.current
    if (!previous || busy) return
    restoreFocus.current = null
    if (document.activeElement !== document.body && document.activeElement !== previous) return
    const target = previous.isConnected
      ? previous
      : (form.current?.querySelector('select') ??
        (previous.closest('form') ? edit.current : actions.current?.querySelector('select')) ??
        edit.current)
    target?.focus()
  }, [busy, draft, picker])
  const [error, setError] = useState<'conflict' | 'limit' | 'failed'>()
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
  const rule = draft?.rule ?? shortcut(data)
  const info = draft?.base ?? data
  const sameLocation = samePopupLocation(info, data)
  const stale = !!draft && (!sameLocation || info.revision !== data.revision || error === 'conflict')
  function cancel() {
    rememberFocus()
    setDraft(undefined)
    setError(undefined)
  }
  async function save(value: Rule, reverting = false) {
    if (stale || busy) return
    rememberFocus()
    setBusy(true)
    setError(undefined)
    try {
      const { page, target, tab, revision } = info
      await insights({ op: 'quick', tab, target, page, revision, rule: value })
      const update = new BroadcastChannel('insights-changed')
      update.postMessage(true)
      update.close()
      const next = await insights({ op: 'popup' }).catch(() => null)
      const previous: Rule = info.rule ?? { ...value, category: null, feed: 'inherit', guard: 'inherit' }
      setUndo(
        !reverting && next && next.revision === info.revision + 1 && samePopupLocation(next, info)
          ? { rule: previous, revision: next.revision, location: next }
          : undefined,
      )
      setData(next)
      setDraft(undefined)
    } catch (e) {
      if (e instanceof Error && e.message === 'Conflict') {
        setError(draft ? 'conflict' : 'failed')
        setData(await insights({ op: 'popup' }).catch(() => null))
      } else setError(e instanceof Error && e.message === 'Rule limit' ? 'limit' : 'failed')
    } finally {
      setBusy(false)
    }
  }
  const pending = !!info.target && !info.page.verified
  const current = sameLocation ? data : info
  const category = pending ? current.savedCategory : current.category
  const description = copy.describe(rule)
  const title = info.sourceName || description.title
  const facebook = info.page.site === 'facebook.com'
  const scoped = facebook && info.page.verified && (rule.kind === 'scope' || rule.kind === 'page')
  const exact = rule.kind === 'page'
  const uncertain = unknownSource(info)
  const group = (info.target?.scope ?? info.page.scope)?.startsWith('group:')
  const scopeLabel = exact
    ? t('This page only', 'Chỉ trang này')
    : group
      ? t('Facebook group', 'Nhóm Facebook')
      : t('Facebook Page or profile', 'Trang hoặc hồ sơ Facebook')
  const allow = info.guard === 'off'
  const showFeed = info.feed === 'off'
  const byCategory = rule.guard === 'inherit' && valuableSource(rule) && allow
  const videoHint = byCategory
    ? t('Videos are allowed by the selected category.', 'Danh mục đã chọn cho phép xem video.')
    : undefined
  const restore =
    undo?.revision === data.revision && samePopupLocation(undo.location, data) ? undo.rule : null
  const daily = data.daily
  const overLimit = daily && displayBudgetDelta(daily.used, daily.limit) > 0
  const totalLabel = t('Wasted today across all sites', 'Lãng phí hôm nay trên mọi trang')
  const badge = (
    <span className="source-category" data-valuable={category === 'valuable'}>
      {info.target && category && !current.rule?.category && t('Inherited · ', 'Kế thừa · ')}
      {category ? copy.category(category) : t('Inherit', 'Kế thừa')}
    </span>
  )
  return (
    <section className="quick-rule" aria-busy={busy}>
      <section className="rule-card">
        <small className="source-kind">
          {pending ? <Link2 aria-hidden /> : info.page.verified && <BadgeCheck aria-hidden />}
          {uncertain
            ? t('Source not verified', 'Chưa xác minh được nguồn')
            : pending && current.rule
              ? exact
                ? t('Saved page rule', 'Quy tắc trang đã lưu')
                : group
                  ? t('Saved group rule', 'Quy tắc nhóm đã lưu')
                  : t('Saved source rule', 'Quy tắc nguồn đã lưu')
              : scoped || pending
                ? scopeLabel
                : description.detail}
          {(draft || uncertain) && badge}
        </small>
        <strong dir="auto" className="source-title" data-compact={!draft} title={title}>
          {title}
        </strong>
        {uncertain ? (
          <small role="status">
            {t(
              'Open the group, Page or profile directly. Its video exception is paused here.',
              'Mở trực tiếp nhóm, Trang hoặc hồ sơ. Ngoại lệ video tạm dừng tại đây.',
            )}
          </small>
        ) : !draft ? (
          <>
            <div ref={actions} className="rule-actions">
              <QuickCategory
                key={[picker, info.tab, info.revision, ruleKey(rule)].join('|')}
                data={current}
                copy={copy}
                busy={busy}
                choose={(category) => {
                  restoreFocus.current = actions.current?.querySelector('select') ?? null
                  void save({ ...rule, category })
                }}
                dismiss={(field) => {
                  restoreFocus.current = field
                  setPicker((id) => id + 1)
                }}
              />
              <button
                disabled={busy}
                ref={edit}
                aria-label={t('Edit rule', 'Sửa quy tắc')}
                title={t('Edit rule', 'Sửa quy tắc')}
                onClick={() => {
                  rememberFocus()
                  setError(undefined)
                  setDraft({ base: data, rule })
                }}
              >
                <Pencil aria-hidden />
              </button>
              {restore && (
                <button
                  className="undo-rule"
                  disabled={busy}
                  title={t('Undo the last change before closing', 'Hoàn tác lần sửa cuối trước khi đóng')}
                  aria-label={t('Undo', 'Hoàn tác')}
                  onClick={() => save(restore, true)}
                >
                  <Undo2 aria-hidden />
                  {t('Undo', 'Hoàn tác')}
                </button>
              )}
            </div>
            {pending && <PendingSource data={info} copy={copy} busy={busy} onVerified={setData} />}
            {scoped && (
              <section className="source-controls">
                {info.filter ? (
                  <>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={allow}
                      aria-label={t('Allow videos', 'Cho phép video')}
                      title={videoHint}
                      aria-description={videoHint}
                      disabled={busy}
                      onClick={() => save({ ...rule, guard: allow ? 'on' : 'off' })}
                    >
                      {allow ? <Video aria-hidden /> : <VideoOff aria-hidden />}
                      {t('Allow videos', 'Cho phép video')}
                      {byCategory && <span className="by-category">{t('Auto', 'Tự động')}</span>}
                      <span className="toggle" aria-hidden />
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showFeed}
                      aria-label={t('Show full feed', 'Hiện toàn bộ bảng tin')}
                      disabled={busy}
                      onClick={() => save({ ...rule, feed: showFeed ? 'on' : 'off' })}
                    >
                      <ListFilter aria-hidden />
                      {t('Show full feed', 'Hiện toàn bộ bảng tin')}
                      <span className="toggle" aria-hidden />
                    </button>
                  </>
                ) : (
                  <small>
                    {t(
                      'Facebook filtering is off. Videos are allowed.',
                      'Đã tắt lọc Facebook. Video được phép phát.',
                    )}
                  </small>
                )}
                <small role="status">
                  {exact
                    ? t('Only on this page', 'Chỉ trang này')
                    : group
                      ? t('Only in this group', 'Chỉ trong nhóm này')
                      : t('Only on this source', 'Chỉ tại nguồn này')}
                  {info.filter &&
                    rule.guard !== 'inherit' &&
                    (allow
                      ? t(' · Videos allowed', ' · Đã mở video')
                      : t(' · Videos blocked', ' · Đã khóa video'))}
                </small>
              </section>
            )}
          </>
        ) : (
          <form
            ref={form}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && !e.defaultPrevented && !busy) {
                e.preventDefault()
                e.stopPropagation()
                if (e.repeat) return
                const open =
                  CSS.supports('selector(select:open)') &&
                  e.currentTarget.querySelector<HTMLSelectElement>('select:open')
                if (open) {
                  // The native toolbar closes on an unhandled Escape. Remount
                  // the controlled fields to dismiss only the picker.
                  restoreFocus.current = open
                  setPicker((id) => id + 1)
                } else cancel()
              }
            }}
            onSubmit={(e) => {
              e.preventDefault()
              void save(draft.rule)
            }}
          >
            <RuleFields
              key={picker}
              inlineControls
              categoryOnly={pending}
              disabled={busy}
              rule={draft.rule}
              copy={labels(language, info)}
              settings={info}
              onChange={(value) => setDraft({ ...draft, rule: value })}
            />
            <small>
              {pending
                ? t(
                    'This rule applies once the source is verified.',
                    'Quy tắc có hiệu lực khi xác minh được nguồn.',
                  )
                : t(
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
        <span className="visually-hidden" aria-live="polite">
          {restore && t('Rule saved', 'Đã lưu quy tắc')}
        </span>
      </section>
      {!draft && daily && (
        <section className="daily-usage">
          <small>
            {totalLabel}
            {overLimit && (
              <span className="over-budget" title={copy.balance(daily.used, daily.limit)}>
                {t('Over limit', 'Đã vượt')}
              </span>
            )}
          </small>
          <small>
            <progress
              aria-label={totalLabel}
              aria-valuetext={copy.balance(daily.used, daily.limit)}
              value={Math.min(daily.used, daily.limit)}
              max={daily.limit}
              data-warning={daily.used * 100 >= daily.limit * daily.warning}
            />
            <b>
              <span>{copy.time(daily.used)}</span> / <span>{copy.time(daily.limit)}</span>
            </b>
          </small>
        </section>
      )}
      {stale && !busy ? (
        <p role="alert">
          {t(
            'The page or settings changed. Cancel to load the latest rule.',
            'Trang hoặc cài đặt đã thay đổi. Nhấn Hủy để tải quy tắc mới nhất.',
          )}
        </p>
      ) : (
        error && (
          <p role="alert">
            {error === 'limit'
              ? t(
                  'Rule list full. Remove a rule in Insights › Settings › Rules.',
                  'Danh sách đã đầy. Xóa bớt quy tắc trong Thống kê › Cài đặt › Quy tắc.',
                )
              : t('Check the rule or reopen this popup.', 'Kiểm tra quy tắc hoặc mở lại cửa sổ này.')}
          </p>
        )
      )}
    </section>
  )
}
