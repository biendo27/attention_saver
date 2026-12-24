// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { Collections, useQuoteEditor } from '../../src/feeds/collections'
import type { AppState, Language } from '../../src/core/contracts'
import { sites } from '../../src/feeds/catalog'
import { FeedSettings } from '../../src/feeds/settings'

it('calls grants synchronously, dispatches local changes and saves a Vietnamese list', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  const toggleSite = vi.fn(async () => {})
  const dispatch = vi.fn(async () => {})
  const render = (language: Language) => {
    const state: AppState = {
      schemaVersion: 2,
      revision: 0,
      day: '2026-12-21',
      goal: null,
      tasks: [],
      links: [],
      notes: '',
      timer: null,
      focusMs: {},
      prefs: {
        name: '',
        showClock: true,
        clock24: true,
        showGreeting: true,
        showWeather: false,
        city: null,
        celsius: true,
        showQuote: true,
        showPhoto: true,
        theme: 'system',
        focusMinutes: 25,
        breakMinutes: 5,
      },
      language,
      sites: Object.fromEntries(
        sites.map((s) => [
          s.id,
          {
            enabled: language === 'vi',
            snoozedUntil: 0,
            regions: Object.fromEntries(s.regions.map((r) => [r.id, r.defaultOn])),
            theme: 'system',
          },
        ]),
      ),
      quotes: { builtIn: true, lists: [] },
    }
    return act(async () => root.render(<FeedSettings {...{ state, toggleSite, dispatch }} />))
  }
  const button = (label: string) =>
    Array.from(mount.querySelectorAll('button')).find((b) => b.textContent === label)!
  const change = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')!.set!.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
  }
  try {
    await render('en')
    expect(mount.querySelectorAll('[role="switch"]')).toHaveLength(12)
    await act(async () => {
      mount.querySelector<HTMLInputElement>('[aria-label="Facebook"]')!.click()
      expect(toggleSite).toHaveBeenCalledWith('facebook', true)
    })
    await render('vi')
    const notice = mount.querySelector('#af-notice')!
    expect(notice.textContent).toContain('trên thiết bị')
    expect(notice.textContent).toContain('mục tiêu, trích dẫn')
    expect(notice.textContent).toContain('thời gian chờ 3 phút')
    expect(notice.querySelector('a')?.textContent).toBe('Chính sách quyền riêng tư')
    const regions = mount.querySelectorAll<HTMLInputElement>('.af-regions input')
    await act(async () => {
      regions[0].click()
      regions[1].click()
    })
    expect(dispatch).toHaveBeenCalledWith({
      type: 'site',
      siteId: 'facebook',
      patch: { regions: { 'main-feed': false } },
    })
    expect(dispatch).toHaveBeenCalledWith({
      type: 'site',
      siteId: 'facebook',
      patch: { regions: { 'home-stories': false } },
    })
    function Lists() {
      return (
        <Collections
          language="vi"
          quotes={{ builtIn: true, lists: [] }}
          editor={useQuoteEditor()}
          dispatch={dispatch}
        />
      )
    }
    await act(async () => root.render(<Lists />))
    await act(async () => button('Danh sách mới').click())
    await act(async () => change(mount.querySelector('section input[type=text]')!, 'Thử'))
    await act(async () => change(mount.querySelector('textarea')!, 'Một việc'))
    await act(async () => button('Lưu danh sách').click())
    expect(dispatch).toHaveBeenCalledWith({
      type: 'quote-list',
      previous: null,
      list: {
        name: 'Thử',
        id: expect.any(String),
        enabled: true,
        quotes: [{ text: 'Một việc', author: '' }],
      },
    })
  } finally {
    await act(async () => root.unmount())
    mount.remove()
    vi.unstubAllGlobals()
  }
})

it('preserves the focused quote across deletion and rejects CSV overflow without dropping edits', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const mount = document.createElement('div')
  document.body.append(mount)
  const root = createRoot(mount)
  function Lists() {
    return (
      <Collections
        language="en"
        quotes={{ builtIn: false, lists: [] }}
        editor={useQuoteEditor()}
        dispatch={async () => {
          throw Error('unexpected save')
        }}
      />
    )
  }
  try {
    await act(async () => root.render(<Lists />))
    await act(async () => mount.querySelector<HTMLButtonElement>('button')!.click())
    const input = mount.querySelector<HTMLInputElement>('[type=file]')!
    async function add(csv: string) {
      Object.defineProperty(input, 'files', { configurable: true, value: [new File([csv], 'quotes.csv')] })
      await act(async () => {
        input.dispatchEvent(new Event('change', { bubbles: true }))
      })
    }
    await add('First,A\nSecond,B\n"Thử\nnghiệm",C')
    const last = mount.querySelectorAll('textarea')[2]
    expect(last.value).toBe('Thử\nnghiệm')
    last.focus()
    last.setSelectionRange(1, 3)
    await act(async () => mount.querySelector<HTMLButtonElement>('[aria-label="Remove 2"]')!.click())
    expect(mount.querySelectorAll('textarea')[1]).toBe(last)
    expect(document.activeElement).toBe(last)
    expect(last.selectionStart).toBe(1)
    expect(last.selectionEnd).toBe(3)
    await add('Duplicate,A\n'.repeat(1999))
    expect(mount.querySelector('[role=alert]')?.textContent).toContain('2,000')
    expect(mount.querySelectorAll('textarea')).toHaveLength(2)
    expect(last.value).toBe('Thử\nnghiệm')
  } finally {
    await act(async () => root.unmount())
    mount.remove()
    vi.unstubAllGlobals()
  }
})
