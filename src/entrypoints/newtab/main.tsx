import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import { Dashboard } from '../../dashboard'
import { FeedSettings } from '../../feeds/settings'
import { dailyQuote } from '../../feeds/quotes'
import { photoForDay } from '../../browser/photos'
import { useAttention } from '../../browser/client'
import { findCities, getWeather } from '../../browser/weather'

const initialPanel =
  location.hash === '#feeds' ? 'feeds' : location.hash === '#settings' ? 'settings' : undefined

async function search(query: string) {
  if (query.trim()) await chrome.search.query({ text: query.trim(), disposition: 'CURRENT_TAB' })
}

function NewTab() {
  const { state, unavailable, dispatch, toggleSite, read } = useAttention()
  if (unavailable && !state) {
    return (
      <main style={{ textAlign: 'center', padding: '15vh 2rem', font: '1.1rem system-ui' }}>
        <p>Couldn’t load your local data. / Không thể tải dữ liệu trên máy.</p>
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
      quote={dailyQuote(state.language, state.quotes, Date.now())}
      photoUrl={photoForDay(state.day)}
      feedSettings={<FeedSettings state={state} dispatch={dispatch} toggleSite={toggleSite} />}
      findCities={findCities}
      getWeather={getWeather}
      search={search}
    />
  )
}

createRoot(document.getElementById('root')!).render(<NewTab />)
