import { Select } from '../ui/select'
import { useState } from 'react'
import { ChevronDown, Sunrise, Sunset } from 'lucide-react'
import type { DashboardProps, Preferences } from '../core/contracts'
import { themeAt } from '../core/theme'
import type { Commands } from './helpers'
import { CityPicker } from './weather'

type Props = Commands & Pick<DashboardProps, 'findCities'> & { prefs: Preferences }

function SolarLocation({ prefs, findCities, t, run }: Props) {
  const [edit, setEdit] = useState(false)
  const { city } = prefs
  const { event, next } = themeAt(prefs, Date.now())
  const Icon = event === 'sunset' ? Sunset : Sunrise
  return (
    <div className="ad-location ad-solar">
      {city ? (
        <button className="ad-solar-city" aria-expanded={edit} onClick={() => setEdit(!edit)}>
          {event && <Icon />}
          <span>
            <span title={city.name}>{city.name}</span>
            {event && next && (
              <small title={t('deviceTime')}>
                {t(event)} ·{' '}
                {new Date(next).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: !prefs.clock24,
                })}
              </small>
            )}
          </span>
          <ChevronDown />
        </button>
      ) : (
        <p>{t('solarCity')}</p>
      )}
      {(!city || edit) && (
        <CityPicker
          {...{ t, findCities, city }}
          showWeather={prefs.showWeather}
          run={async (action) => {
            const saved = await run(action)
            if (saved) setEdit(false)
            return saved
          }}
        />
      )}
    </div>
  )
}

export function ThemeSettings(props: Props) {
  const { prefs, t, run } = props
  return (
    <>
      <label className="ad-pref">
        {t('theme')}
        <Select
          value={prefs.theme}
          onChange={(e) =>
            run({ type: 'preferences', patch: { theme: e.target.value as Preferences['theme'] } })
          }
        >
          {(['system', 'sun', 'light', 'dark'] as const).map((mode) => (
            <option key={mode} value={mode}>
              {t(mode)}
            </option>
          ))}
        </Select>
      </label>
      {prefs.theme === 'sun' && <SolarLocation {...props} />}
    </>
  )
}
