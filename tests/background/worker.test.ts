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
    onActivated: event(),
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
  vi.restoreAllMocks()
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

it('does not revoke a committed filter after a later enable request fails validation', async () => {
  const { send, state, permissions } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  const invalid = { ...enable, action: { ...enable.action, patch: { enabled: true, unexpected: true } } }
  expect(await send(invalid)).toMatchObject({ ok: false })
  expect(state().sites.facebook.enabled).toBe(true)
  expect(permissions.remove).not.toHaveBeenCalled()
})

it('keeps private data local, injects on grant and detaches after withdrawal', async () => {
  const { send, state, scripts, permissions, scripting, tabs } = startBrowser()
  vi.useFakeTimers()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  expect(scripts()).toMatchObject([
    {
      id: 'attention-facebook',
      runAt: 'document_start',
      persistAcrossSessions: true,
      js: ['site-opt-in.js', 'attention.js'],
    },
  ])
  expect(scripting.executeScript).toHaveBeenCalledWith({
    target: { tabId: 7 },
    files: ['site-opt-in.js', 'attention.js'],
  })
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

it('retires pre-disclosure scripts and weather once, preserving work and later choices', async () => {
  const { send, state, scripts, scripting, permissions } = startBrowser()
  await send(read)
  permissions.contains.mockResolvedValue(true)
  const city = { name: 'Hanoi', latitude: 21, longitude: 105 }
  Object.assign(state(), { schemaVersion: 1, notes: 'keep me' })
  Object.assign(state().prefs, { city, showWeather: true, theme: 'sun' })
  Object.assign(state().sites.facebook, { enabled: true, theme: 'dark' })
  scripts().push({ id: 'attention-facebook', js: ['attention.js'] })
  installWorker()
  expect(await send(view, host)).toEqual({ ok: true, data: null })
  expect(scripts()).toEqual([])
  expect(scripting.executeScript).not.toHaveBeenCalled()
  expect(state()).toMatchObject({
    schemaVersion: 2,
    notes: 'keep me',
    prefs: { city, showWeather: false, theme: 'sun' },
    sites: { facebook: { enabled: false, theme: 'dark' } },
  })
  await send(enable)
  await send({ kind: 'change', action: { type: 'preferences', patch: { showWeather: true } } })
  installWorker()
  await send(read)
  expect(state().prefs.showWeather).toBe(true)
  expect(state().sites.facebook.enabled).toBe(true)
  permissions.contains.mockResolvedValue(false)
  permissions.onRemoved.addListener.mock.calls.at(-1)![0]()
  await send(read)
  expect(state().prefs).toMatchObject({ showWeather: false, city })
  expect(state().sites.facebook.enabled).toBe(false)
})

it('notifies the activated frame without counting a background feed or disclosing site data', async () => {
  const { send, permissions, tabs, session } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  const message = { ...view, visit: 1 }
  const key = 'quoteSlots:facebook'
  await send(message, { ...host, tab: { id: 7, active: false } })
  expect((await session.get(key))[key]).toBeUndefined()
  tabs.sendMessage.mockClear()
  tabs.onActivated.addListener.mock.calls[0][0]({ tabId: 7 })
  expect(tabs.sendMessage).toHaveBeenCalledExactlyOnceWith(7, { kind: 'attention-activated' }, { frameId: 0 })
  for (let i = 0; i < 2; i++) await send(message, { ...host, tab: { id: 7, active: true } })
  expect((await session.get(key))[key]).toMatchObject({ visits: [expect.any(Number)] })
})

it('inherits the dashboard theme only for sites without a manual override', async () => {
  const { send, state, permissions, tabs } = startBrowser()
  const popup = { ...ui, url: getURL('popup.html') }
  const siteView = { kind: 'site-view', card: false }
  permissions.contains.mockResolvedValue(true)
  await send(enable, popup)
  const preferences = state().sites.facebook
  const dark = { kind: 'change', action: { type: 'preferences', patch: { theme: 'dark' } } }
  tabs.sendMessage.mockClear()
  expect((await send(dark, popup)).ok).toBe(true)
  expect(tabs.sendMessage).toHaveBeenCalledWith(7, { kind: 'attention-refresh' }, { frameId: 0 })
  expect(await send(siteView, host)).toMatchObject({ ok: true, data: { preferences: { theme: 'dark' } } })
  expect(state().sites.facebook).toEqual(preferences)
  await send(
    { kind: 'change', action: { type: 'site', siteId: 'facebook', patch: { theme: 'light' } } },
    popup,
  )
  expect(await send(siteView, host)).toMatchObject({ ok: true, data: { preferences: { theme: 'light' } } })
  expect(state().prefs.theme).toBe('dark')
})

it('schedules the solar theme transition without sending the saved city to a site', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-03-04T11:10:00Z'))
  const { send, state, permissions, tabs, alarm, alarms } = startBrowser()
  const popup = { ...ui, url: getURL('popup.html') }
  const siteView = { kind: 'site-view', card: false }
  permissions.contains.mockResolvedValue(true)
  await send(enable, popup)
  const previousAlarm = alarm()
  const city = { name: 'Bangkok', latitude: 13.7563, longitude: 100.5018 }
  await send({ kind: 'change', action: { type: 'preferences', patch: { theme: 'sun', city } } }, popup)
  const response = await send(siteView, host)
  expect(response).toMatchObject({ ok: true, data: { preferences: { theme: 'light' } } })
  if (response.ok) {
    expect(Object.keys(response.data as object).sort()).toEqual(
      ['revision', 'language', 'siteId', 'preferences', 'goal', 'goalId', 'quote'].sort(),
    )
    expect(JSON.stringify(response.data)).not.toMatch(/Bangkok|latitude|longitude/)
  }
  expect(alarm()).toBeGreaterThan(Date.now())
  expect(alarm()).toBeLessThan(previousAlarm)
  vi.setSystemTime(alarm() + 1000)
  tabs.sendMessage.mockClear()
  alarms.onAlarm.addListener.mock.calls[0][0]({ name: 'attention' })
  await send(read, popup)
  expect(tabs.sendMessage).toHaveBeenCalledWith(7, { kind: 'attention-refresh' }, { frameId: 0 })
  expect(await send(siteView, host)).toMatchObject({ ok: true, data: { preferences: { theme: 'dark' } } })
  expect(state().sites.facebook.theme).toBe('system')
  expect(state().prefs.city).toEqual(city)
  expect(alarm()).toBeGreaterThan(Date.now())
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
  await send({ kind: 'change', action: { type: 'quote-built-in', enabled: false } }, popup)
  const update = (lists: (typeof list)[]) => ({
    kind: 'change',
    action: { type: 'quote-list', previous: lists.length ? null : list, list: lists[0] ?? null },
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
  expect((await session.get(key))[key]).toMatchObject({ slots: [{ tab: 147 }, { tab: 7 }] })
  expect(await send(read, doc(7))).toEqual(original)
})

const popup = { ...ui, url: getURL('popup.html') }
async function customQuotes(
  send: ReturnType<typeof startBrowser>['send'],
  texts: string[],
  previous?: string[],
) {
  const make = (values: string[]) => ({
    id: 'cycle',
    name: 'Draw cycle',
    enabled: true,
    quotes: values.map((text) => ({ text, author: '' })),
  })
  await send({ kind: 'change', action: { type: 'quote-built-in', enabled: false } }, popup)
  expect(
    (
      await send(
        {
          kind: 'change',
          action: { type: 'quote-list', previous: previous ? make(previous) : null, list: make(texts) },
        },
        popup,
      )
    ).ok,
  ).toBe(true)
}

it('draws a full cycle across reloads and Next, preserving existing documents and worker restarts', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { send, session } = startBrowser()
  const texts = Array.from({ length: 205 }, (_, index) => `Prompt number ${index + 1}`)
  await customQuotes(send, texts)
  const doc = { ...ui, tab: { id: 7, active: true }, documentId: 'first' }
  const reload = { ...doc, documentId: 'second' }
  const other = { ...doc, tab: { id: 8, active: true }, documentId: 'other' }
  const next = { kind: 'tab-quote', command: 'next' }
  await expect(send(read, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[0] } } })
  await expect(send(next, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[1] } } })
  await expect(send(read, reload)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[2] } } })
  await expect(send(read, other)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[3] } } })
  installWorker()
  await expect(send(read, reload)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[2] } } })
  await expect(send(read, other)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[3] } } })
  await expect(send(next, other)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[4] } } })
  for (const text of texts.slice(5)) {
    await expect(send(next, other)).resolves.toMatchObject({ data: { displayedQuote: { text } } })
  }
  const key = 'quoteSlots:newtab'
  const history = (await session.get(key))[key] as { drawn: string[] }
  expect(history.drawn).toHaveLength(texts.length)
  expect(history.drawn.every((id) => /^custom#[\da-f]{64}$/.test(id))).toBe(true)
  await expect(send(next, other)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[0] } } })
})

