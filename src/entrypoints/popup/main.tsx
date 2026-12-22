import '@fontsource-variable/inter/index.css'
import './popup.css'
import { ArrowUpRight, Check, ShieldCheck, ShieldPlus, SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useAttention } from '../../browser/client'

const copy = {
  en: {
    language: 'Language',
    enable: 'Enable Facebook protection',
    enabled: 'Facebook protection on',
    paused: 'Feeds paused until',
    locked: 'Videos still locked',
    settings: 'Feeds & quotes',
    retry: 'Try again',
    loading: 'Loading…',
    failed: 'Couldn’t save. Try again.',
    unavailable: 'Settings unavailable.',
    denied: 'Allow access to Facebook to enable protection.',
    tabFailed: 'Couldn’t open settings.',
  },
  vi: {
    language: 'Ngôn ngữ',
    enable: 'Bật bảo vệ Facebook',
    enabled: 'Đã bật bảo vệ Facebook',
    paused: 'Tạm hiện bảng tin đến',
    locked: 'Vẫn khóa video',
    settings: 'Bảng tin và trích dẫn',
    retry: 'Thử lại',
    loading: 'Đang tải…',
    failed: 'Không thể lưu. Vui lòng thử lại.',
    unavailable: 'Không thể tải cài đặt.',
    denied: 'Hãy cho phép truy cập Facebook để bật bảo vệ.',
    tabFailed: 'Không thể mở cài đặt.',
  },
}

function Popup() {
  const { state, unavailable, read, dispatch, toggleSite } = useAttention()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<'failed' | 'denied' | 'tabFailed' | null>(null)
  const language = state?.language ?? 'en'
  const t = copy[language]
  const until = state?.sites.facebook.snoozedUntil ?? 0
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  async function run(action: () => Promise<unknown>, failure: 'failed' | 'tabFailed' = 'failed') {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'Permission denied' ? 'denied' : failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main>
      <h1>
        <img src="/icon/96.png" width="32" height="32" alt="" />
        Attention
      </h1>
      {unavailable ? (
        <>
          <p role="alert">{t.unavailable}</p>
          <button onClick={read}>{t.retry}</button>
        </>
      ) : !state ? (
        <p role="status">{t.loading}</p>
      ) : (
        <>
          <fieldset disabled={busy}>
            <legend>{t.language}</legend>
            <div className="choices">
              {(['en', 'vi'] as const).map((value) => (
                <label key={value} lang={value}>
                  <input
                    type="radio"
                    name="language"
                    value={value}
                    checked={language === value}
                    onChange={() => run(() => dispatch({ type: 'language', value }))}
                  />
                  <Check aria-hidden />
                  {value === 'en' ? 'English' : 'Tiếng Việt'}
                </label>
              ))}
            </div>
          </fieldset>
          {state.sites.facebook.enabled ? (
            <div className="enabled" role="status">
              <ShieldCheck aria-hidden />
              {until > Date.now() ? (
                <span>
                  {t.paused}{' '}
                  {new Date(until).toLocaleTimeString(language, { hour: '2-digit', minute: '2-digit' })}
                  <small>{t.locked}</small>
                </span>
              ) : (
                t.enabled
              )}
            </div>
          ) : (
            <button disabled={busy} onClick={() => run(() => toggleSite('facebook', true))}>
              <ShieldPlus aria-hidden />
              {t.enable}
            </button>
          )}
          <button
            className="settings"
            disabled={busy}
            onClick={() =>
              run(() => chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html#feeds') }), 'tabFailed')
            }
          >
            <SlidersHorizontal aria-hidden />
            {t.settings}
            <ArrowUpRight size={16} aria-hidden />
          </button>
          {error && <p role="alert">{t[error]}</p>}
        </>
      )}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<Popup />)
