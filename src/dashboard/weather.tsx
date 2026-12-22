import { useEffect, useState } from 'react'
import { Cloud, CloudRain, CloudSnow, CloudLightning, Sun, Moon, CloudFog, Search, X } from 'lucide-react'
import type { DashboardProps, City } from '../core/contracts'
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
    let current = true
    const refresh = () =>
      getWeather({ name, latitude: lat, longitude: lon }).then(
        (result) => {
          if (current) setData(result)
        },
        () => {
          if (current) setData(null)
        },
      )
    setData(undefined)
    void refresh()
    const id = setInterval(refresh, 30 * 60 * 1000)
    return () => {
      current = false
      clearInterval(id)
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

export function CityPicker({
  t,
  run,
  findCities,
  city,
}: Commands & Pick<DashboardProps, 'findCities'> & { city: City | null }) {
  const [results, setResults] = useState<City[]>()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return (
    <>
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
        <input name="query" aria-label={t('city')} placeholder={t('city')} required />
        <button aria-label={busy ? t('loading') : t('find')} title={t('find')} disabled={busy}>
          <Search />
        </button>
      </form>
      {failed && <p role="alert">{t('failed')}</p>}
      {results?.length === 0 && <p role="status">{t('none')}</p>}
      {results?.map((result, i) => (
        <button
          className="ad-option"
          key={i}
          onClick={async () => {
            if (await run({ type: 'preferences', patch: { city: result, showWeather: true } }))
              setResults(undefined)
          }}
        >
          {result.name}
        </button>
      ))}
      {city && (
        <div className="ad-line">
          <span>{city.name}</span>
          <button
            aria-label={t('remove')}
            title={t('remove')}
            onClick={() => run({ type: 'preferences', patch: { city: null } })}
          >
            <X />
          </button>
        </div>
      )}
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
