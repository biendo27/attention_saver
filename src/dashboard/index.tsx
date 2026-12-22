import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import {
  SlidersHorizontal,
  LayoutGrid,
  ArrowLeft,
  X,
  Link2,
  ListChecks,
  NotebookPen,
  ChartColumn,
  ChevronRight,
  PanelsTopLeft,
} from 'lucide-react'
import type { DashboardProps, Action } from '../core/contracts'
import { translate } from './labels'
import { Priority } from './priority'
import { Weather } from './weather'
import { Collection, Stats, Settings, SearchForm } from './tools'
import { useNotes } from './notes'
import './style.css'
import './priority.css'
import './dialog.css'

const tools = { links: Link2, tasks: ListChecks, notes: NotebookPen, stats: ChartColumn }
type Panel = 'settings' | 'tools' | 'feeds' | keyof typeof tools

export function Dashboard({
  state,
  dispatch,
  photoUrl,
  quote,
  feedSettings,
  initialPanel,
  search,
  findCities,
  getWeather,
}: DashboardProps) {
  const { prefs, language } = state
  const t = translate(language)
  const [now, setNow] = useState(Date.now)
  const [panel, setPanel] = useState<Panel | null>(initialPanel ?? null)
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [error, setError] = useState(false)
  const notes = useNotes(state.notes, dispatch, t)
  async function run(action: Action) {
    setError(false)
    try {
      await dispatch(action)
      return true
    } catch {
      setError(true)
      return false
    }
  }
  function show(next: Panel | null) {
    if (!panel && next && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement
    if (panel === 'notes') notes.flush()
    setError(false)
    setPanel(next)
  }
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setNow(Date.now())
    }
    const interval = setInterval(update, state.timer ? 1000 : 5000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', update)
    }
  }, [state.timer?.id])
  // An autofocus input may mount before showModal can remember the opener.
  useLayoutEffect(() => {
    const node = dialog.current
    if (!panel || !node) {
      opener.current?.focus({ preventScroll: true })
      opener.current = null
      return
    }
    node.showModal()
    node.scrollTop = 0
    const initial = opener.current?.closest('.ad-weather') ? '[name="query"]' : '[data-initial]'
    const target = node.querySelector<HTMLElement>(initial) ?? node.querySelector<HTMLElement>('h2')
    target?.focus()
    return () => node.close()
  }, [panel])
  const date = new Date(now)
  const hour = date.getHours()
  const greeting = t(hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening')
  const parent = panel === 'feeds' ? 'settings' : panel && panel in tools ? 'tools' : null
  const commands = { t, run }
  const failure = error && (
    <p className="ad-error" role="alert">
      {t('failed')}
    </p>
  )
  return (
    <div
      className="attention-dashboard"
      lang={language}
      style={prefs.showPhoto && photoUrl ? { backgroundImage: 'url("' + photoUrl + '")' } : undefined}
    >
      <header className="ad-header">
        <div>
          {prefs.showClock && (
            <time>
              {date.toLocaleTimeString(language, {
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: prefs.clock24 ? 'h23' : 'h12',
              })}
            </time>
          )}
          {prefs.showGreeting && (
            <span>
              {greeting}
              {prefs.name ? ', ' + prefs.name : ''}.
            </span>
          )}
        </div>
        {prefs.showWeather && (
          <Weather
            {...{
              t,
              getWeather,
              city: prefs.city,
              celsius: prefs.celsius,
              open: () => show('settings'),
            }}
          />
        )}
      </header>
      <main>
        <Priority {...commands} state={state} now={now} />
        {!panel && failure}
      </main>
      <footer className="ad-footer">
        <button aria-haspopup="dialog" onClick={() => show('settings')}>
          <SlidersHorizontal />
          {t('settings')}
        </button>
        {prefs.showQuote && quote && (
          <blockquote>
            “{quote.text}”{quote.author && <cite> — {quote.author}</cite>}
          </blockquote>
        )}
        <button aria-haspopup="dialog" onClick={() => show('tools')}>
          <LayoutGrid />
          {t('tools')}
          {notes.failed && ' !'}
        </button>
      </footer>
      {panel && (
        <dialog
          ref={dialog}
          className={'ad-dialog ' + (panel === 'feeds' ? 'ad-wide' : '')}
          aria-labelledby="attention-title"
          onCancel={(event) => {
            event.preventDefault()
            show(null)
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) show(null)
          }}
        >
          <section>
            <div className="ad-bar">
              {parent && (
                <button title={t('back')} aria-label={t('back')} onClick={() => show(parent)}>
                  <ArrowLeft />
                </button>
              )}
              <h2 tabIndex={-1} id="attention-title">
                {t(panel)}
              </h2>
              <button title={t('close')} aria-label={t('close')} onClick={() => show(null)}>
                <X />
              </button>
            </div>
            {failure}
            {panel === 'feeds' ? (
              feedSettings
            ) : (
              <div className="ad-body" key={panel}>
                {panel === 'tools' && (
                  <>
                    <SearchForm search={search} t={t} />
                    {(Object.keys(tools) as (keyof typeof tools)[]).map((key) => {
                      const Icon = tools[key]
                      return (
                        <button className="ad-option" key={key} onClick={() => show(key)}>
                          <Icon />
                          {t(key)}
                          {key === 'notes' && notes.failed && ' !'}
                          <ChevronRight />
                        </button>
                      )
                    })}
                  </>
                )}
                {panel === 'settings' && (
                  <>
                    <button className="ad-option" onClick={() => show('feeds')}>
                      <PanelsTopLeft />
                      {t('feeds')}
                      <ChevronRight />
                    </button>
                    <Settings {...commands} prefs={prefs} findCities={findCities} />
                  </>
                )}
                {panel === 'tasks' && <Collection {...commands} tasks={state.tasks} />}
                {panel === 'links' && <Collection {...commands} links={state.links} />}
                {panel === 'notes' && notes.content}
                {panel === 'stats' && <Stats t={t} state={state} now={now} />}
              </div>
            )}
          </section>
        </dialog>
      )}
    </div>
  )
}
