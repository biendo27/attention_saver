import { useEffect, useId, useState } from 'react'
import {
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  Sun,
  Moon,
  CloudFog,
  Search,
  Trash2,
} from 'lucide-react'
import type { DashboardProps, City } from '../core/contracts'
import { requestForecastAccess } from '../browser/weather'
import type { Commands } from './helpers'

type Conditions = Awaited<ReturnType<DashboardProps['getWeather']>>
function symbol(w: Conditions) {
  if (w.code === 0) return w.isDay ? Sun : Moon
  if (w.code >= 95) return CloudLightning
  if (w.code >= 85 || (w.code >= 71 && w.code <= 77)) return CloudSnow
  if (w.code >= 51) return CloudRain
  if (w.code >= 45) return CloudFog
  return Cloud
}
export function Weather({
  city,
  celsius,
  getWeather,
  t,
  open,
}: { city: City | null; celsius: boolean; open: () => void } & Pick<DashboardProps, 'getWeather'> &
  Pick<Commands, 't'>) {
  const [data, setData] = useState<Conditions | null | undefined>()
  const lat = city?.latitude,
    lon = city?.longitude,
    name = city?.name
  useEffect(() => {
    if (lat === undefined || lon === undefined || name === undefined) return
    const location = { name, latitude: lat, longitude: lon }
    let current = true
    let pending = false
    async function refresh() {
      if (document.hidden || pending) return
      pending = true
      try {
        const result = await getWeather(location)
        if (current) setData(result)
      } catch {
        if (current) setData(null)
      } finally {
        pending = false
      }
    }
    void refresh()
    const id = setInterval(refresh, 30 * 60 * 1000)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      current = false
      clearInterval(id)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [lat, lon, name, getWeather])
  const Symbol = data ? symbol(data) : Cloud
  return (
    <aside className="ad-weather">
      <button onClick={open} title={city?.name || t('city')} aria-label={city ? undefined : t('city')}>
        <Symbol />
        {!city ? (
          <span className="ad-city-prompt">{t('city')}</span>
        ) : data ? (
          <>
            <strong>{Math.round(celsius ? data.temperatureC : data.temperatureC * 1.8 + 32)}°</strong>
            <span className="ad-city">{city.name.split(',')[0]}</span>
          </>
        ) : (
          t(data === null ? 'unavailable' : 'loading')
        )}
      </button>
      {city && data && (
        <small title={t('rounded')}>
          {data.stale && (
            <>
              {t('updated')}{' '}
              {new Date(data.updatedAt).toLocaleString(document.documentElement.lang || undefined, {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
              <br />
            </>
          )}
          <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
            Open-Meteo
          </a>
          {' · '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
            CC BY 4.0
          </a>
        </small>
      )}
    </aside>
  )
}

export function SavedCity({ city, t, run }: Commands & { city: City }) {
  return (
    <div className="ad-line">
      <span>{city.name}</span>
      <button
        aria-label={t('remove')}
        title={t('remove')}
        onClick={() => run({ type: 'preferences', patch: { city: null } })}
      >
        <Trash2 />
      </button>
    </div>
  )
}

export function CityPicker({
  t,
  run,
  findCities,
  city,
  showWeather,
}: Commands & Pick<DashboardProps, 'findCities'> & { city: City | null; showWeather: boolean }) {
  const lookup = useId()
  const forecast = useId()
  const [results, setResults] = useState<City[]>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <>
      <p id={lookup}>{t('lookupNotice')}</p>
      <form
        className="ad-line"
        onSubmit={async (e) => {
          e.preventDefault()
          const query = String(new FormData(e.currentTarget).get('query')).trim()
          if (!query || busy) return
          setFailed(false)
          setBusy(true)
          setResults(undefined)
          try {
            setResults(await findCities(query))
          } catch {
            setFailed(true)
          } finally {
            setBusy(false)
          }
        }}
      >
        <input
          name="query"
          aria-describedby={lookup}
          aria-label={t('city')}
          placeholder={t('city')}
          required
        />
        <button
          aria-describedby={lookup}
          aria-label={busy ? t('loading') : t('find')}
          title={t('find')}
          disabled={busy}
        >
          <Search />
        </button>
      </form>
      {failed && <p role="alert">{t('failed')}</p>}
      {results?.length === 0 && <p role="status">{t('none')}</p>}
      {showWeather && !!results?.length && <p id={forecast}>{t('cityForecastNotice')}</p>}
      {results?.map((result, i) => (
        <button
          className="ad-option"
          key={i}
          aria-describedby={showWeather ? forecast : undefined}
          onClick={async () => {
            const denied = showWeather && !(await requestForecastAccess())
            if (
              await run({
                type: 'preferences',
                patch: { city: result, ...(denied && { showWeather: false }) },
              })
            )
              setResults(undefined)
          }}
        >
          {result.name}
        </button>
      ))}
      {city && <SavedCity {...{ city, t, run }} />}
      <p>
        {t('places')}{' '}
        <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">
          GeoNames
        </a>
        .
      </p>
    </>
  )
}
