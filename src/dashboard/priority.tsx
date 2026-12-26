import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  SquareCheck,
  Plus,
  Play,
  Scan,
  Pencil,
  Square,
  SkipForward,
  Trash2,
  ArrowUpRight,
  Link2,
  Unlink,
  Minimize2,
} from 'lucide-react'
import type { Timer } from '../core/contracts'
import { useCountdownTime } from './session-clock'
import { countdown } from './helpers'
import { FocusClock } from './focus-clock'
import { ActionMenu } from '../ui/action-menu'
import { GoalEditor, firstSession, goalDraft, type EditorProps } from './goal-editor'

export function useSession({ state, t, run, draft }: Pick<EditorProps, 'state' | 't' | 'run' | 'draft'>) {
  const { timer, goal } = state
  const hasGoal = !!goal && !goal.done
  const primary = useRef<HTMLButtonElement>(null)
  const editing = !!draft
  const returning = useRef(false)
  useLayoutEffect(() => {
    if (!editing && returning.current) primary.current?.focus({ preventScroll: true })
    returning.current = editing
  }, [editing])
  const [hidden, setHidden] = useState<string | null>(() => (!hasGoal ? (timer?.id ?? null) : null))
  useEffect(() => {
    if (!hasGoal && timer?.phase === 'focus') setHidden(timer.id)
  }, [hasGoal, timer?.id, timer?.phase])
  const focusTimer = useRef(false)
  const [pending, setPending] = useState(false)
  const expanded = timer && timer.id !== hidden && !draft
  async function start() {
    if (!goal || goal.done || pending) return
    focusTimer.current = true
    setPending(true)
    if (await run({ type: 'start', goalId: goal.id, requestId: crypto.randomUUID() })) setHidden(null)
    else focusTimer.current = false
    setPending(false)
  }
  useLayoutEffect(() => {
    if (expanded && focusTimer.current) {
      focusTimer.current = false
      document.querySelector<HTMLElement>('main [role="timer"]')?.focus({ preventScroll: true })
    }
  }, [expanded, pending])
  const label = t(timer?.phase === 'focus' ? 'work' : 'start')
  const startButton = hasGoal && !editing && !expanded && (
    <button
      ref={primary}
      title={goal?.url ? new URL(goal.url).hostname : label}
      aria-label={label}
      className="ad-launch ad-primary"
      disabled={pending}
      onClick={start}
      onKeyDown={(e) => {
        if (e.repeat && e.key === 'Enter') e.preventDefault()
      }}
    >
      <Scan aria-hidden="true" />
    </button>
  )
  return { startButton, primary, pending, expanded, setHidden, start }
}

function MiniClock({ timer }: { timer: Timer }) {
  return countdown(timer, useCountdownTime(timer))
}

