import { afterEach, expect, it, vi } from 'vitest'
import { installWorker } from '../../src/background/worker'
import type { AppState } from '../../src/core/contracts'
import type { Reply } from '../../src/core/protocol'

const getURL = (page: string) => 'chrome-extension://attention/' + page
const ui = { id: 'attention', url: getURL('newtab.html#feeds'), frameId: 0 }
const host = { ...ui, url: 'https://www.facebook.com/', tab: { id: 7 } }
const read = { kind: 'read' }
const view = { kind: 'site-view' }
const enable = { kind: 'change', action: { type: 'site', siteId: 'facebook', patch: { enabled: true } } }

function startBrowser() {
  let attention: AppState
  let trusted = false
  let alarm: number
  let scripts: chrome.scripting.RegisteredContentScript[] = []
  const event = () => ({ addListener: vi.fn() })
  const runtime = { id: 'attention', getURL, onMessage: event(), onStartup: event(), onInstalled: event() }
  const permissions = {
    contains: vi.fn(async () => false),
    request: vi.fn(async () => true),
    remove: vi.fn(async () => true),
    onAdded: event(),
    onRemoved: event(),
  }
  const tabs = {
    query: async () => [{ id: 7 }],
    sendMessage: vi.fn(async () => {}),
    create: vi.fn(async () => {}),
    update: vi.fn(async () => {}),
  }
  const scripting = {
    getRegisteredContentScripts: async () => scripts,
    registerContentScripts: async (entries: typeof scripts) => {
      scripts.push(...entries)
    },
    unregisterContentScripts: async ({ ids }: { ids: string[] }) => {
      scripts = scripts.filter((s) => !ids.includes(s.id))
    },
    executeScript: vi.fn(async () => {}),
  }
  const local = {
    setAccessLevel: async ({ accessLevel }: { accessLevel: string }) => {
      trusted = accessLevel === 'TRUSTED_CONTEXTS'
    },
    get: async () => {
      expect(trusted).toBe(true)
      return structuredClone({ attention })
    },
    set: async (value: { attention: AppState }) => {
      attention = structuredClone(value.attention)
    },
  }
  const alarms = {
    get: async () => ({ scheduledTime: alarm }),
    create: async (_: string, { when }: { when: number }) => {
      alarm = when
    },
    onAlarm: event(),
  }
  vi.stubGlobal('chrome', { runtime, permissions, tabs, scripting, storage: { local }, alarms })
  installWorker()
  function send(message: unknown, sender: unknown = ui) {
    const listener = runtime.onMessage.addListener.mock.calls.at(-1)![0]
    return new Promise<Reply<unknown>>((resolve) => expect(listener(message, sender, resolve)).toBe(true))
  }
  return {
    send,
    permissions,
    tabs,
    scripting,
    alarms,
    state: () => attention,
    scripts: () => scripts,
    alarm: () => alarm,
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('rejects forged callers, cross-role commands and ungranted enables', async () => {
  const { send, scripts, state, permissions } = startBrowser()
  for (const sender of [
    { ...ui, id: 'other' },
    { ...ui, frameId: 1 },
    host,
    { ...ui, url: getURL('other.html') },
  ]) {
    expect((await send(read, sender)).ok).toBe(false)
  }
  for (const sender of [
    ui,
    { ...host, frameId: 1 },
    { ...host, url: 'http://www.facebook.com/' },
    { ...host, url: 'https://facebook.com.invalid/' },
    { ...host, tab: undefined },
  ]) {
    expect((await send(view, sender)).ok).toBe(false)
  }
  expect((await send(enable, host)).ok).toBe(false)
  expect(permissions.request).not.toHaveBeenCalled()
  permissions.request.mockResolvedValueOnce(false)
  expect(await send(enable)).toEqual({ ok: false, error: 'Permission denied' })
  expect((await send(enable)).ok).toBe(false)
  expect(scripts()).toEqual([])
  expect(await send(view, host)).toEqual({ ok: true, data: null })
  const language = { kind: 'change', action: { type: 'language', value: 'vi' } }
  expect((await send(language)).ok).toBe(false)
  expect((await send(language, { ...ui, url: getURL('popup.html') })).ok).toBe(true)
  expect(state().language).toBe('vi')
})

it('keeps private data local, injects on grant and detaches after withdrawal', async () => {
  const { send, state, scripts, permissions, scripting, tabs, alarm } = startBrowser()
  vi.useFakeTimers()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  expect(scripts()).toMatchObject([
    { id: 'attention-facebook', runAt: 'document_start', persistAcrossSessions: true, js: ['attention.js'] },
  ])
  expect(scripting.executeScript).toHaveBeenCalledWith({ target: { tabId: 7 }, files: ['attention.js'] })
  await send({ kind: 'change', action: { type: 'notes', text: 'private', previous: '' } })
  await send({
    kind: 'change',
    action: { type: 'goal', day: state().day, expectedId: null, text: 'Write', url: 'https://private.test' },
  })
  const response = await send(view, host)
  expect(response).toMatchObject({ ok: true, data: { goal: { text: 'Write', done: false } } })
  expect(JSON.stringify(response)).not.toMatch(/private|notes|links|tasks|url|focusMs/)
  expect((await send({ kind: 'snooze', minutes: 60 }, host)).ok).toBe(false)
  await send({ kind: 'snooze', minutes: 5 }, host)
  expect(state().sites.facebook.snoozedUntil).toBe(Date.now() + 300000)
  expect(alarm()).toBeLessThanOrEqual(Date.now() + 300000)
  permissions.contains.mockResolvedValue(false)
  tabs.sendMessage.mockClear()
  permissions.onRemoved.addListener.mock.calls[0][0]()
  expect(await send(view, host)).toEqual({ ok: true, data: null })
  expect(state().sites.facebook.enabled).toBe(false)
  expect(scripts()).toEqual([])
  expect(tabs.sendMessage).toHaveBeenCalled()
})

it('serializes writes, handles retries across restart and preserves future data', async () => {
  const { send, state, tabs, permissions } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  await Promise.all([
    send({ kind: 'change', action: { type: 'notes', text: 'keep', previous: '' } }),
    send({
      kind: 'change',
      action: { type: 'goal', day: state().day, expectedId: null, text: 'Work', url: 'https://work.test' },
    }),
  ])
  expect(state().notes).toBe('keep')
  const work = { kind: 'work', requestId: 'once', goalId: state().goal!.id }
  await send(work, host)
  const timer = state().timer
  expect(timer?.phase).toBe('focus')
  installWorker()
  await send(work, host)
  expect(tabs.update).toHaveBeenCalledExactlyOnceWith(7, { url: 'https://work.test' })
  await send({ kind: 'change', action: { type: 'start', goalId: work.goalId, requestId: 'again' } })
  expect(tabs.create).toHaveBeenCalledExactlyOnceWith({ url: 'https://work.test' })
  expect(state().timer).toEqual(timer)
  Object.assign(state(), { schemaVersion: 9 })
  expect((await send(read)).ok).toBe(false)
  expect(state().schemaVersion).toBe(9)
})

it('routes work without a URL in the sender tab and clears expired snoozes on alarm', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 2, 4, 10))
  const { send, state, tabs, permissions, alarms, alarm } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  await send({ kind: 'work', requestId: 'no-goal', goalId: null }, host)
  expect(tabs.update).toHaveBeenLastCalledWith(7, { url: getURL('newtab.html#goal') })
  expect(state().timer).toBeNull()
  await send({
    kind: 'change',
    action: { type: 'goal', text: 'Write', day: state().day, expectedId: null, url: '' },
  })
  await send({ kind: 'work', requestId: 'focus', goalId: state().goal!.id }, host)
  expect(tabs.update).toHaveBeenLastCalledWith(7, { url: getURL('newtab.html') })
  const timerDeadline = alarm()
  await send({ kind: 'snooze', minutes: 5 }, host)
  expect(alarm()).toBe(Date.now() + 300000)
  vi.setSystemTime(alarm())
  alarms.onAlarm.addListener.mock.calls[0][0]({ name: 'attention' })
  await send(read)
  expect(state().sites.facebook.snoozedUntil).toBe(0)
  expect(alarm()).toBe(timerDeadline)
})
