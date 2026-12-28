import { useState } from 'react'
import './recovery.css'

const copy = {
  en: {
    title: 'Can’t open your workspace',
    help: 'Attention couldn’t read your local data. Keep the extension installed to avoid losing saved work.',
    retry: 'Try again',
    pending: 'Trying again…',
    failed: 'Still unavailable. Restart Chrome and try again.',
    updated: 'If you updated an unpacked copy, reload Attention at',
  },
  vi: {
    title: 'Chưa thể mở không gian làm việc',
    help: 'Attention chưa đọc được dữ liệu trên máy. Hãy giữ nguyên tiện ích để tránh mất dữ liệu đã lưu.',
    retry: 'Thử lại',
    pending: 'Đang thử lại…',
    failed: 'Vẫn chưa đọc được dữ liệu. Hãy khởi động lại Chrome rồi thử lại.',
    updated: 'Nếu vừa cập nhật bản cài thủ công, hãy tải lại Attention tại',
  },
}

export function Recovery({ read, reload }: { read: () => Promise<boolean>; reload: boolean }) {
  const [status, setStatus] = useState<'ready' | 'pending' | 'failed'>('ready')
  // The saved language is part of the unavailable workspace.
  const lang = navigator.language.startsWith('vi') ? 'vi' : 'en'
  const t = copy[lang]
  const pending = status === 'pending'
  async function retry() {
    if (pending) return
    setStatus('pending')
    if (!(await read())) setStatus('failed')
  }
  return (
    <main className="ad-recovery" lang={lang}>
      <div>
        <header>
          <img alt="" width="36" height="36" src="/icon/96.png" />
          Attention
        </header>
        <h1>{t.title}</h1>
        <p>{t.help}</p>
        <button type="button" onClick={retry} aria-disabled={pending}>
          {pending ? t.pending : t.retry}
        </button>
        <div role="status">
          {status === 'failed' && <p>{t.failed}</p>}
          {(reload || status === 'failed') && (
            <p>
              {t.updated} <code>chrome://extensions/</code>
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
