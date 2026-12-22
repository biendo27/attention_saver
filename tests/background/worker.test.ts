import { afterEach, expect, it, vi } from 'vitest'
import { installWorker } from '../../src/background/worker'
import type { AppState } from '../../src/core/contracts'
import type { Reply } from '../../src/core/protocol'

const getURL = (page: string) => 'chrome-extension://attention/' + page
const ui = { id: 'attention', url: getURL('newtab.html#feeds'), frameId: 0 }
const host = { ...ui, url: 'https://www.facebook.com/', tab: { id: 7 } }
const read = { kind: 'read' }
const view = { kind: 'site-view', card: true }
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
  const memory: Record<string, unknown> = {}
  const session = {
    get: async (key: string) => ({ [key]: structuredClone(memory[key]) }),
    set: async (values: Record<string, unknown>) => {
      Object.assign(memory, structuredClone(values))
    },
  }
  let quoteVisibility: unknown
  const local = {
    setAccessLevel: async ({ accessLevel }: { accessLevel: string }) => {
      trusted = accessLevel === 'TRUSTED_CONTEXTS'
    },
    get: async () => {
      expect(trusted).toBe(true)
      return structuredClone({ attention, quoteVisibility })
    },
    set: async (value: { attention?: AppState; quoteVisibility?: unknown }) => {
      if (value.attention) attention = structuredClone(value.attention)
      if (value.quoteVisibility) quoteVisibility = structuredClone(value.quoteVisibility)
    },
  }
  const alarms = {
    get: async () => ({ scheduledTime: alarm }),
    create: async (_: string, { when }: { when: number }) => {
      alarm = when
    },
    onAlarm: event(),
  }
  vi.stubGlobal('chrome', { runtime, permissions, tabs, scripting, storage: { local, session }, alarms })
  installWorker()
  function send(message: unknown, sender: unknown = ui) {
    const listener = runtime.onMessage.addListener.mock.calls.at(-1)![0]
    return new Promise<Reply<unknown>>((resolve) => expect(listener(message, sender, resolve)).toBe(true))
  }
  return {
    send,
    session,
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
  const { send, state, scripts, permissions, scripting, tabs } = startBrowser()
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
  expect((await send({ kind: 'snooze', minutes: 5 }, host)).ok).toBe(false)
  expect(state().sites.facebook.snoozedUntil).toBe(0)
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
  const pause = {
    kind: 'change',
    action: { type: 'site', siteId: 'facebook', patch: { snoozedUntil: Date.now() + 300000 } },
  }
  expect((await send(pause, host)).ok).toBe(false)
  expect((await send(pause)).ok).toBe(true)
  expect(alarm()).toBe(Date.now() + 300000)
  vi.setSystemTime(alarm())
  alarms.onAlarm.addListener.mock.calls[0][0]({ name: 'attention' })
  await send(read)
  expect(state().sites.facebook.snoozedUntil).toBe(0)
  expect(alarm()).toBe(timerDeadline)
})

it('allows quote commands only in the appropriate document and never exposes the collection to a site', async () => {
  const { send, state, permissions, tabs } = startBrowser()
  const site = { ...host, documentId: 'doc-host' }
  const dashboard = { ...ui, documentId: 'doc-ui', tab: { id: 11 } }
  const popup = { ...ui, url: getURL('popup.html') }
  const next = { kind: 'tab-quote', command: 'next' }
  const card = { kind: 'site-quote', command: 'next' }
  expect((await send(next, site)).ok).toBe(false)
  expect((await send(next, popup)).ok).toBe(false)
  expect((await send(card, dashboard)).ok).toBe(false)
  expect((await send({ ...card, command: 'restore' }, site)).ok).toBe(false)
  expect(await send({ ...card, command: 'settings' }, site)).toEqual({ ok: true, data: null })
  expect(tabs.create).not.toHaveBeenCalled()
  permissions.contains.mockResolvedValue(true)
  await send(enable, dashboard)
  const reply = await send(view, site)
  expect(reply.ok).toBe(true)
  if (!reply.ok) throw Error()
  const first = (reply.data as { quote: { text: string } }).quote.text
  const result = await send({ ...card, command: 'dark', siteId: 'youtube' }, site)
  expect(result).toMatchObject({
    ok: true,
    data: { siteId: 'facebook', quote: { text: first }, preferences: { theme: 'dark' } },
  })
  if (result.ok) {
    for (const name of ['quotes', 'quoteVisibility', 'hiddenQuotes', 'displayedQuote', 'notes', 'prefs'])
      expect(result.data).not.toHaveProperty(name)
  }
  expect(state().sites.youtube.theme).toBe('system')
  expect((await send({ ...card, command: 'hide', expected: 'wrong' }, site)).ok).toBe(false)
  expect(await send(card, site)).not.toMatchObject({ data: { quote: { text: first } } })
  expect((await send({ ...card, command: 'hide', expected: first }, site)).ok).toBe(false)
  expect((await send({ ...card, command: 'settings' }, site)).ok).toBe(true)
  expect(tabs.create).toHaveBeenCalledWith({ url: getURL('newtab.html#quotes') })
  expect(await send(read, dashboard)).toMatchObject({ ok: true, data: { hiddenQuotes: 0 } })
})