it('Next changes an older tab even when its visible line is the last one left in a later cycle', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { send } = startBrowser()
  await customQuotes(send, ['A', 'B'])
  const first = { ...ui, tab: { id: 7 }, documentId: 'first' }
  const second = { ...ui, tab: { id: 8 }, documentId: 'second' }
  const third = { ...ui, tab: { id: 9 }, documentId: 'third' }
  await expect(send(read, first)).resolves.toMatchObject({ data: { displayedQuote: { text: 'A' } } })
  await expect(send(read, second)).resolves.toMatchObject({ data: { displayedQuote: { text: 'B' } } })
  await expect(send(read, third)).resolves.toMatchObject({ data: { displayedQuote: { text: 'A' } } })
  await expect(send({ kind: 'tab-quote', command: 'next' }, second)).resolves.toMatchObject({
    data: { displayedQuote: { text: 'A' } },
  })
})

it('upgrades the previous session slot format and keeps its visible choice', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { send, session } = startBrowser()
  await customQuotes(send, ['A', 'B', 'C'])
  const doc = { ...ui, tab: { id: 7 }, documentId: 'old' }
  await session.set({ 'quoteSlots:newtab': [{ tab: 7, document: 'old', key: 'custom:A' }] })
  await expect(send(read, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'A' } } })
  await expect(send({ kind: 'tab-quote', command: 'next' }, doc)).resolves.toMatchObject({
    data: { displayedQuote: { text: 'B' } },
  })
})

