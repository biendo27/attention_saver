import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { SlidersHorizontal, LayoutGrid, ChevronRight, PanelsTopLeft } from 'lucide-react'
import { Collections, useQuoteEditor } from '../feeds/collections'
import type { DashboardProps, Action } from '../core/contracts'
import { translate } from './labels'
import { Priority } from './priority'
import { goalDraft } from './goal-editor'
import { Weather } from './weather'
import { Stats, SearchForm } from './tools'
import { Collection } from './collection'
import { Settings, WeatherOptions } from './settings'
import { ToolList, toolItems, Shortcuts, useShortcuts, type Panel } from './shortcuts'
import { useNotes } from './notes'
import { PanelWindow } from './panel-window'
import './style.css'
import './priority.css'
import './dialog.css'
import './panels.css'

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
  const [draft, setDraft] = useState(() =>
    location.hash === '#goal' && (!state.goal || state.goal.done) ? goalDraft(state, 'new') : null,
  )
  const [now, setNow] = useState(Date.now)
  const [panel, setPanel] = useState<Panel | null>(initialPanel ?? null)
  const quoteEditor = useQuoteEditor()
  const opener = useRef<HTMLElement | null>(null)
  const returnToGoal = useRef(false)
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
    if (panel === 'settings' && document.activeElement instanceof HTMLInputElement)
      document.activeElement.blur()
    if (panel === 'notes') notes.flush()
    if (panel === 'quotes') quoteEditor.keep()
    setError(false)
    setPanel(next)
  }
  function focusGoal() {
    document.querySelector<HTMLElement>('#ad-goal, .ad-priority .ad-primary')?.focus({ preventScroll: true })
  }
  useShortcuts(!panel, (key) => {
    if (key === 'goal') {
      if (state.goal && !draft) setDraft(goalDraft(state, 'text'))
      else focusGoal()
    } else show(key === 'search' ? 'tools' : key)
  })
  async function promoteTask(text: string) {
    if (text.length > 200) setDraft(goalDraft(state, 'new', text))
    else {
      const saved = await run({
        type: 'goal',
        day: state.day,
        expectedId: state.goal?.id ?? null,
        text,
        url: '',
      })
      if (!saved) return
      setDraft(null)
    }
    returnToGoal.current = true
    show(null)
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
  useLayoutEffect(() => {
    if (panel) return
    if (returnToGoal.current) focusGoal()
    else opener.current?.focus({ preventScroll: true })
    returnToGoal.current = false
    opener.current = null
  }, [panel])
  const date = new Date(now)
  const hour = date.getHours()
  const greeting = t(hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening')
  const wide = panel === 'feeds' || panel === 'quotes'
  const parent = wide ? 'settings' : panel && panel in toolItems ? 'tools' : null
  const welcome = !state.goal && !state.timer
  const showCompactClock = !welcome && (prefs.showClock || prefs.showGreeting)
  const clock = (
    <>
      {prefs.showClock && (
        <time>
          {new Intl.DateTimeFormat(language, {
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: prefs.clock24 ? 'h23' : 'h12',
          })
            .formatToParts(date)
            .map((part, i) =>
              part.type === 'dayPeriod' ? <small key={i}>{part.value}</small> : part.value.trim(),
            )}
        </time>
      )}
      {prefs.showGreeting && (
        <span>
          {greeting}
          {prefs.name ? ', ' + prefs.name : ''}.
        </span>
      )}
    </>
  )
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
      {(showCompactClock || prefs.showWeather) && (
        <header className="ad-header">
          {showCompactClock && <div>{clock}</div>}
          {prefs.showWeather && (
            <Weather
              {...{
                t,
                getWeather,
                city: prefs.city,
                celsius: prefs.celsius,
                open: () => show('weather'),
              }}
            />
          )}
        </header>
      )}
      <main>
        {welcome && (prefs.showClock || prefs.showGreeting) && <div className="ad-welcome">{clock}</div>}
        <Priority {...commands} state={state} now={now} draft={draft} setDraft={setDraft} />
        {!panel && failure}
      </main>
      <footer className="ad-footer">
        <button aria-haspopup="dialog" aria-expanded={panel === 'settings'} onClick={() => show('settings')}>
          <SlidersHorizontal />
          {t('settings')}
        </button>
        {prefs.showQuote && quote && (
          <blockquote>
            “{quote.text}”{quote.author && <cite> — {quote.author}</cite>}
          </blockquote>
        )}
        <button
          aria-haspopup="dialog"
          aria-expanded={panel === 'tools' || parent === 'tools'}
          onClick={() => show('tools')}
        >
          <LayoutGrid />
          {t('tools')}
          {notes.failed && ' !'}
        </button>
      </footer>
      {panel && (
        <PanelWindow
          panel={panel}
          parent={parent}
          t={t}
          show={show}
          onBack={panel === 'quotes' && quoteEditor.draft ? quoteEditor.back : undefined}
        >
          {failure}
          {panel === 'feeds' ? (
            feedSettings
          ) : panel === 'quotes' ? (
            <Collections language={language} quotes={state.quotes} dispatch={dispatch} editor={quoteEditor} />
          ) : (
            <div className="ad-body" key={panel}>
              {panel === 'tools' && (
                <>
                  <SearchForm search={search} t={t} />
                  <ToolList t={t} failed={notes.failed} show={show} />
                </>
              )}
              {panel === 'weather' && (
                <WeatherOptions
                  {...commands}
                  prefs={prefs}
                  findCities={findCities}
                  close={() => show(null)}
                />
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
              {panel === 'tasks' && (
                <Collection
                  {...commands}
                  items={state.tasks}
                  promotion={{ replace: !!state.goal || !!draft?.text.trim(), useTask: promoteTask }}
                />
              )}
              {panel === 'links' && <Collection {...commands} items={state.links} />}
              {panel === 'shortcuts' && <Shortcuts t={t} />}
              {panel === 'notes' && notes.content}
              {panel === 'stats' && <Stats t={t} state={state} now={now} />}
            </div>
          )}
        </PanelWindow>
      )}
    </div>
  )
}
