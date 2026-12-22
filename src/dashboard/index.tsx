import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import {
  Settings as Gear,
  LayoutGrid,
  ChevronRight,
  PanelsTopLeft,
  Scan,
  Search,
  ListChecks,
  NotebookPen,
  ChevronDown,
} from 'lucide-react'
import { focusTotals } from '../core/state-clock'
import { QuoteLine } from './quote-line'
import { Collections, useQuoteEditor } from '../feeds/collections'
import type { DashboardProps, Action } from '../core/contracts'
import { translate } from './labels'
import { FocusStage } from './focus-stage'
import { Priority, useSession } from './priority'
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
import './focus-clock.css'
import './dialog.css'
import './panels.css'

export function Dashboard({
  state,
  dispatch,
  photo,
  quote,
  hiddenQuotes,
  changeQuote,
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
  const viaTools = useRef(false)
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
  const session = useSession({ state, t, run, draft })
  const minutes = Math.floor((focusTotals(state, now)[state.day] ?? 0) / 60000)
  const duration =
    language === 'vi'
      ? (minutes >= 60 ? Math.floor(minutes / 60) + ' giờ ' : '') + (minutes % 60) + ' phút'
      : (minutes >= 60 ? Math.floor(minutes / 60) + 'h ' : '') + (minutes % 60) + 'm'
  function show(next: Panel | null) {
    if (!panel && next && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement
    if (panel === 'settings' && document.activeElement instanceof HTMLInputElement)
      document.activeElement.blur()
    if (panel === 'notes') notes.flush()
    if (panel === 'quotes') quoteEditor.keep()
    setError(false)
    viaTools.current = panel === 'tools'
    setPanel(next)
  }
  function focusGoal() {
    document
      .querySelector<HTMLElement>('#ad-goal, .ad-launch, .ad-priority .ad-primary, .ad-check')
      ?.focus({ preventScroll: true })
  }
  useShortcuts(!panel, (key) => {
    if (key === 'goal') {
      if (state.goal && !draft) setDraft(goalDraft(state, 'text'))
      else focusGoal()
    } else show(key === 'search' && session.expanded ? 'tools' : key)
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
  const timer = state.timer
  useEffect(() => {
    let tick = 0
    function update() {
      window.clearTimeout(tick)
      if (document.hidden) return
      const time = Date.now()
      setNow(time)
      // Align numerals to the saved deadline, even after resuming midway
      // through a second. The progress arc runs independently between ticks.
      const left = timer && timer.startedAt !== null ? timer.startedAt + timer.remainingMs - time : 0
      tick = window.setTimeout(update, left > 0 ? left % 1000 || 1000 : 5000)
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(tick)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timer?.id, timer?.startedAt, timer?.remainingMs])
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
  const parent = wide ? 'settings' : viaTools.current && panel && panel in toolItems ? 'tools' : null
  const searching = panel === 'search'
  const hasPanel = !!panel && !searching
  const clock = (
    <>
      {prefs.showClock && (
        <time>
          {new Intl.DateTimeFormat(language, {
            hour: prefs.clock24 ? '2-digit' : 'numeric',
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
      data-tone={prefs.showPhoto ? photo.tone : undefined}
      style={prefs.showPhoto ? { backgroundImage: 'url("' + photo.url + '")' } : undefined}
    >
      <header className="ad-header" inert={hasPanel || !!session.expanded}>
        <nav className="ad-launchers">
          <button aria-label={t('links')} title={t('links')} onClick={() => show('links')}>
            <span>{t('linksLabel')}</span>
            <ChevronDown className="ad-chevron" />
          </button>
          {session.startButton || (
            <button
              title={t('focusAction')}
              aria-label={t('focusAction')}
              onClick={() => (state.goal?.done && !draft ? setDraft(goalDraft(state, 'new')) : focusGoal())}
            >
              <Scan />
              <span>{t('focusAction')}</span>
            </button>
          )}
          <button
            className="ad-icon"
            aria-haspopup="dialog"
            title={t('tools')}
            aria-label={t('tools')}
            onClick={() => show('tools')}
          >
            <LayoutGrid />
          </button>
          {searching ? (
            <SearchForm search={search} t={t} close={() => show(null)} />
          ) : (
            <button
              className="ad-icon"
              title={t('search')}
              aria-label={t('search')}
              onClick={() => show('search')}
            >
              <Search />
            </button>
          )}
        </nav>
        <div className="ad-widgets">
          <button
            className="ad-statistic"
            title={t('stats')}
            aria-label={t('stats')}
            onClick={() => show('stats')}
          >
            <strong>{duration}</strong>
            <span>{t('focused')}</span>
          </button>
          {prefs.showWeather && (
            <Weather
              {...{ t, getWeather, city: prefs.city, celsius: prefs.celsius, open: () => show('weather') }}
            />
          )}
        </div>
      </header>
      <FocusStage expanded={!!session.expanded}>
        {!session.expanded && (prefs.showClock || prefs.showGreeting) && (
          <div className="ad-welcome">{clock}</div>
        )}
        <Priority {...commands} state={state} now={now} draft={draft} setDraft={setDraft} session={session} />
        {!hasPanel && failure}
      </FocusStage>
      <footer className="ad-footer" inert={hasPanel}>
        <div className="ad-credit">
          <button
            className="ad-icon"
            aria-haspopup="dialog"
            aria-label={t('settings')}
            title={t('settings')}
            onClick={() => show('settings')}
          >
            <Gear />
          </button>
          {prefs.showPhoto && <span title={t('photoBy') + ' ' + photo.credit}>{photo.credit}</span>}
        </div>
        {prefs.showQuote && quote && (
          <QuoteLine quote={quote} language={language} change={changeQuote} settings={() => show('quotes')} />
        )}
        <div className="ad-organize">
          <button title={t('notes')} aria-label={t('notes')} onClick={() => show('notes')}>
            <NotebookPen />
            <span>{t('notes')}</span>
            {notes.failed && ' !'}
          </button>
          <button title={t('tasks')} aria-label={t('tasks')} onClick={() => show('tasks')}>
            <ListChecks />
            <span>{t('tasks')}</span>
          </button>
        </div>
      </footer>
      {panel && panel !== 'search' && (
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
            <Collections
              language={language}
              quotes={state.quotes}
              dispatch={dispatch}
              editor={quoteEditor}
              hiddenQuotes={hiddenQuotes}
              restore={() => changeQuote('restore')}
            />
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