export function Priority(props: EditorProps & { session: ReturnType<typeof useSession> }) {
  const { state, t, run, draft, setDraft, session } = props
  const { timer, goal } = state
  const { primary, pending, expanded, setHidden, start } = session
  const [ending, setEnding] = useState(false)
  const length = goal?.text.length ?? 0
  const size = length > (expanded ? 100 : 130) ? 'long' : length > (expanded ? 32 : 65) ? 'medium' : undefined
  const phase = timer && t(timer.startedAt === null ? 'paused' : timer.phase === 'focus' ? 'focus' : 'rest')
  if (expanded && timer) {
    const working = timer.phase === 'focus'
    const finish = t(working ? 'stop' : 'skip')
    const mainGoal = goal && working && !goal.done ? goal : null
    return (
      <section
        className="ad-priority ad-focus"
        onKeyDown={(e) => {
          if (e.repeat && e.key === 'Enter') e.preventDefault()
        }}
      >
        <div className="ad-phase">{working && timer.startedAt !== null ? t('focusAction') : phase}</div>
        <FocusClock timer={timer} />
        {mainGoal && (
          <h1 data-length={size}>
            {mainGoal.url ? (
              <button
                className="ad-open-work"
                disabled={pending}
                title={t('work')}
                aria-label={t('work') + ' · ' + mainGoal.text}
                onClick={start}
              >
                {mainGoal.text}
                <ArrowUpRight aria-hidden="true" />
              </button>
            ) : (
              mainGoal.text
            )}
          </h1>
        )}
        <div className="ad-controls">
          <button
            className="ad-primary"
            onClick={() => run({ type: timer.startedAt === null ? 'resume' : 'pause', timerId: timer.id })}
          >
            {t(timer.startedAt === null ? 'resume' : 'pause')}
          </button>
        </div>
        <button
          className="ad-end"
          title={finish}
          aria-label={finish}
          disabled={ending}
          onClick={async () => {
            setEnding(true)
            await run({ type: working ? 'stop' : 'skip-break', timerId: timer.id })
            setEnding(false)
          }}
        >
          {working ? <Square fill="currentColor" /> : <SkipForward />}
        </button>
        <button
          className="ad-minimize"
          aria-label={t('minimize')}
          title={t('minimize')}
          onClick={() => setHidden(timer.id)}
        >
          <Minimize2 />
        </button>
      </section>
    )
  }
  return (
    <section className="ad-priority">
      {draft || !goal ? (
        <GoalEditor {...props} />
      ) : (
        <>
          <div className="ad-over">{t(goal.done ? 'completed' : 'today')}</div>
          <div className="ad-goal-row">
            <button
              ref={goal.done ? primary : undefined}
              className="ad-check"
              title={t(goal.done ? 'undo' : 'done')}
              aria-label={t(goal.done ? 'undo' : 'done')}
              onClick={() => run({ type: 'goal-done', id: goal.id, done: !goal.done })}
            >
              {goal.done ? <SquareCheck /> : <Square />}
            </button>
            <h1 data-length={size} className={goal.done ? 'ad-done' : ''}>
              <button title={t('edit')} onClick={() => setDraft(goalDraft(state, 'text'))}>
                {goal.text}
              </button>
            </h1>
            <ActionMenu
              key={goal.id}
              label={t('goalMenu')}
              actions={[
                ...(goal.done
                  ? [{ label: t('replace'), icon: Plus, invoke: () => setDraft(goalDraft(state, 'new')) }]
                  : []),
                { label: t('edit'), icon: Pencil, invoke: () => setDraft(goalDraft(state, 'text')) },
                ...(!goal.done
                  ? [
                      {
                        label: t(timer?.phase === 'focus' ? 'work' : 'startSession'),
                        icon: Scan,
                        invoke: start,
                      },
                    ]
                  : []),
                {
                  label: t(goal.url ? 'editLink' : 'addLink'),
                  icon: Link2,
                  invoke: () => setDraft(goalDraft(state, 'link')),
                },
                ...(goal.url
                  ? [
                      {
                        label: t('removeLink'),
                        icon: Unlink,
                        confirm: t('confirmUnlink'),
                        invoke: () => run({ type: 'goal-edit', id: goal.id, text: goal.text, url: '' }),
                      },
                    ]
                  : []),
                {
                  label: t('clear'),
                  icon: Trash2,
                  danger: true,
                  confirm: t('confirmClear'),
                  invoke: () => run({ type: 'goal-clear', id: goal.id }),
                },
              ]}
            />
          </div>
          {!goal.done && firstSession(state) && (
            <button className="ad-mini" disabled={pending} onClick={start}>
              <Play fill="currentColor" aria-hidden />
              {t('begin')} {state.prefs.focusMinutes} {t('minuteUnit')}
            </button>
          )}
        </>
      )}
      {timer && !draft && (
        <button className="ad-mini" onClick={() => setHidden(null)}>
          {phase} · <MiniClock timer={timer} />
        </button>
      )}
    </section>
  )
}
