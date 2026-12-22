import { useEffect, useRef, useState } from 'react'
import type { DashboardProps, Preferences } from '../core/contracts'
import type { Commands } from './helpers'
import { CityPicker } from './weather'

type Props = Commands & Pick<DashboardProps, 'findCities'> & { prefs: Preferences }
type Field = 'name' | 'focusMinutes' | 'breakMinutes'

function PreferenceField({ field, prefs, t, run }: Omit<Props, 'findCities'> & { field: Field }) {
  const max = field === 'focusMinutes' ? 180 : 60
  const number = field !== 'name'
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? String(prefs[field])
  const [invalid, setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const flush = () => input.current?.blur()
    const hide = () => {
      if (document.hidden) flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])

  async function save() {
    if (draft === null) return
    const next = number ? Number(value) : value.trim()
    if (typeof next === 'number' && (!Number.isInteger(next) || next < 1 || next > max)) {
      setInvalid(true)
      return
    }
    if (next === prefs[field] || (await run({ type: 'preferences', patch: { [field]: next } })))
      setDraft((current) => (current === draft ? null : current))
  }
  return (
    <label className="ad-pref">
      {t(field)}
      <input
        ref={input}
        name={field}
        type={number ? 'number' : 'text'}
        maxLength={number ? undefined : 60}
        min={number ? 1 : undefined}
        max={number ? max : undefined}
        aria-invalid={invalid}
        value={value}
        onBlur={save}
        onChange={(e) => {
          setDraft(e.target.value)
          setInvalid(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault()
            e.currentTarget.blur()
          }
        }}
      />
      {invalid && (
        <small role="alert">
          {t('minutesError')} {max}.
        </small>
      )}
    </label>
  )
}

export function Settings({ prefs, findCities, t, run }: Props) {
  return (
    <>
      <PreferenceField field="name" {...{ prefs, t, run }} />
      <div className="ad-times">
        {(['focusMinutes', 'breakMinutes'] as const).map((field) => (
          <PreferenceField key={field} field={field} {...{ prefs, t, run }} />
        ))}
      </div>
      <div className="ad-toggles">
        {(['showClock', 'clock24', 'showGreeting', 'showPhoto', 'showQuote', 'showWeather'] as const).map(
          (key) =>
            (key !== 'clock24' || prefs.showClock) && (
              <label className="ad-switch" key={key}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => run({ type: 'preferences', patch: { [key]: !prefs[key] } })}
                />
                {t(key)}
              </label>
            ),
        )}
      </div>
      {(prefs.showWeather || prefs.city) && <WeatherOptions {...{ prefs, findCities, t, run }} />}
    </>
  )
}

export function WeatherOptions({ prefs, findCities, t, run, close }: Props & { close?: () => void }) {
  return (
    <div className="ad-location">
      <div className="ad-line ad-units">
        {close ? (
          <label className="ad-switch">
            <input
              type="checkbox"
              aria-label={t('showWeather')}
              checked={prefs.showWeather}
              onChange={async (e) => {
                const showWeather = e.target.checked
                if ((await run({ type: 'preferences', patch: { showWeather } })) && !showWeather) close()
              }}
            />
            {t('showOnTab')}
          </label>
        ) : (
          <h3>{t('showWeather')}</h3>
        )}
        <select
          aria-label={t('temperatureUnit')}
          value={prefs.celsius ? 'C' : 'F'}
          onChange={(e) => run({ type: 'preferences', patch: { celsius: e.target.value === 'C' } })}
        >
          <option value="C">°C</option>
          <option value="F">°F</option>
        </select>
      </div>
      <CityPicker {...{ t, run, findCities, city: prefs.city }} />
    </div>
  )
}
