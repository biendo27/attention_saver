import { Select } from '../ui/select'
import { useEffect, useId, useRef, useState } from 'react'
import type { DashboardProps, Preferences } from '../core/contracts'
import type { Commands } from './helpers'
import { requestForecastAccess } from '../browser/weather'
import { ThemeSettings } from './theme-settings'
import { CityPicker, SavedCity } from './weather'

type Props = Commands & Pick<DashboardProps, 'findCities'> & { prefs: Preferences }
type Field = 'name' | 'focusMinutes' | 'breakMinutes'
const fitsContent = globalThis.CSS?.supports?.('field-sizing: content')

function PreferenceField({ field, prefs, t, run }: Omit<Props, 'findCities'> & { field: Field }) {
  const max = field === 'focusMinutes' ? 180 : 60
  const number = field !== 'name'
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? String(prefs[field])
  // Chrome 120 uses a fixed intrinsic input width even for a two-letter name.
  const width = number || fitsContent ? undefined : `calc(${(value || t('optional')).length * 1.25}ch + 2rem)`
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
        placeholder={number ? undefined : t('optional')}
        style={{ width }}
        maxLength={number ? undefined : 60}
        min={number ? 1 : undefined}
        max={number ? max : undefined}
        aria-invalid={invalid}
        value={value}
        onMouseEnter={({ currentTarget: el }) => {
          if (!number && el.scrollWidth > el.clientWidth) el.title = el.value
        }}
        onMouseLeave={({ currentTarget: el }) => el.removeAttribute('title')}
        onBlur={save}
        onChange={(e) => {
          e.currentTarget.removeAttribute('title')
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

function WeatherSwitch({ prefs, t, run, close }: Omit<Props, 'findCities'> & { close?: () => void }) {
  const notice = useId()
  const [denied, setDenied] = useState(false)
  return (
    <div className="ad-location">
      <label className="ad-switch">
        <input
          type="checkbox"
          aria-label={t('showWeather')}
          aria-describedby={notice}
          checked={prefs.showWeather}
          onChange={async (e) => {
            const showWeather = e.target.checked
            if (showWeather && prefs.city && !(await requestForecastAccess())) {
              setDenied(true)
              return
            }
            setDenied(false)
            if ((await run({ type: 'preferences', patch: { showWeather } })) && !showWeather) close?.()
          }}
        />
        {t(close ? 'showOnTab' : 'showWeather')}
      </label>
      <p id={notice}>{t('forecastNotice')}</p>
      {denied && !prefs.showWeather && <p role="alert">{t('forecastDenied')}</p>}
    </div>
  )
}

export function Settings({ prefs, onlinePhotos, findCities, t, run }: Props & { onlinePhotos: boolean }) {
  const photoNotice = useId()
  return (
    <>
      {(['name', 'focusMinutes', 'breakMinutes'] as const).map((field) => (
        <PreferenceField key={field} field={field} {...{ prefs, t, run }} />
      ))}
      <ThemeSettings {...{ prefs, findCities, t, run }} />
      <div className="ad-toggles">
        {(['showClock', 'clock24', 'showGreeting', 'showQuote', 'showPhoto'] as const).map(
          (key) =>
            (key !== 'clock24' || prefs.showClock) && (
              <label className="ad-switch" key={key}>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() =>
                    run({
                      type: 'preferences',
                      patch: { [key]: !prefs[key] },
                    })
                  }
                />
                {t(key)}
              </label>
            ),
        )}
        {prefs.showPhoto && (
          <div className="ad-location">
            <label className="ad-switch">
              <input
                type="checkbox"
                checked={onlinePhotos}
                aria-describedby={photoNotice}
                onChange={() => run({ type: 'online-photos', enabled: !onlinePhotos })}
              />
              {t('onlinePhotos')}
            </label>
            <p id={photoNotice}>{t('photoNotice')}</p>
          </div>
        )}
        <WeatherSwitch {...{ prefs, t, run }} />
      </div>
      {prefs.showWeather && <WeatherOptions {...{ prefs, findCities, t, run }} />}
      {!prefs.showWeather && prefs.city && prefs.theme !== 'sun' && (
        <SavedCity city={prefs.city} t={t} run={run} />
      )}
    </>
  )
}

export function WeatherOptions({ prefs, findCities, t, run, close }: Props & { close?: () => void }) {
  return (
    <div className="ad-location">
      {close && <WeatherSwitch {...{ prefs, t, run, close }} />}
      <div className="ad-line ad-units">
        <h3>{t(close ? 'temperatureUnit' : 'showWeather')}</h3>
        <Select
          aria-label={t('temperatureUnit')}
          value={prefs.celsius ? 'C' : 'F'}
          onChange={(e) => run({ type: 'preferences', patch: { celsius: e.target.value === 'C' } })}
        >
          <option value="C">°C</option>
          <option value="F">°F</option>
        </Select>
      </div>
      {(close || prefs.theme !== 'sun') && (
        <CityPicker {...{ t, run, findCities, city: prefs.city, showWeather: prefs.showWeather }} />
      )}
    </div>
  )
}
