import { useState } from 'react'
import { Pencil, Trash2, Search } from 'lucide-react'
import type { AppState, DashboardProps, Preferences, Task, QuickLink } from '../core/contracts'
import { historyDays, safeUrl, type Commands } from './helpers'
import { CityPicker } from './weather'

export function SearchForm({ t, search }: Pick<Commands, 't'> & Pick<DashboardProps, 'search'>) {
  const [failed, setFailed] = useState(false)
  return (
    <form
      className="ad-line"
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
      <input
        data-initial
        type="search"
        autoFocus
        required
        name="query"
        aria-label={t('search')}
        placeholder={t('search')}
      />
      <button className="ad-solid" aria-label={t('search')}>
        <Search />
      </button>
      {failed && <span role="alert">{t('failed')}</span>}
    </form>
  )
}

export function Collection({ t, run, links, tasks }: Commands & { links?: QuickLink[]; tasks?: Task[] }) {
  const [editing, setEditing] = useState<Task | QuickLink | null>(null)
  const [invalid, setInvalid] = useState(false)
  const [busy, setBusy] = useState(false)
  const label = t(links ? 'title' : 'task')
  return (
    <>
      <form
        key={editing?.id ?? ''}
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          const values = new FormData(form)
          const text = String(values.get('text')).trim()
          const url = String(values.get('url')).trim()
          if (links && !safeUrl(url)) {
            setInvalid(true)
            return
          }
          if (!text || busy) return
          const id = editing?.id ?? crypto.randomUUID()
          setBusy(true)
          const ok = await run(
            links
              ? { type: 'link-save', link: { id, title: text, url } }
              : {
                  type: 'task-save',
                  task: { id, text, done: tasks?.find((item) => item.id === id)?.done ?? false },
                },
          )
          if (ok) {
            setEditing(null)
            form.reset()
          }
          setBusy(false)
        }}
      >
        <input
          data-initial
          name="text"
          required
          autoFocus
          maxLength={links ? 80 : 300}
          aria-label={label}
          placeholder={label}
          defaultValue={editing ? ('text' in editing ? editing.text : editing.title) : ''}
        />
        {links && (
          <input
            name="url"
            type="url"
            required
            maxLength={2048}
            aria-label={t('address')}
            placeholder={t('address')}
            onChange={() => setInvalid(false)}
            defaultValue={editing && 'url' in editing ? editing.url : ''}
          />
        )}
        {invalid && <span role="alert">{t('invalid')}</span>}
        <div className="ad-line">
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null)
                setInvalid(false)
              }}
            >
              {t('cancel')}
            </button>
          )}
          <button className="ad-solid" disabled={busy}>
            {t(editing ? 'save' : 'add')}
          </button>
        </div>
      </form>
      {(links ?? tasks)?.map((item) => (
        <div className="ad-line ad-entry" key={item.id}>
          {'url' in item ? (
            <a href={safeUrl(item.url) ? item.url : undefined} target="_blank" rel="noopener noreferrer">
              {item.title}
            </a>
          ) : (
            <label>
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => run({ type: 'task-save', task: { ...item, done: !item.done } })}
              />
              <span className={item.done ? 'ad-done' : ''}>{item.text}</span>
            </label>
          )}
          <button
            title={t('edit')}
            aria-label={t('edit')}
            onClick={() => {
              setEditing(item)
              setInvalid(false)
            }}
          >
            <Pencil />
          </button>
          <button
            title={t('remove')}
            className="ad-clear"
            aria-label={t('remove')}
            onClick={async () => {
              if (
                (await run({ type: links ? 'link-remove' : 'task-remove', id: item.id })) &&
                editing?.id === item.id
              )
                setEditing(null)
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </>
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

export function Settings({
  prefs,
  findCities,
  t,
  run,
}: Commands & Pick<DashboardProps, 'findCities'> & { prefs: Preferences }) {
  const [saved, setSaved] = useState(false)
  return (
    <>
      <form
        onChange={() => setSaved(false)}
        onSubmit={async (e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const patch: Partial<Preferences> = {}
          const name = String(fields.get('name')).trim()
          if (name !== prefs.name) patch.name = name
          for (const key of ['focusMinutes', 'breakMinutes'] as const)
            if (Number(fields.get(key)) !== prefs[key]) patch[key] = Number(fields.get(key))
          setSaved(await run({ type: 'preferences', patch }))
        }}
      >
        <label>
          {t('name')}
          <input name="name" defaultValue={prefs.name} maxLength={60} />
        </label>
        <h3>{t('timer')}</h3>
        <div className="ad-line">
          {(['focusMinutes', 'breakMinutes'] as const).map((key) => (
            <label key={key}>
              {t(key)}
              <input
                name={key}
                type="number"
                required
                min={1}
                max={key === 'focusMinutes' ? 180 : 60}
                defaultValue={prefs[key]}
              />
            </label>
          ))}
        </div>
        <button className="ad-solid">{t(saved ? 'saved' : 'save')}</button>
      </form>
      <div className="ad-toggles">
        {(['showClock', 'clock24', 'showGreeting', 'showPhoto', 'showQuote', 'showWeather'] as const).map(
          (key) => (
            <label key={key}>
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
      {(prefs.showWeather || prefs.city) && (
        <>
          <div className="ad-line ad-units">
            <h3>{t('showWeather')}</h3>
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
        </>
      )}
    </>
  )
}