it('keeps one choice through worker restarts, honors per-line visibility across documents, and prunes deleted custom text', async () => {
  const { send, state } = startBrowser()
  const doc = { ...ui, tab: { id: 4 }, documentId: 'first' }
  const next = { ...doc, documentId: 'second' }
  const list = {
    id: 'only',
    name: 'Own',
    enabled: true,
    quotes: [{ text: 'A private reminder', author: 'Test' }],
  }
  const update = (lists: (typeof list)[]) => ({
    kind: 'change',
    action: { type: 'quotes', value: { builtIn: false, lists } },
  })
  expect(await send(update([list]), doc)).toMatchObject({
    ok: true,
    data: { displayedQuote: { text: 'A private reminder', hasNext: false } },
  })
  const revision = state().revision
  const hide = { kind: 'tab-quote', command: 'hide', expected: list.quotes[0].text }
  expect(await send(hide, doc)).toMatchObject({
    ok: true,
    data: { hiddenQuotes: 1, displayedQuote: { enabled: false } },
  })
  installWorker()
  expect(await send(read, doc)).toMatchObject({
    ok: true,
    data: { hiddenQuotes: 1, displayedQuote: { text: list.quotes[0].text, enabled: false } },
  })
  expect(await send(read, next)).toMatchObject({ ok: true, data: { hiddenQuotes: 1, displayedQuote: null } })
  expect(state().revision).toBe(revision)
  expect(await send(update([]), next)).toMatchObject({
    ok: true,
    data: { hiddenQuotes: 0, displayedQuote: null },
  })
  expect(await send(update([list]), next)).toMatchObject({
    ok: true,
    data: { hiddenQuotes: 0, displayedQuote: { enabled: true } },
  })
})

it('keeps a session-storage error from shuffling a visible line or breaking a local save', async () => {
  const { send, session, state } = startBrowser()
  vi.spyOn(session, 'get').mockRejectedValue(Error('read unavailable'))
  vi.spyOn(session, 'set').mockRejectedValue(Error('quota'))
  const first = await send(read)
  expect(first).toMatchObject({ ok: true, data: { displayedQuote: { enabled: true } } })
  for (let i = 0; i < 4; i++) expect(await send(read)).toEqual(first)
  expect((await send({ kind: 'change', action: { type: 'notes', text: 'Saved', previous: '' } })).ok).toBe(
    true,
  )
  expect(state().notes).toBe('Saved')
  expect(session.get).toHaveBeenCalledTimes(1)
  expect(session.set).toHaveBeenCalledTimes(1)
})

it('prunes closed tabs while retaining the quote of an older open tab', async () => {
  const { send, session } = startBrowser()
  // The fake browser lists tab 7 as the only surviving tab.
  const doc = (id: number) => ({ ...ui, tab: { id }, documentId: 'page-' + id })
  const original = await send(read, doc(7))
  for (let id = 20; id <= 147; id++) expect((await send(read, doc(id))).ok).toBe(true)
  const key = 'quoteSlots:newtab'
  expect((await session.get(key))[key]).toMatchObject([{ tab: 147 }, { tab: 7 }])
  expect(await send(read, doc(7))).toEqual(original)
})
