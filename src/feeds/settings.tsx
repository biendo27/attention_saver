import { useEffect, useRef, useState } from 'react'
import type { FeedSettingsProps, SitePreference, SiteTheme } from '../core/contracts'
import { sites } from './catalog'
import { messages as m } from './labels'
import { Collections } from './collections'
import './settings.css'

function Pause({
  prefs,
  save,
  state: { language: l },
}: Pick<FeedSettingsProps, 'state'> & {
  prefs: SitePreference
  save: (patch: Partial<SitePreference>) => void
}) {
  const [minutes, setMinutes] = useState(5)
  const [holding, setHolding] = useState(false)
  const timer = useRef(0)
  const [, tick] = useState(0)
  const until = prefs.snoozedUntil
  function cancel() {
    window.clearTimeout(timer.current)
    timer.current = 0
    setHolding(false)
  }
  useEffect(() => {
    const remaining = until - Date.now()
    const wake = remaining > 0 ? window.setTimeout(() => tick(Date.now()), remaining + 10) : 0
    return () => {
      window.clearTimeout(timer.current)
      window.clearTimeout(wake)
    }
  }, [until])
  function start() {
    if (timer.current) return
    setHolding(true)
    timer.current = window.setTimeout(() => {
      cancel()
      save({ snoozedUntil: Date.now() + minutes * 60000 })
    }, 1200)
  }
  return until > Date.now() ? (
    <>
      <span>
        {m.until[l]} {new Date(until).toLocaleTimeString(l, { hour: '2-digit', minute: '2-digit' })}
      </span>
      {/* The pointer-up from a long hold must not click the replacement button. */}
      <button key="resume" type="button" onClick={() => save({ snoozedUntil: 0 })}>
        {m.resume[l]}
      </button>
    </>
  ) : (
    <>
      <select aria-label={m.duration[l]} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
        {[5, 15, 30, 60].map((n) => (
          <option key={n} value={n}>
            {n} {m.minute[l]}
          </option>
        ))}
      </select>
      <button
        type="button"
        className={holding ? 'af-holding' : ''}
        onPointerDown={(e) => {
          if (e.button === 0 && e.isPrimary) start()
        }}
        onKeyDown={(e) => {
          if (!e.repeat && [' ', 'Enter'].includes(e.key)) {
            e.preventDefault()
            start()
          }
        }}
        onPointerCancel={cancel}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onKeyUp={cancel}
        onBlur={cancel}
      >
        {m.snooze[l]}
      </button>
    </>
  )
}

export function FeedSettings({ state, dispatch, toggleSite }: FeedSettingsProps) {
  const l = state.language
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState('')
  async function apply(id: string, change: () => Promise<void>) {
    setFailed('')
    setBusy(id)
    try {
      await change()
    } catch {
      setFailed(id)
    } finally {
      setBusy('')
    }
  }

  return (
    <div className="af-settings">
      <p>{m.help[l]}</p>
      {sites.map(({ id, name, regions }) => {
        const prefs = state.sites[id]
        const save = (patch: Partial<SitePreference>) =>
          apply(id, () => dispatch({ type: 'site', siteId: id, patch }))
        return (
          <div key={id} className="af-site">
            <input
              type="checkbox"
              role="switch"
              aria-label={name}
              checked={prefs.enabled}
              disabled={busy === id}
              onChange={(e) => {
                const on = e.target.checked
                void apply(id, () => toggleSite(id, on))
              }}
            />
            <details>
              <summary>{name}</summary>
              <fieldset>
                <legend>{m.hide[l]}</legend>
                <div className="af-regions">
                  {regions.map((r) => (
                    <label key={r.id}>
                      <input
                        type="checkbox"
                        checked={prefs.regions[r.id] ?? r.defaultOn}
                        onChange={(e) => save({ regions: { [r.id]: e.target.checked } })}
                      />
                      {r.label[l]}
                    </label>
                  ))}
                </div>
                <div className="af-row">
                  <label>
                    {m.theme[l]}
                    <select
                      value={prefs.theme}
                      onChange={(e) => save({ theme: e.target.value as SiteTheme })}
                    >
                      {(['system', 'light', 'dark'] as const).map((k) => (
                        <option value={k} key={k}>
                          {m[k][l]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {prefs.enabled && <Pause prefs={prefs} save={save} state={state} />}
                </div>
                {id === 'facebook' && <p>{m.video[l]}</p>}
              </fieldset>
            </details>
            {failed === id && <p role="alert">{m.error[l]}</p>}
          </div>
        )
      })}
      <Collections language={l} quotes={state.quotes} dispatch={dispatch} />
    </div>
  )
}
