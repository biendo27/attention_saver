// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import type { InsightMessage } from '../../src/insights/protocol'
import { uiVersion, type UiMessage } from '../../src/core/protocol'

afterEach(() => vi.unstubAllGlobals())

it('changes language, retries a denied grant and opens feed settings', async () => {
  document.body.innerHTML = '<div id="root"></div>'
  const data = {
    schemaVersion: 2,
    uiVersion,
    theme: 'system',
    revision: 1,
    language: 'en',
    sites: { facebook: { enabled: false, snoozedUntil: 0 } },
  }
  const sendMessage = vi.fn(async (message: UiMessage | InsightMessage) => {
    if (message.kind === 'insights' && message.body.op === 'popup') return { ok: true, data: null }
    if (message.kind === 'change') {
      data.revision++
      const action = message.action
      if (action.type === 'language') data.language = action.value
      if (action.type === 'site' && action.siteId === 'facebook') {
        if (!(await request())) return { ok: false, error: 'Permission denied' }
        data.sites.facebook.enabled = !!action.patch.enabled
      }
    }
    return { ok: true, data: structuredClone(data) }
  })
  const disconnect = vi.fn()
  const connect = vi.fn(() => ({ disconnect, onDisconnect: { addListener: vi.fn() } }))
  const create = vi.fn()
  const request = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('chrome', {
    tabs: { create },
    storage: { onChanged: { addListener: vi.fn(), removeListener: vi.fn() } },
    runtime: { connect, sendMessage, getURL: (path: string) => 'chrome-extension://test/' + path },
  })
  await act(async () => {
    await import('../../src/entrypoints/popup/main')
  })
  const language = document.querySelector('[role=radiogroup]')!
  const selected = () => language.querySelector<HTMLInputElement>('input:checked')?.value
  const click = async (selector: string) =>
    act(async () => {
      document.querySelector<HTMLElement>(selector)!.click()
    })
  expect(selected()).toBe('en')
  expect(request).not.toHaveBeenCalled()
  await click('input[value="vi"]')
  expect(selected()).toBe('vi')
  expect(document.documentElement.lang).toBe('vi')
  expect(language.getAttribute('aria-label')).toBe('Ngôn ngữ')
  await click('button.summary')
  const facebook = '[role=switch][aria-label=Facebook]'
  await click(facebook)
  expect(document.querySelector('[role=alert]')?.textContent).toContain('cho phép')
  expect(data.sites.facebook.enabled).toBe(false)
  await click(facebook)
  expect(document.querySelector('[role=status]')?.textContent).toContain('Đang lọc 1 trang')
  expect(document.querySelector('[role=alert]')).toBeNull()
  await click('button.settings')
  expect(create).toHaveBeenCalledWith({ url: 'chrome-extension://test/newtab.html#feeds' })
  expect(connect).toHaveBeenCalledWith({ name: 'attention-toolbar' })
  window.dispatchEvent(new Event('pagehide'))
  expect(disconnect).toHaveBeenCalledOnce()
})
