import '@fontsource-variable/inter/index.css'
import './popup.css'
import { QuickRule } from './quick-rule'
import {
  ChartNoAxesCombined,
  ArrowUpRight,
  ChevronDown,
  ListFilter,
  Quote,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { usePopup } from '../../browser/client'
import { FilterNotice } from '../../feeds/filter-notice'
import { sites } from '../../feeds/catalog'
import type { Language } from '../../core/contracts'

const copy = {
  en: {
    language: 'Language',
    choose: 'Choose sites to filter',
    filtering: (n: number) => 'Filtering ' + n + (n === 1 ? ' site' : ' sites'),
    paused: (n: number) => n + (n === 1 ? ' site paused' : ' sites paused'),
    until: 'Feeds paused until',
    locked: 'Videos still locked',
    feeds: 'Customize feed sections',
    quotes: 'Quotes',
    retry: 'Try again',
    loading: 'Loading…',
    failed: 'Couldn’t save. Try again.',
    unavailable: 'Settings unavailable.',
    denied: 'Allow access to this site to enable filtering.',
    tabFailed: 'Couldn’t open settings.',
  },
  vi: {
    language: 'Ngôn ngữ',
    choose: 'Chọn trang cần lọc',
    filtering: (n: number) => 'Đang lọc ' + n + ' trang',
    paused: (n: number) => 'Tạm dừng ' + n + ' trang',
    until: 'Tạm hiện bảng tin đến',
    locked: 'Vẫn khóa video',
    feeds: 'Tùy chỉnh từng khu vực',
    quotes: 'Trích dẫn',
    retry: 'Thử lại',
    loading: 'Đang tải…',
    failed: 'Không thể lưu. Vui lòng thử lại.',
    unavailable: 'Không thể tải cài đặt.',
    denied: 'Hãy cho phép truy cập trang này để bật bộ lọc.',
    tabFailed: 'Không thể mở cài đặt.',
  },
}

function Popup() {
  const { state, unavailable, reload, read, dispatch, toggleSite } = usePopup()
  const [working, setWorking] = useState(false)
  const [choice, setChoice] = useState<Language>()
  const latestChoice = useRef(0)
  const busy = working || choice !== undefined
  const [expanded, setExpanded] = useState(false)
  const chooser = useRef<HTMLButtonElement>(null)
  const [error, setError] = useState<'failed' | 'denied' | 'tabFailed' | null>(null)
  const language = choice ?? state?.language ?? 'en'
  const t = copy[language]
  const now = Date.now()
  const enabled = Object.values(state?.sites ?? {}).filter((site) => site.enabled)
  const active = enabled.filter((site) => site.snoozedUntil <= now)
  const paused = enabled.length - active.length
  const summary = active.length ? t.filtering(active.length) : paused ? t.paused(paused) : t.choose
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  async function run(action: () => Promise<unknown>, failure: 'failed' | 'tabFailed' = 'failed') {
    setWorking(true)
    setError(null)
    try {
      await action()
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'Permission denied' ? 'denied' : failure)
    } finally {
      setWorking(false)
    }
  }

  async function changeLanguage(value: Language) {
    if (working || value === language) return
    // Send each choice immediately, even if the popup closes before a reply.
    // The worker serializes writes and the client accepts increasing revisions.
    const id = ++latestChoice.current
    setChoice(value)
    setError(null)
    try {
      await dispatch({ type: 'language', value })
    } catch {
      if (id === latestChoice.current) setError('failed')
    } finally {
      if (id === latestChoice.current) setChoice(undefined)
    }
  }

  function openPanel(panel: 'feeds' | 'quotes' | 'insights') {
    void run(() => chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#' + panel) }), 'tabFailed')
  }

  return (
    <main
      onKeyDown={(e) => {
        if (!expanded || e.key !== 'Escape' || e.target instanceof HTMLSelectElement) return
        e.preventDefault()
        setExpanded(false)
        chooser.current?.focus()
      }}
    >
      <header>
        <h1>
          <img src="/icon/mark.svg" width="26" height="26" alt="" />
          Attention
        </h1>
        {state && !unavailable && (
          <div className="language" role="radiogroup" aria-label={t.language} aria-busy={busy}>
            {(['en', 'vi'] as const).map((value) => (
              <label key={value} lang={value}>
                <input
                  type="radio"
                  name="language"
                  value={value}
                  checked={language === value}
                  aria-disabled={working}
                  onChange={() => void changeLanguage(value)}
                />
                <span>{value === 'en' ? 'English' : 'Tiếng Việt'}</span>
              </label>
            ))}
          </div>
        )}
      </header>
      {reload ? (
        <p role="alert">Reload Attention / Tải lại Attention</p>
      ) : unavailable ? (
        <>
          <p role="alert">{t.unavailable}</p>
          <button onClick={read}>{t.retry}</button>
        </>
      ) : !state ? (
        <p role="status">{t.loading}</p>
      ) : (
        <>
          <button
            ref={chooser}
            className="summary"
            aria-labelledby="site-summary"
            aria-expanded={expanded}
            aria-controls="site-list"
            onClick={() => setExpanded(!expanded)}
          >
            <ListFilter aria-hidden />
            <span id="site-summary" role="status">
              {summary}
              {!!paused && !!active.length && <small> {t.paused(paused)}</small>}
            </span>
            <ChevronDown aria-hidden />
          </button>
          {error && <p role="alert">{t[error]}</p>}
          {expanded && <FilterNotice language={language} />}
          <div id="site-list" hidden={!expanded}>
            {sites.map(({ id, name }) => {
              const pref = state.sites[id]
              const snoozed = pref?.enabled && pref.snoozedUntil > now
              return (
                <button
                  key={id}
                  role="switch"
                  aria-label={name}
                  aria-checked={!!pref?.enabled}
                  aria-describedby={snoozed ? 'pause-' + id : pref?.enabled ? undefined : 'af-notice'}
                  disabled={busy}
                  onClick={() => run(() => toggleSite(id, !pref?.enabled))}
                >
                  <span>
                    {name}
                    {snoozed && (
                      <small id={'pause-' + id}>
                        {t.until}{' '}
                        {new Date(pref.snoozedUntil).toLocaleTimeString(language, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {id === 'facebook' && (
                          <>
                            <br />
                            {t.locked}
                          </>
                        )}
                      </small>
                    )}
                  </span>
                  <span className="toggle" aria-hidden />
                </button>
              )
            })}
          </div>
          <QuickRule language={language} revision={state.revision} />
          <div className="destinations">
            <button disabled={busy} onClick={() => openPanel('insights')}>
              <ChartNoAxesCombined aria-hidden />
              {language === 'vi' ? 'Thống kê' : 'Insights'}
              <ArrowUpRight aria-hidden />
            </button>
            <button className="settings" disabled={busy} onClick={() => openPanel('feeds')}>
              <SlidersHorizontal aria-hidden />
              {t.feeds}
              <ArrowUpRight aria-hidden />
            </button>
            <button disabled={busy} onClick={() => openPanel('quotes')}>
              <Quote aria-hidden />
              {t.quotes}
              <ArrowUpRight aria-hidden />
            </button>
          </div>
        </>
      )}
    </main>
  )
}

// A native action popup can disappear without a matching tab or window
// focus event. A port gives the worker a close signal without polling.
function watchToolbar(retry = true) {
  const port = chrome.runtime.connect({ name: 'attention-toolbar' })
  const close = () => port.disconnect()
  window.addEventListener('pagehide', close, { once: true })
  port.onDisconnect.addListener(() => {
    // If the worker stopped while the popup was open, reconnect once.
    // Never keep a missing or disabled worker awake with a retry loop.
    void chrome.runtime.lastError
    window.removeEventListener('pagehide', close)
    if (retry && chrome.runtime.id && !document.hidden) watchToolbar(false)
  })
}
watchToolbar()
createRoot(document.getElementById('root')!).render(<Popup />)
