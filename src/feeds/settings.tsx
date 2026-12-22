import { useEffect, useRef, useState } from 'react'
import { ChevronRight, LockKeyhole } from 'lucide-react'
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
    window.addEventListener('blur', cancel)
    const remaining = until - Date.now()
    const wake = remaining > 0 ? window.setTimeout(() => tick(Date.now()), remaining + 10) : 0
    return () => {
      window.clearTimeout(timer.current)
      window.clearTimeout(wake)
      window.removeEventListener('blur', cancel)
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
  const [selected, select] = useState(sites[0])
  const detail = useRef<HTMLFieldSetElement>(null)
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

  const prefs = state.sites[selected.id]
  const save = (patch: Partial<SitePreference>) =>
    apply(selected.id, () => dispatch({ type: 'site', siteId: selected.id, patch }))
  return (
    <div className="af-settings">
      <div className="af-catalog">
        <p>{m.help[l]}</p>
        {sites.map((site, i) => (
          <div className="af-site" key={site.id} style={{ order: i + 1 }}>
            <button
              type="button"
              aria-pressed={selected.id === site.id}
              aria-controls="af-current"
              onClick={(event) => {
                select(site)
                if (!event.detail) {
                  requestAnimationFrame(() => detail.current?.querySelector('input')?.focus())
                }
              }}
            >
              {site.name}
              <ChevronRight aria-hidden />
            </button>
            <input
              type="checkbox"
              role="switch"
              aria-label={site.name}
              checked={state.sites[site.id].enabled}
              disabled={busy === site.id}
              onChange={(e) => {
                const on = e.target.checked
                select(site)
                void apply(site.id, () => toggleSite(site.id, on))
              }}
            />
            {failed === site.id && <p role="alert">{m.error[l]}</p>}
          </div>
        ))}
      </div>
      <fieldset
        ref={detail}
        className="af-detail"
        id="af-current"
        style={{ order: sites.indexOf(selected) + 1 }}
      >
        <legend>
          {m.hide[l]} {selected.name}
        </legend>
        <div className="af-regions">
          {selected.regions.map((r) => (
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
        <div className="af-row af-theme">
          <label>
            {m.theme[l]}
            <select value={prefs.theme} onChange={(e) => save({ theme: e.target.value as SiteTheme })}>
              {(['system', 'light', 'dark'] as const).map((k) => (
                <option value={k} key={k}>
                  {m[k][l]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {prefs.enabled && (
          <div className="af-row af-pause">
            <Pause key={selected.id} prefs={prefs} save={save} state={state} />
          </div>
        )}
        {selected.id === 'facebook' && (
          <p className="af-note">
            <LockKeyhole aria-hidden />
            {m.video[l]}
          </p>
        )}
      </fieldset>
      <Collections language={l} quotes={state.quotes} dispatch={dispatch} />
    </div>
  )
}