it('keeps independent draw cycles for the dashboard and different sites', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { send, permissions } = startBrowser()
  const texts = ['First', 'Second', 'Third']
  await customQuotes(send, texts)
  permissions.contains.mockResolvedValue(true)
  await send(enable, popup)
  await send({ ...enable, action: { ...enable.action, siteId: 'youtube' } }, popup)
  const dashboard = { ...ui, tab: { id: 8 }, documentId: 'dashboard' }
  const facebook = { ...host, documentId: 'facebook' }
  const youtube = { ...host, url: 'https://www.youtube.com/', tab: { id: 9 }, documentId: 'youtube' }
  await expect(send(read, dashboard)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[0] } } })
  await expect(send(view, facebook)).resolves.toMatchObject({ data: { quote: { text: texts[0] } } })
  await expect(send(view, youtube)).resolves.toMatchObject({ data: { quote: { text: texts[0] } } })
  const next = { kind: 'site-quote', command: 'next' }
  await expect(send(next, facebook)).resolves.toMatchObject({ data: { quote: { text: texts[1] } } })
  await expect(send(next, facebook)).resolves.toMatchObject({ data: { quote: { text: texts[2] } } })
  await expect(send(next, youtube)).resolves.toMatchObject({ data: { quote: { text: texts[1] } } })
  await expect(send(read, dashboard)).resolves.toMatchObject({ data: { displayedQuote: { text: texts[0] } } })
})

it('draws newly enabled lines before repeating and keeps hidden lines readable until Next', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { send } = startBrowser()
  const doc = { ...ui, tab: { id: 7 }, documentId: 'first' }
  const next = { kind: 'tab-quote', command: 'next' }
  await customQuotes(send, ['A', 'B', 'C'])
  await expect(send(read, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'A' } } })
  await expect(send(next, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'B' } } })
  await expect(send({ kind: 'tab-quote', command: 'hide', expected: 'B' }, doc)).resolves.toMatchObject({
    data: { displayedQuote: { text: 'B', enabled: false } },
  })
  await customQuotes(send, ['A', 'B', 'C', 'D'], ['A', 'B', 'C'])
  await expect(send(read, doc)).resolves.toMatchObject({
    data: { displayedQuote: { text: 'B', enabled: false } },
  })
  await expect(send(next, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'C' } } })
  await expect(send(next, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'D' } } })
  await expect(send(next, doc)).resolves.toMatchObject({ data: { displayedQuote: { text: 'A' } } })
})

it('uses all 200 real Facebook lines across reloads and Next before repeating', async () => {
  const { send, permissions } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable, popup)
  await send({ kind: 'change', action: { type: 'language', value: 'vi' } }, popup)
  const seen = new Set<string>()
  let previous = ''
  for (let i = 0; i <= 200; i++) {
    if (i === 101) installWorker()
    const doc = { ...host, documentId: 'doc-' + Math.floor(i / 2) }
    const reply = await send(i % 2 ? { kind: 'site-quote', command: 'next' } : view, doc)
    if (!reply.ok) throw Error(reply.error)
    const line = (reply.data as { quote: { text: string } }).quote.text
    expect(line).not.toBe(previous)
    expect(seen.has(line), line).toBe(i === 200)
    seen.add(line)
    previous = line
  }
  expect(seen.size).toBe(200)
})

