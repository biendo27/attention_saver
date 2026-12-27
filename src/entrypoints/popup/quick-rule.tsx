import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pencil, Check, BadgeCheck, Video, VideoOff, ListFilter, Undo2, Link2 } from 'lucide-react'
import type { Language } from '../../core/contracts'
import { insights, type PopupContext, type PopupLocation } from '../../insights/protocol'
import { labels } from '../../insights/labels'
import { valuableSource } from '../../insights/rules'
import { samePopupLocation, unknownSource } from '../../insights/popup-rule'
import type { Rule } from '../../insights/types'
import { RuleFields } from '../../insights/rule-fields'
import { GroupCategory, PendingGroup } from './group-category'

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
  const form = useRef<HTMLFormElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  function rememberFocus() {
    const active = document.activeElement
    if (active instanceof HTMLElement && active.matches(':focus-visible') && active.closest('.quick-rule'))
      restoreFocus.current = active
  }
  useLayoutEffect(() => {
    const previous = restoreFocus.current
    if (!previous || busy) return
    restoreFocus.current = null
    if (document.activeElement !== document.body && document.activeElement !== previous) return
    const target = previous.isConnected ? previous : (form.current?.querySelector('select') ?? edit.current)
    target?.focus()
  }, [busy, draft, picker])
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
      const { page, group, tab, revision } = info
      await insights({ op: 'quick', tab, group, page, revision, rule: value })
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
      } else setError('failed')
    } finally {
      setBusy(false)
    }
  }
  const pending = !!info.group && !info.page.verified
  const current = sameLocation ? data : info
  const category = pending ? current.savedCategory : current.category
  const explicit = current.rule?.category === 'valuable'
  const showBadge = info.group ? !explicit && current.rule?.category !== 'wasted' : !explicit
  const facebook = info.page.site === 'facebook.com'
  const scoped = facebook && info.page.verified && (rule.kind === 'scope' || rule.kind === 'page')
  const exact = rule.kind === 'page'
  const uncertain = unknownSource(info)
  const group = !!info.group || info.page.scope?.startsWith('group:')
  const scopeLabel = exact
    ? t('This page only', 'Chỉ trang này')
    : group
      ? t('Facebook group', 'Nhóm Facebook')
      : t('Facebook page or profile', 'Trang Facebook hoặc cá nhân')
  const allow = info.guard === 'off'
  const showFeed = info.feed === 'off'
  const byCategory = rule.guard === 'inherit' && valuableSource(rule) && allow
  const restore =
    undo?.revision === data.revision && samePopupLocation(undo.location, data) ? undo.rule : null
  const badge = (
    <span className="source-category" data-valuable={category === 'valuable'}>
      {info.group && category && !current.rule?.category && t('Inherited · ', 'Kế thừa · ')}
      {category ? copy.category(category) : t('Inherit', 'Kế thừa')}
    </span>
  )
  return (
    <section className="quick-rule" aria-busy={busy}>
      {scoped || pending ? (
        <>
          <small className="source-kind">
            {pending ? <Link2 aria-hidden /> : <BadgeCheck aria-hidden />}
            {pending && current.rule
              ? exact
                ? t('Saved page rule', 'Quy tắc trang đã lưu')
                : t('Saved group rule', 'Quy tắc nhóm đã lưu')
              : scopeLabel}
            {(showBadge || draft) && badge}
          </small>
          <strong
            className="source-title"
            data-compact={!!info.sourceName && !draft}
            title={[info.sourceName, copy.selector(rule)].filter(Boolean).join(' · ')}
          >
            {pending
              ? '/groups/' + info.group
              : info.sourceName || (exact ? rule.value : rule.value.split(':')[1])}
          </strong>
        </>
      ) : (
        <>
          <small>
            {uncertain ? t('Source not verified', 'Chưa xác minh được nguồn') : copy.kind(rule.kind)}
          </small>
          <strong>{copy.selector(rule)}</strong>
          <small>{copy.category(info.category)}</small>
        </>
      )}
      {uncertain ? (
        <small role="status">
          {t(
            'Open the group or profile directly. Its video exception is paused here.',
            'Mở trực tiếp nhóm hoặc trang cá nhân. Ngoại lệ video tạm dừng tại đây.',
          )}
        </small>
      ) : !draft ? (
        <>
          <div className="rule-actions">
            {info.group ? (
              <GroupCategory
                data={current}
                copy={copy}
                busy={busy}
                choose={(category) => save({ ...rule, category })}
              />
            ) : !explicit ? (
              <button disabled={busy} onClick={() => save({ ...rule, category: 'valuable' })}>
                <Check aria-hidden />
                {busy ? t('Saving…', 'Đang lưu…') : t('Mark valuable', 'Đánh dấu hữu ích')}
              </button>
            ) : scoped ? (
              badge
            ) : null}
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
              {info.group
                ? !restore && <span>{t('Edit', 'Sửa')}</span>
                : explicit && t('Edit rule', 'Sửa quy tắc')}
            </button>
            {restore && (
              <button
                disabled={busy}
                title={t('Undo', 'Hoàn tác')}
                aria-label={t('Undo', 'Hoàn tác')}
                onClick={() => save(restore, true)}
              >
                <Undo2 aria-hidden />
              </button>
            )}
          </div>
          {pending && <PendingGroup data={info} copy={copy} busy={busy} onVerified={setData} />}
          {scoped && (
            <section className="source-controls">
              {info.filter ? (
                <>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allow}
                    aria-label={t('Allow videos', 'Cho phép video')}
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
                    aria-label={t('Show full feed', 'Hiện đủ bảng tin')}
                    disabled={busy}
                    onClick={() => save({ ...rule, feed: showFeed ? 'on' : 'off' })}
                  >
                    <ListFilter aria-hidden />
                    {t('Show full feed', 'Hiện đủ bảng tin')}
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
                  (byCategory
                    ? t(' · Set by category', ' · Theo nhãn đã chọn')
                    : rule.guard !== 'inherit'
                      ? allow
                        ? t(' · Videos allowed', ' · Đã mở video')
                        : t(' · Videos blocked', ' · Đã khóa video')
                      : '')}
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
                  'This rule applies once the group is verified.',
                  'Quy tắc có hiệu lực khi xác minh được nhóm.',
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
      {!draft && data.daily && (
        <section className="daily-usage">
          <small>
            {t('Wasted today', 'Lãng phí hôm nay')}
            <b>
              {copy.time(data.daily.used)} / {copy.time(data.daily.limit)}
            </b>
          </small>
          <progress
            aria-label={t('Daily budget used', 'Hạn mức đã dùng')}
            value={Math.min(data.daily.used, data.daily.limit)}
            max={data.daily.limit}
            data-warning={data.daily.used * 100 >= data.daily.limit * data.daily.warning}
          />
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
            {t('Check the rule or reopen this popup.', 'Kiểm tra quy tắc hoặc mở lại cửa sổ này.')}
          </p>
        )
      )}
    </section>
  )
}
