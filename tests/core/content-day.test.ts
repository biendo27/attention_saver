// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { send, sendPopup, uiVersion, type SiteSignal, type SiteSnapshot } from '../../src/core/protocol'

vi.mock('wxt/utils/define-unlisted-script', () => ({
  defineUnlistedScript: (callback: () => void) => callback,
}))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

it('recovers when a rollover signal supersedes the first reply and the worker disconnects', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 20, 3, 59, 59))
  const previous: SiteSnapshot = {
    revision: 1,
    language: 'en',
    siteId: 'hackernews',
    goal: { text: 'Yesterday', done: false },
    goalId: 'old',
    quote: null,
    preferences: { enabled: true, regions: {}, theme: 'system', snoozedUntil: 0 },
  }
  const fresh = { ok: true, data: { ...previous, revision: 2, goal: null, goalId: null } }
  let notify: (signal: SiteSignal) => void
  const sendMessage = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, data: previous })
    .mockResolvedValueOnce({ ok: true, data: previous })
    .mockImplementationOnce(async () => {
      notify({ kind: 'attention-refresh' })
      return fresh
    })
    .mockRejectedValueOnce(new Error('Worker restarted'))
    .mockResolvedValue(fresh)
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'test',
      sendMessage,
      onMessage: {
        addListener: (listener: typeof notify) => {
          notify = listener
        },
        removeListener: vi.fn(),
      },
    },
  })
  document.body.innerHTML = '<table class="itemlist"></table>'
  const root = vi.spyOn(HTMLElement.prototype, 'attachShadow')
  const { default: start } = await import('../../src/entrypoints/attention')
  const run = start as unknown as () => void
  // A persistent script registered before opt-in must not inspect the page.
  run()
  expect(sendMessage).not.toHaveBeenCalled()
  expect(root).not.toHaveBeenCalled()
  vi.stubGlobal('__attentionSiteOptIn', true)
  run()
  await vi.advanceTimersByTimeAsync(0)
  const title = (root.mock.results[0].value as ShadowRoot).querySelector('h2')!
  expect(title.textContent).toBe('Yesterday')
  await vi.advanceTimersByTimeAsync(1000)
  expect(sendMessage).toHaveBeenNthCalledWith(1, { kind: 'site-view', card: false })
  for (const call of [2, 3, 4])
    expect(sendMessage).toHaveBeenNthCalledWith(call, { kind: 'site-view', card: true, visit: 1 })
  expect(sendMessage).toHaveBeenCalledTimes(4)
  await vi.advanceTimersByTimeAsync(60_000)
  expect(title.textContent).toBe('Choose your priority for today')
  notify!({ kind: 'attention-detach' })
  expect(document.querySelector('attention-feed')).toBeNull()
})

it('blocks stale worker settings before a new tab can resume forecasts', async () => {
  const sendMessage = vi.fn()
  vi.stubGlobal('chrome', { runtime: { sendMessage } })
  sendMessage.mockResolvedValueOnce({ ok: true, data: { schemaVersion: 1, prefs: { showWeather: true } } })
  await expect(send({ kind: 'read' })).rejects.toThrow('Reload Attention')
  sendMessage.mockResolvedValueOnce({ ok: true, data: { schemaVersion: 2, prefs: { showWeather: false } } })
  await expect(send({ kind: 'read' })).rejects.toThrow('Reload Attention')
  sendMessage.mockResolvedValueOnce({
    ok: true,
    data: { schemaVersion: 2, uiVersion: 1, prefs: { showWeather: false } },
  })
  await expect(send({ kind: 'read' })).rejects.toThrow('Reload Attention')
  sendMessage.mockResolvedValueOnce({ ok: true, data: { schemaVersion: 2, sites: {}, theme: 'system' } })
  await expect(sendPopup({ kind: 'read' })).rejects.toThrow('Reload Attention')
  sendMessage.mockResolvedValueOnce({
    ok: true,
    data: { schemaVersion: 2, uiVersion, prefs: { showWeather: false } },
  })
  await expect(send({ kind: 'read' })).resolves.toMatchObject({ prefs: { showWeather: false } })
})