it('counts genuine feed visits in a rolling ten minutes across tabs and worker sleep, independently per site', async () => {
  vi.useFakeTimers()
  const start = new Date(2026, 11, 22, 12).getTime()
  vi.setSystemTime(start)
  const { send, session, permissions } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  await send({ ...enable, action: { ...enable.action, siteId: 'youtube' } })
  const first = { ...host, documentId: 'one' }
  const second = { ...host, documentId: 'two', tab: { id: 8 } }
  const enter = { ...view, visit: 1 }
  const key = 'quoteSlots:facebook'
  const visits = async () => ((await session.get(key))[key] as { visits: number[] }).visits
  await send({ ...enter, card: false }, first)
  expect((await session.get(key))[key]).toBeUndefined()
  await send(enter, first)
  await send(enter, first)
  await send({ kind: 'site-quote', command: 'next' }, first)
  await send({ kind: 'site-quote', command: 'light' }, first)
  expect(await visits()).toEqual([start])
  vi.setSystemTime(start + 15_000)
  await send({ ...enter, visit: 5000 }, second)
  await send(enter, { ...host, tab: { id: 9 }, url: 'https://www.youtube.com/', documentId: 'yt' })
  installWorker()
  await send(enter, first)
  expect(await visits()).toEqual([start, start + 15_000])
  expect((await session.get('quoteSlots:youtube'))['quoteSlots:youtube']).toMatchObject({
    visits: [start + 15_000],
  })
  vi.setSystemTime(start + 600_000)
  await send({ ...enter, visit: 2 }, first)
  expect(await visits()).toEqual([start + 15_000, start + 600_000])
})

it('does not count a redraw of a card with all 200 ordinary lines hidden as another visit', async () => {
  const { send, permissions, session } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  await chrome.storage.local.set({
    quoteVisibility: { version: 1, hidden: Array.from({ length: 200 }, (_, i) => 'facebook:' + i) },
  })
  const key = 'quoteSlots:facebook'
  for (let i = 0; i < 4; i++) {
    if (i === 2) installWorker()
    expect(await send({ ...view, visit: 1 }, host)).toMatchObject({ data: { quote: null } })
  }
  expect((await session.get(key))[key]).toMatchObject({ drawn: [], visits: [expect.any(Number)] })
})

it('uses actual focus time excluding pauses, holds the reading while hiding, and retires completed goals', async () => {
  vi.useFakeTimers()
  const start = new Date(2026, 11, 22, 12).getTime()
  vi.setSystemTime(start)
  const { send, permissions, state, session } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  const title = 'Prototype $& @ {time}'
  await send({
    kind: 'change',
    action: { type: 'goal', day: state().day, expectedId: null, text: title, url: '' },
  })
  const goalId = state().goal!.id
  const entry = { ...view, visit: 1 }
  const line = async (message: unknown) => {
    const result = await send(message, host)
    if (!result.ok) throw Error(result.error)
    return (result.data as { quote: { text: string } }).quote.text
  }
  expect(await line(entry)).toContain(title)
  await send({ kind: 'change', action: { type: 'start', goalId, requestId: 'start' } })
  const timerId = state().timer!.id
  vi.setSystemTime(start + 49_000)
  const focus = await line(entry)
  expect(focus).toContain('49 seconds')
  vi.setSystemTime(start + 55_000)
  expect(await line({ kind: 'site-quote', command: 'hide', expected: focus })).toEqual(focus)
  await send({ kind: 'change', action: { type: 'pause', timerId } })
  expect(await line(entry)).toContain(title)
  vi.setSystemTime(start + 295_000)
  await send({ kind: 'change', action: { type: 'resume', timerId } })
  vi.setSystemTime(start + 301_000)
  expect(await line(entry)).toContain('1 minute')
  vi.setSystemTime(start + 421_000)
  expect(await line({ kind: 'site-quote', command: 'next' })).toContain('3 minutes')
  await send({ kind: 'change', action: { type: 'stop', timerId } })
  await send({ kind: 'change', action: { type: 'goal-done', id: goalId, done: true } })
  expect(await line(entry)).not.toContain(title)
  expect(JSON.stringify(await session.get('quoteSlots:facebook'))).not.toContain(title)
})

