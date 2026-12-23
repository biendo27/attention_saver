import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import { Dashboard } from '../../dashboard'
import { FeedSettings } from '../../feeds/settings'
import { useBackgroundPhoto } from '../../browser/use-background-photo'
import { useAttention } from '../../browser/client'
import { findCities, getWeather } from '../../browser/weather'

const initialPanel =
  location.hash === '#quotes'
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
  const { state, unavailable, dispatch, toggleSite, read, changeQuote } = useAttention()
  const photo = useBackgroundPhoto(state)
  useEffect(() => {
    // Switching tabs can focus Chrome’s address bar instead of the page.
    // Refresh only this tab so a new tab can avoid the last visible line.
    let ownTab: number | undefined
    void chrome.tabs
      .getCurrent()
      .then((tab) => {
        ownTab = tab?.id
      })
      .catch(() => {})
    const activate = ({ tabId }: chrome.tabs.OnActivatedInfo) => {
      if (tabId === ownTab) void read()
    }
    chrome.tabs.onActivated.addListener(activate)
    return () => chrome.tabs.onActivated.removeListener(activate)
  }, [read])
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
    <Dashboard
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
  )
}

createRoot(document.getElementById('root')!).render(<NewTab />)
