import { useState, type KeyboardEvent } from 'react'
import { Link2 } from 'lucide-react'
import type { AppState } from '../core/contracts'
import { safeUrl, type Commands } from './helpers'

export function firstSession(state: AppState) {
  return !state.timer && !state.lastStartId && !Object.values(state.focusMs).some(Boolean)
}

export function goalDraft({ day, goal }: AppState, mode: 'new' | 'text' | 'link', text = '') {
  return {
    mode,
    day,
    expectedId: goal?.id ?? null,
    text: mode === 'new' ? text : (goal?.text ?? ''),
    url: mode === 'new' ? '' : (goal?.url ?? ''),
  }
}
type Draft = ReturnType<typeof goalDraft>
export type EditorProps = Commands & {
  state: AppState
  draft: Draft | null
  setDraft: (draft: Draft | null) => void
}

export function GoalEditor({ state, draft, setDraft, t, run }: EditorProps) {
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(false)
  const current = draft ?? goalDraft(state, 'new')
  const { mode, day, expectedId, text, url } = current
  const link = mode === 'link'
  const stale = day !== state.day || expectedId !== (state.goal?.id ?? null)
  const error = stale ? 'expired' : text.length > 200 ? 'shorten' : link && invalid ? 'invalid' : null

  function onKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    if (event.key === 'Escape' && !busy) {
      setDraft(null)
      event.currentTarget.blur()
      return
    }
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (!event.repeat) void save()
  }

  async function save() {
    if (busy || stale || !text.trim() || text.length > 200) return
    const workUrl = url.trim()
    if (workUrl && !safeUrl(workUrl)) {
      setInvalid(true)
      return
    }
    setBusy(true)
    const value = { text: text.trim(), url: workUrl }
    const saved = await run(
      mode === 'new' || !expectedId
        ? { type: 'goal', day, expectedId, ...value }
        : { type: 'goal-edit', id: expectedId, ...value },
    )
    if (saved) setDraft(null)
    setBusy(false)
  }

  const hint = draft && firstSession(state)
  const field = {
    id: 'ad-goal',
    autoFocus: !!draft,
    readOnly: busy,
    'aria-invalid': !!error,
    'aria-describedby': error ? 'ad-goal-error' : hint ? 'ad-save-hint' : undefined,
    onKeyDown,
  }
  return (
    <div className="ad-editor">
      <label htmlFor={field.id}>{t(link ? 'url' : 'prompt')}</label>
      {link ? (
        <div className="ad-url">
          <Link2 />
          <input
            {...field}
            type="url"
            maxLength={2048}
            placeholder="https://…"
            value={url}
            onChange={(e) => {
              setDraft({ ...current, url: e.target.value })
              setInvalid(false)
            }}
          />
        </div>
      ) : (
        <textarea
          {...field}
          rows={1}
          maxLength={200}
          value={text}
          onChange={(e) => setDraft({ ...current, text: e.target.value.replace(/[\r\n]+/g, ' ') })}
        />
      )}
      {draft && (
        <div className="ad-row ad-save-goal">
          {hint && <span id="ad-save-hint">{t('enterSave')}</span>}
          <button
            className="ad-mini"
            disabled={busy || stale || !text.trim() || text.length > 200}
            onClick={save}
          >
            {t('saveGoal')}
          </button>
        </div>
      )}
      {error && (
        <small className="ad-warning" role="alert" id="ad-goal-error">
          {t(error)}
        </small>
      )}
    </div>
  )
}