it('draws all 200 goal lines with 50 different openings per batch and keeps that cycle across context changes', async () => {
  const { send, permissions, state } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  const title = 'Mental Models'
  await send({
    kind: 'change',
    action: { type: 'goal', day: state().day, expectedId: null, text: title, url: '' },
  })
  const goalId = state().goal!.id
  const seen = new Set<string>()
  const entry = { ...view, visit: 1 }
  for (let i = 0; i <= 200; i++) {
    if (i === 80) {
      await send({ kind: 'change', action: { type: 'start', goalId, requestId: 'test' } })
      await send(entry, host)
      await send({ kind: 'change', action: { type: 'stop', timerId: state().timer!.id } })
      installWorker()
    }
    const reply = await send(i === 0 || i === 80 ? entry : { kind: 'site-quote', command: 'next' }, host)
    if (!reply.ok) throw Error(reply.error)
    const line = (reply.data as { quote: { text: string } }).quote.text
    expect(line).toContain(title)
    expect(seen.has(line), line).toBe(i === 200)
    seen.add(line)
  }
  expect(seen.size).toBe(200)
})

it('keeps popup replies independent of personal content and skips unchanged registrations', async () => {
  const { send, scripting } = startBrowser()
  const spy = vi.spyOn(scripting, 'getRegisteredContentScripts')
  const first = await send(read, popup)
  expect(first).toMatchObject({
    ok: true,
    data: {
      schemaVersion: 2,
      theme: 'system',
      language: 'en',
      sites: { facebook: { enabled: false, snoozedUntil: 0 } },
    },
  })
  const calls = spy.mock.calls.length
  await send({ kind: 'change', action: { type: 'notes', text: 'a'.repeat(40000), previous: '' } })
  const saved = await send({ kind: 'change', action: { type: 'language', value: 'vi' } }, popup)
  expect(JSON.stringify(saved)).not.toMatch(
    /notes|goal|history|prefs|tasks|links|quotes|regions|city|focusMs/,
  )
  expect(JSON.stringify(saved).length).toBe(JSON.stringify(first).length)
  expect(spy).toHaveBeenCalledTimes(calls)
})
it('rejects an obsolete writer and keeps the eleventh line on conflicting edits', async () => {
  const { send, state } = startBrowser()
  const change = (action: unknown) => send({ kind: 'change', action })
  const original = {
    id: 'list',
    name: 'Own',
    enabled: true,
    quotes: Array.from({ length: 10 }, (_, i) => ({ text: String(i), author: '' })),
  }
  const extended = { ...original, quotes: [...original.quotes, { text: '11', author: '' }] }
  expect((await change({ type: 'quote-list', previous: null, list: original })).ok).toBe(true)
  expect((await change({ type: 'quote-list', previous: original, list: extended })).ok).toBe(true)
  expect(
    await change({ type: 'quote-list', previous: original, list: { ...original, name: 'Late' } }),
  ).toMatchObject({ ok: false, error: 'Conflict' })
  expect(await change({ type: 'quotes', value: { builtIn: false, lists: [original] } })).toMatchObject({
    ok: false,
    error: 'Reload Attention to finish updating',
  })
  expect(state().quotes.lists).toEqual([extended])
  expect(await change({ type: 'notes', text: 1, previous: '' })).toEqual({
    ok: false,
    error: 'Invalid input',
  })
  expect(await send({ kind: 'change', action: { type: 'notes', text: '', previous: 'x' } }, host)).toEqual({
    ok: false,
    error: 'Unavailable',
  })
})

it('retries a failed registration check once and reconciles permission events', async () => {
  const { send, scripting, permissions } = startBrowser()
  await send(read)
  const check = vi
    .spyOn(scripting, 'getRegisteredContentScripts')
    .mockRejectedValueOnce(Error('Temporary failure'))
  permissions.contains.mockResolvedValue(true)
  expect((await send(enable)).ok).toBe(false)
  await send(read)
  await send(read)
  expect(check).toHaveBeenCalledTimes(2)
  permissions.onRemoved.addListener.mock.calls[0][0]()
  await send(read)
  expect(check).toHaveBeenCalledTimes(3)
})

it('repairs registrations after a site disable commits but alarm scheduling fails', async () => {
  const { send, permissions, alarms, state, scripts, tabs } = startBrowser()
  permissions.contains.mockResolvedValue(true)
  await send(enable)
  expect(scripts()).toMatchObject([{ id: 'attention-facebook' }])
  tabs.sendMessage.mockClear()
  vi.spyOn(alarms, 'get').mockRejectedValueOnce(Error('Alarm unavailable'))
  const disable = { kind: 'change', action: { ...enable.action, patch: { enabled: false } } }
  expect((await send(disable)).ok).toBe(false)
  expect(state().sites.facebook.enabled).toBe(false)
  await send(read)
  expect(scripts()).toEqual([])
  expect(tabs.sendMessage).toHaveBeenCalledWith(7, { kind: 'attention-refresh' }, { frameId: 0 })
})
