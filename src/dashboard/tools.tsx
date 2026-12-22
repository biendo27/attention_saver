import { useState } from 'react'
import { Search } from 'lucide-react'
import type { AppState, DashboardProps } from '../core/contracts'
import { historyDays, type Commands } from './helpers'

export function SearchForm({
  t,
  search,
  close,
}: Pick<Commands, 't'> & Pick<DashboardProps, 'search'> & { close?: () => void }) {
  const [failed, setFailed] = useState(false)
  return (
    <form
      className="ad-search"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.repeat) e.preventDefault()
        if (e.key === 'Escape' && close && !e.nativeEvent.isComposing) {
          e.preventDefault()
          close()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close?.()
      }}
      onSubmit={async (e) => {
        e.preventDefault()
        const query = String(new FormData(e.currentTarget).get('query')).trim()
        setFailed(false)
        if (query)
          try {
            await search(query)
          } catch {
            setFailed(true)
          }
      }}
    >
      <div className="ad-input">
        <Search />
        <input
          data-initial
          autoFocus={!!close}
          type="search"
          required
          name="query"
          aria-label={t('search')}
          placeholder={t('search')}
        />
      </div>
      {failed && <span role="alert">{t('failed')}</span>}
    </form>
  )
}

export function Stats({ state, now, t }: { state: AppState; now: number } & Pick<Commands, 't'>) {
  const days = historyDays(state, now)
  const date = new Intl.DateTimeFormat(state.language, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
  const format = new Intl.NumberFormat(state.language, { style: 'unit', unit: 'minute' })
  const duration = (ms: number) =>
    ms > 0 && ms < 60_000 ? '< ' + format.format(1) : format.format(Math.floor(ms / 60_000))
  const total = days.reduce((sum, d) => sum + d.ms, 0)
  const scale = Math.max(60_000, ...days.map((d) => d.ms))
  return (
    <>
      <h3 className="ad-total">
        {t('week')} <strong>{duration(total)}</strong>
      </h3>
      {days.map(({ date: day, ms }, i) => (
        <div className="ad-line ad-entry ad-stat" key={day.getTime()}>
          <span>{i === 0 ? t('today') : date.format(day)}</span>
          <meter aria-label={date.format(day)} aria-valuetext={duration(ms)} max={scale} value={ms} />
          <span>{duration(ms)}</span>
        </div>
      ))}
    </>
  )
}
