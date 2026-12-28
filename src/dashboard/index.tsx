import { lazy, Suspense, useState, useRef, useLayoutEffect } from 'react'
import {
  Settings as Gear,
  ChartNoAxesCombined,
  ChevronRight,
  PanelsTopLeft,
  Scan,
  ArrowUpRight,
} from 'lucide-react'
import { focusTotals } from '../core/state-clock'
import { QuoteLine } from './quote-line'
import { Collections, useQuoteEditor } from '../feeds/collections'
import type { DashboardProps, Action } from '../core/contracts'
import { translate } from './labels'
import { FocusStage } from './focus-stage'
import { Welcome } from './welcome'
import { Priority, useSession } from './priority'
import { goalDraft } from './goal-editor'
import { Weather } from './weather'
import { Stats, SearchForm } from './tools'
import { useDashboardTime } from './session-clock'
import { Collection, useCollectionDrafts } from './collection'
import { Settings, WeatherOptions } from './settings'
import { ToolList, toolItems, Shortcuts, useShortcuts, type Panel } from './shortcuts'
import { useNotes } from './notes'
import { PanelWindow } from './panel-window'
import './style.css'
import './priority.css'
import './focus-clock.css'
import './welcome.css'
import './dialog.css'
import './panels.css'

const Insights = lazy(() => import('../insights/views'))

export function Dashboard({
  state,
  dispatch,
  refresh,
  photo,
  quote,
  hiddenQuotes,
  changeQuote,
  feedSettings,
  initialPanel,
  search: searchWeb,
  findCities,
  getWeather,
}: DashboardProps) {
  const { prefs, language } = state
  const t = translate(language)
  const [draft, setDraft] = useState(() =>
    location.hash === '#goal' && (!state.goal || state.goal.done) ? goalDraft(state, 'new') : null,
  )
  const now = useDashboardTime(state, refresh)
  const tasks = useCollectionDrafts()
  const links = useCollectionDrafts()
  const [panel, setPanel] = useState<Panel | null>(initialPanel ?? null)
  const quoteEditor = useQuoteEditor()
  const viaSettings = useRef(false)
  const viaTools = useRef(false)
  const opener = useRef<HTMLElement | null>(null)
  const returnToGoal = useRef(false)
  const [error, setError] = useState(false)
  const notes = useNotes(state.notes, dispatch, t, refresh)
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
    viaSettings.current = panel === 'settings'
    viaTools.current = panel === 'tools'
    setPanel(next)
  }
  async function search(query: string) {
    await searchWeb(query)
    show(null)
  }
  function focusGoal() {
    document
      .querySelector<HTMLElement>('#ad-goal, .ad-launch, .ad-priority .ad-primary, .ad-check')
      ?.focus({ preventScroll: true })
  }
  useShortcuts(panel, (key) => {
    if (panel) return show(null)
    if (key === 'goal') {
      if (state.goal && !draft) setDraft(goalDraft(state, 'text'))
      else focusGoal()
    } else show(key)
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
  useLayoutEffect(() => {
    if (panel) return
    if (returnToGoal.current) focusGoal()
    else opener.current?.focus({ preventScroll: true })
    returnToGoal.current = false
    opener.current = null
  }, [panel])
  const date = new Date(now)
  const wide = panel === 'feeds' || panel === 'quotes'
  const parent =
    wide || (panel === 'insights' && viaSettings.current)
      ? 'settings'
      : viaTools.current && panel && panel in toolItems
        ? 'tools'
        : null
  const hasPanel = !!panel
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
      <header
        className="ad-header"
        inert={hasPanel || !!session.expanded}
        aria-hidden={!!session.expanded || undefined}
      >
        <div className="ad-launchers">
          {session.startButton || (
            <button
              title={t('focusAction')}
              aria-label={t('focusAction')}
              onClick={() => (state.goal?.done && !draft ? setDraft(goalDraft(state, 'new')) : focusGoal())}
            >
              <Scan aria-hidden="true" />
            </button>
          )}
        </div>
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
              key={JSON.stringify(prefs.city)}
              {...{ t, getWeather, city: prefs.city, celsius: prefs.celsius, open: () => show('weather') }}
            />
          )}
        </div>
      </header>
      <FocusStage expanded={!!session.expanded}>
        {!session.expanded && (prefs.showClock || prefs.showGreeting) && (
          <Welcome {...{ date, prefs, language, t, run }} editingGoal={!!draft} />
        )}
        <Priority {...commands} state={state} draft={draft} setDraft={setDraft} session={session} />
        {!hasPanel && failure}
      </FocusStage>
      <footer className="ad-footer" inert={hasPanel}>
        <div className="ad-credit">
          <button
            className="ad-icon"
            aria-haspopup="dialog"
            title={t('tools') + ' · ' + t('settings')}
            aria-label={t('settings')}
            aria-description={notes.failed ? t('conflict') : t('tools')}
            data-warning={notes.failed || undefined}
            onClick={() => show('tools')}
          >
            <Gear aria-hidden="true" />
          </button>
        </div>
        {prefs.showQuote && quote && (
          <QuoteLine
            inactive={!!session.expanded}
            quote={quote}
            language={language}
            change={changeQuote}
            settings={() => show('quotes')}
          />
        )}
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
          {panel === 'insights' ? (
            <Suspense
              fallback={
                <div className="ad-body" role="status">
                  {language === 'vi' ? 'Đang tải…' : 'Loading…'}
                </div>
              }
            >
              <Insights language={language} close={() => show(null)} />
            </Suspense>
          ) : panel === 'feeds' ? (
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
                  <button className="ad-option" onClick={() => show('insights')}>
                    <ChartNoAxesCombined />
                    {t('insights')}
                    <ChevronRight />
                  </button>
                  <Settings
                    onlinePhotos={!!state.onlinePhotos}
                    {...commands}
                    prefs={prefs}
                    findCities={findCities}
                  />
                  {prefs.showPhoto && (
                    <a
                      className="ad-attribution"
                      href={photo.source}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img src={photo.url} alt="" />
                      <span>
                        {photo.caption[language]}
                        <small>
                          {t('photoBy')} {photo.credit}
                        </small>
                      </span>
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  )}
                </>
              )}
              {panel === 'tasks' && (
                <Collection
                  {...commands}
                  items={state.tasks}
                  drafts={tasks}
                  promotion={{ replace: !!state.goal || !!draft?.text.trim(), useTask: promoteTask }}
                />
              )}
              {panel === 'links' && <Collection {...commands} items={state.links} drafts={links} />}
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
