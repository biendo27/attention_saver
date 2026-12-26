import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import { Dashboard } from '../../dashboard'
import { FeedSettings } from '../../feeds/settings'
import { useBackgroundPhoto } from '../../browser/use-background-photo'
import { useAttention } from '../../browser/client'
import { findCities, getWeather } from '../../browser/weather'

const initialPanel = /^#insights(?:\/|$)/.test(location.hash)
  ? 'insights'
  : location.hash === '#quotes'
    ? 'quotes'
    : location.hash === '#feeds'
      ? 'feeds'
      : location.hash === '#settings'
        ? 'settings'
        : undefined

async function search(query: string) {
  if (query.trim()) await chrome.search.query({ text: query.trim(), disposition: 'NEW_TAB' })
}

function NewTab() {
  const { state, unavailable, dispatch, toggleSite, read, refresh, activate, reload, changeQuote } =
    useAttention()
  const photo = useBackgroundPhoto(state)
  useEffect(() => {
    // Switching tabs can focus Chrome’s address bar instead of the page.
    // Refresh only this tab so a new tab can avoid the last visible line.
    let own: chrome.tabs.Tab | undefined
    const identify = () => {
      void chrome.tabs
        .getCurrent()
        .then((tab) => {
          own = tab
          if (tab && !tab.active) activate(false)
        })
        .catch(() => {})
    }
    const onActivated = ({ tabId, windowId }: chrome.tabs.OnActivatedInfo) => {
      if (tabId === own?.id || windowId === own?.windowId) activate(tabId === own?.id)
    }
    const onAttached = (tabId: number, info: chrome.tabs.OnAttachedInfo) => {
      if (own && tabId === own.id) {
        own.windowId = info.newWindowId
        identify()
        activate(true)
      }
    }
    identify()
    chrome.tabs.onActivated.addListener(onActivated)
    chrome.tabs.onAttached.addListener(onAttached)
    return () => {
      chrome.tabs.onActivated.removeListener(onActivated)
      chrome.tabs.onAttached.removeListener(onAttached)
    }
  }, [activate])
  if (unavailable && !state) {
    return (
      <main style={{ textAlign: 'center', padding: '15vh 2rem', font: '1.1rem system-ui' }}>
        <p>Couldn’t load your local data. / Không thể tải dữ liệu trên máy.</p>
        <p>After an unpacked update, reload Attention at chrome://extensions/.</p>
        <p lang="vi">Sau khi cập nhật bản cài thủ công, hãy tải lại Attention tại chrome://extensions/.</p>
        <button style={{ padding: '1rem' }} onClick={read}>
          Retry / Thử lại
        </button>
      </main>
    )
  }
  if (!state) return null
  document.documentElement.lang = state.language
  return (
    <>
      {(reload || unavailable) && (
        <div className="ad-sync-error" role="alert">
          {reload
            ? state.language === 'vi'
              ? 'Tải lại Attention để hoàn tất cập nhật.'
              : 'Reload Attention to finish updating.'
            : state.language === 'vi'
              ? 'Không thể cập nhật dữ liệu trên máy.'
              : 'Couldn’t refresh your local data.'}
          {!reload && <button onClick={read}>{state.language === 'vi' ? 'Thử lại' : 'Retry'}</button>}
        </div>
      )}
      <Dashboard
        refresh={refresh}
        state={state}
        dispatch={dispatch}
        initialPanel={initialPanel}
        quote={state.displayedQuote ?? null}
        hiddenQuotes={state.hiddenQuotes ?? 0}
        changeQuote={changeQuote}
        photo={photo}
        feedSettings={<FeedSettings state={state} dispatch={dispatch} toggleSite={toggleSite} />}
        findCities={findCities}
        getWeather={getWeather}
        search={search}
      />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<NewTab />)
