import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  Circle,
  Pencil,
  Play,
  Pause,
  Square,
  SkipForward,
  Trash2,
  ArrowUpRight,
  ArrowRight,
  Link2,
  ChevronDown,
} from 'lucide-react'
import type { AppState, Goal } from '../core/contracts'
import { countdown, elapsed, safeUrl, type Commands } from './helpers'

type Draft = { day: string; expectedId: string | null; text: string; url: string }
type Props = Commands & { state: AppState; now: number }

export function Priority({ state: { timer, goal, day }, now, t, run }: Props) {
  const [draft, setDraft] = useState<Draft | null>(() =>
    location.hash === '#goal' && (!goal || goal.done)
      ? { day, expectedId: goal?.id ?? null, text: '', url: '' }
      : null,
  )
  const hasGoal = !!goal && !goal.done
  const primary = useRef<HTMLButtonElement>(null)
  const editing = !!draft
  const returning = useRef(false)
  useEffect(() => {
    if (!editing && returning.current) primary.current?.focus({ preventScroll: true })
    returning.current = editing
  }, [editing])
  const [hidden, setHidden] = useState<string | null>(() => (!hasGoal ? (timer?.id ?? null) : null))
  useEffect(() => {
    if (!hasGoal && timer?.phase === 'focus') setHidden(timer.id)
  }, [hasGoal, timer?.id, timer?.phase])
  const [pending, setPending] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const expanded = timer && timer.id !== hidden && !draft
  const length = goal?.text.length ?? 0
  const size = length > 130 ? 'long' : length > 65 ? 'medium' : undefined
  function edit(source: Goal | null) {
    setInvalid(false)
    setDraft({ day, expectedId: goal?.id ?? null, text: source?.text ?? '', url: source?.url ?? '' })
  }
  async function start() {
    if (!goal || goal.done) return
    setPending(true)
    if (await run({ type: 'start', goalId: goal.id, requestId: crypto.randomUUID() })) setHidden(null)
    setPending(false)
  }
  const startButton = (
    <button ref={primary} className="ad-primary" disabled={pending} onClick={start}>
      {t(timer?.phase === 'focus' ? 'work' : 'start')}
      <ArrowRight />
    </button>
  )
  const clock = timer && countdown(timer, now)
  if (expanded) {
    const progress = 1 - (timer.remainingMs - elapsed(timer, now)) / timer.durationMs
    return (
      <section className="ad-priority ad-focus">
        <div className="ad-over">{t(timer.phase === 'focus' ? 'focus' : 'rest')}</div>
        {goal && timer.phase === 'focus' && <h1 data-length={size}>{goal.text}</h1>}
        <div className="ad-counter" role="timer">
          {clock}
        </div>
        <div className="ad-track" aria-hidden="true">
          <span style={{ transform: 'scaleX(' + progress + ')' }} />
        </div>
        <div className="ad-row ad-controls">
          {timer.phase === 'focus' && goal?.url && !goal.done && (
            <button className="ad-primary" disabled={pending} onClick={start}>
              <ArrowUpRight />
              {t('work')}
            </button>
          )}
          <button
            className={timer.phase === 'focus' && goal?.url && !goal.done ? undefined : 'ad-primary'}
            onClick={() => run({ type: timer.startedAt === null ? 'resume' : 'pause', timerId: timer.id })}
          >
            {timer.startedAt === null ? <Play /> : <Pause />}
            {t(timer.startedAt === null ? 'resume' : 'pause')}
          </button>
          {timer.phase === 'focus' ? (
            <button onClick={() => run({ type: 'stop', timerId: timer.id })}>
              <Square />
              {t('stop')}
            </button>
          ) : (
            <button onClick={() => run({ type: 'skip-break', timerId: timer.id })}>
              <SkipForward />
              {t('skip')}
            </button>
          )}
        </div>
        <button className="ad-minimize" onClick={() => setHidden(timer.id)}>
          <ChevronDown />
          {t('minimize')}
        </button>
      </section>
    )
  }
  const stale = draft && (draft.day !== day || draft.expectedId !== (goal?.id ?? null))
  return (
    <section className="ad-priority">
      <div className="ad-over">{t(!draft && goal?.done ? 'completed' : 'one')}</div>
      {draft ? (
        <form
          className="ad-editor"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDraft(null)
          }}
          onSubmit={async (e) => {
            e.preventDefault()
            if (stale || pending || !draft.text.trim()) return
            const url = draft.url.trim()
            if (url && !safeUrl(url)) {
              setInvalid(true)
              return
            }
            setPending(true)
            if (await run({ type: 'goal', ...draft, text: draft.text.trim(), url })) setDraft(null)
            setPending(false)
          }}
        >
          <textarea
            autoFocus
            aria-label={t('prompt')}
            placeholder={t('prompt')}
            required
            rows={1}
            maxLength={200}
            value={draft.text}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          />
          <div className="ad-url">
            <Link2 />
            <input
              type="url"
              aria-describedby="ad-goal-hint"
              aria-invalid={invalid}
              maxLength={2048}
              aria-label={t('url')}
              placeholder={t('url')}
              value={draft.url}
              onChange={(e) => {
                setDraft({ ...draft, url: e.target.value })
                setInvalid(false)
              }}
            />
          </div>
          <small id="ad-goal-hint" role="status" className={stale || invalid ? 'ad-warning' : undefined}>
            {t(stale ? 'expired' : invalid ? 'invalid' : 'reset')}
          </small>
          <div className="ad-row">
            <button type="button" onClick={() => setDraft(null)} disabled={pending}>
              {t('cancel')}
            </button>
            <button className="ad-primary" disabled={!!stale || pending || !draft.text.trim()}>
              {t('save')}
            </button>
          </div>
        </form>
      ) : goal ? (
        <>
          <h1 data-length={size} className={goal.done ? 'ad-done' : ''}>
            <button title={t('edit')} onClick={() => edit(goal)}>
              {goal.text}
            </button>
          </h1>
          {goal.done ? (
            <button ref={primary} className="ad-primary" onClick={() => edit(null)}>
              {t('replace')}
            </button>
          ) : (
            startButton
          )}
          <div className="ad-actions ad-row">
            <button
              title={t(goal.done ? 'undo' : 'done')}
              aria-label={t(goal.done ? 'undo' : 'done')}
              onClick={() => run({ type: 'goal-done', id: goal.id, done: !goal.done })}
            >
              {goal.done ? <CheckCircle2 /> : <Circle />}
            </button>
            <button title={t('edit')} aria-label={t('edit')} onClick={() => edit(goal)}>
              <Pencil />
            </button>
            <button
              className="ad-clear"
              title={t('clear')}
              aria-label={t('clear')}
              onClick={() => run({ type: 'goal-clear', id: goal.id })}
            >
              <Trash2 />
            </button>
          </div>
        </>
      ) : (
        <h1 className="ad-empty">
          <button ref={primary} className="ad-prompt" onClick={() => edit(null)}>
            {t('prompt')}
            <span aria-hidden="true">
              <Pencil />
            </span>
          </button>
        </h1>
      )}
      {timer && !draft && (
        <button className="ad-mini" onClick={() => setHidden(null)}>
          {t(timer.phase === 'focus' ? 'focus' : 'rest')} · {clock}
        </button>
      )}
    </section>
  )
}
