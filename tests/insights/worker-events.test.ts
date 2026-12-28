import { afterEach, expect, it, vi } from 'vitest'
import { InsightsWorker } from '../../src/background/insights'
import { restoreState } from '../../src/core/state'
import { trackingOrigins } from '../../src/insights/access'
import { identify } from '../../src/insights/context'
import { dayKey, midnight, hour } from '../../src/insights/dates'
import { initialSettings, policy } from '../../src/insights/rules'
import { tick, type Cursor } from '../../src/insights/tracker'
import type { Sample, Segment } from '../../src/insights/types'

const now = midnight('2026-01-10') + hour
const url = 'https://www.facebook.com/'
const page = identify(new URL(url))
const settings = { ...initialSettings, enabled: true, notifications: false }
const sample: Sample = {
  document: 'page',
  navigation: '1',
  tab: 2,
  media: 'none',
  scopeVersion: 0,
  page,
  decision: policy(settings)(page).decision,
}

// Replay Chrome events inside an in-flight worker operation. The ledger
// boundaries are observed here. The browser suite exercises actual IndexedDB.
function browser(cursor?: Cursor) {
  vi.useFakeTimers()
  vi.setSystemTime(now)
  const event = () => ({ addListener: vi.fn(), hasListener: () => false })
  const connect = event(),
    focus = event(),
    remove = event(),
    update = event(),
    idle = event()
  const probe = vi.fn(async () => ({ ...sample, visible: true }))
  const queryState = vi.fn(async () => 'active')
  const tab = { id: 2, url, status: 'complete', pendingUrl: '' }
  const current = { ...tab, active: true, windowId: 1 }
  vi.stubGlobal('chrome', {
    runtime: { onConnect: connect, id: 'test', getURL: (file: string) => 'chrome-extension://test/' + file },
    tabs: {
      query: async () => [tab],
      get: async () => current,
      sendMessage: probe,
      onRemoved: remove,
      onActivated: event(),
      onUpdated: update,
    },
    windows: {
      getLastFocused: async () => ({ focused: true, id: 1 }),
      WINDOW_ID_NONE: -1,
      onFocusChanged: focus,
    },
    idle: { queryState, setDetectionInterval: vi.fn(), onStateChanged: idle },
    storage: { session: { get: async () => ({ insightsSession: 'browser' }) } },
    scripting: {
      getRegisteredContentScripts: async () => [{ matches: trackingOrigins(settings), js: ['insights.js'] }],
    },
    permissions: { contains: async () => true },
    alarms: { get: async () => undefined, create: vi.fn(), onAlarm: event() },
  })
  const worker = new InsightsWorker()
  const writes: Segment[] = []
  vi.spyOn(worker.ledger, 'load').mockResolvedValue({
    settings,
    checkpoint: { generation: 1, pruned: dayKey(now), cursor },
  })
  vi.spyOn(worker.ledger, 'read').mockResolvedValue({ deliveries: [], segments: [], totals: [] })
  vi.spyOn(worker.ledger, 'record').mockImplementation(async (generation, step) => {
    writes.push(...step.writes)
    return { generation, pruned: dayKey(now), cursor: step.cursor, gaps: step.gap ? [dayKey(now)] : [] }
  })
  let queue = Promise.resolve()
  function serial<T>(work: () => Promise<T>) {
    const result = queue.then(work)
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
  worker.listen(serial)
  const state = restoreState(undefined, now)
  const boot = serial(() => worker.changed(state, 'boot', now))
  const flush = async () => {
    await boot
    await queue
    expect(worker.storageError).toBe(false)
  }
  return {
    worker,
    writes,
    queryState,
    tab,
    current,
    probe,
    flush,
    connect: connect.addListener.mock.calls[0][0],
    focus: focus.addListener.mock.calls[0][0],
    update: update.addListener.mock.calls[0][0],
    remove: remove.addListener.mock.calls[0][0],
    idle: idle.addListener.mock.calls[0][0],
  }
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function toolbar(app: ReturnType<typeof browser>, sender = {}) {
  const addListener = vi.fn()
  app.connect({
    name: 'attention-toolbar',
    sender: { id: 'test', url: 'chrome-extension://test/popup.html', ...sender },
    onDisconnect: { addListener },
  })
  return addListener.mock.calls[0]?.[0]
}

it('only the native toolbar triggers a bounded recheck after delayed focus', async () => {
  const app = browser()
  await app.flush()
  expect(toolbar(app, { tab: { id: 2 } })).toBeUndefined()
  expect(toolbar(app, { url })).toBeUndefined()
  expect(toolbar(app, { id: 'other' })).toBeUndefined()
  app.focus(-1)
  await app.flush()
  app.probe.mockClear()
  app.probe.mockResolvedValueOnce({ ...sample, visible: false })
  toolbar(app)()
  await vi.advanceTimersByTimeAsync(200)
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  await vi.advanceTimersByTimeAsync(1000)
  await app.flush()
  expect(app.worker.checkpoint.cursor?.tail.start).toBe(now + 550)
  expect(app.probe).toHaveBeenCalledTimes(2)
})

it('reopening the toolbar or turning off tracking cancels pending observations', async () => {
  const app = browser()
  await app.flush()
  app.focus(-1)
  await app.flush()
  app.probe.mockClear()
  toolbar(app)()
  const close = toolbar(app)
  await vi.advanceTimersByTimeAsync(1000)
  await app.flush()
  expect(app.probe).not.toHaveBeenCalled()
  close()
  app.worker.settings = { ...settings, enabled: false }
  await vi.advanceTimersByTimeAsync(1000)
  await app.flush()
  expect(app.probe).not.toHaveBeenCalled()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
})

it('marks unexpected foreground errors once per date and resumes without filling in missing time', async () => {
  const app = browser()
  app.queryState.mockRejectedValueOnce(new Error('Idle status unavailable'))
  await app.flush()
  expect(app.worker.checkpoint.gaps).toEqual([dayKey(now)])
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  expect(app.writes).toEqual([])
  app.queryState.mockRejectedValueOnce(new Error('Idle status unavailable'))
  vi.setSystemTime(now + 500)
  app.focus(1)
  await app.flush()
  expect(app.worker.ledger.record).toHaveBeenCalledTimes(1)
  vi.setSystemTime(now + 1000)
  app.focus(1)
  await app.flush()
  expect(app.worker.checkpoint.cursor?.tail.start).toBe(now + 1000)
  expect(app.writes).toEqual([])
  vi.setSystemTime(now + 2000)
  app.queryState.mockRejectedValueOnce(new Error('Idle status unavailable'))
  app.focus(1)
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  expect(app.worker.checkpoint.gaps).toEqual([dayKey(now)])
  expect(app.writes).toMatchObject([{ start: now + 1000, end: now + 2000 }])
})

for (const started of [false, true]) {
  it.each(['rejection', 'timeout'])(
    `marks a missing reply from a loaded foreground page on %s (existing visit: ${started})`,
    async (failure) => {
      const app = browser()
      if (started) {
        await app.flush()
        vi.setSystemTime(now + 1500)
      }
      if (failure === 'timeout') app.probe.mockImplementationOnce(() => new Promise(() => {}))
      else app.probe.mockRejectedValueOnce(new Error('No page response'))
      if (started) app.focus(1)
      await vi.advanceTimersByTimeAsync(1000)
      await app.flush()
      expect(app.worker.checkpoint.cursor).toBeUndefined()
      expect(app.worker.checkpoint.gaps).toEqual([dayKey(now)])
      if (started) expect(app.writes).toMatchObject([{ start: now, end: now + 1500 }])
      else expect(app.writes).toEqual([])
      vi.setSystemTime(now + 5000)
      app.focus(1)
      await app.flush()
      expect(app.worker.checkpoint.cursor?.tail.start).toBe(now + 5000)
      expect(app.writes).toHaveLength(started ? 1 : 0)
    },
  )
}

it.each(['loading', 'pending', 'navigation', 'redirect', 'reload', 'switch', 'idle', 'locked'])(
  'does not flag a missing page reply during %s',
  async (reason) => {
    const app = browser()
    if (reason === 'loading') app.tab.status = 'loading'
    if (reason === 'pending') app.tab.pendingUrl = url + 'next'
    if (reason === 'navigation') app.current.pendingUrl = url + 'next'
    if (reason === 'redirect') app.current.url = url + 'next'
    if (reason === 'reload') app.current.status = 'loading'
    if (reason === 'switch') app.current.active = false
    if (reason === 'idle' || reason === 'locked') app.queryState.mockResolvedValueOnce(reason)
    app.probe.mockRejectedValueOnce(new Error('No page response'))
    await app.flush()
    expect(app.worker.checkpoint.cursor).toBeUndefined()
    expect(app.worker.checkpoint.gaps ?? []).toEqual([])
    expect(app.worker.ledger.record).not.toHaveBeenCalled()
  },
)

it.each(['playing', 'locked', 'other tab', 'other site', 'other area', 'guard'])(
  'flags only interrupted foreground playback when idle (%s)',
  async (scenario) => {
    const app = browser()
    app.probe.mockResolvedValueOnce({
      ...sample,
      media: scenario === 'guard' ? 'guard' : 'playing',
      visible: true,
    })
    await app.flush()
    expect(app.worker.checkpoint.cursor).toBeDefined()
    if (scenario === 'other tab') app.tab.id = app.current.id = 3
    if (scenario === 'other site') app.tab.url = app.current.url = 'https://www.youtube.com/'
    if (scenario === 'other area') app.tab.url = app.current.url = url + 'reel/123/'
    vi.setSystemTime(now + 1000)
    app.queryState.mockResolvedValueOnce(scenario === 'locked' ? 'locked' : 'idle')
    app.probe.mockImplementationOnce(() => new Promise(() => {}))
    app.focus(1)
    await vi.advanceTimersByTimeAsync(1000)
    await app.flush()
    expect(app.worker.checkpoint.cursor).toBeUndefined()
    expect(app.worker.checkpoint.gaps).toEqual(scenario === 'playing' ? [dayKey(now)] : [])
    expect(app.writes).toMatchObject([{ start: now, end: now + 1000 }])
  },
)

it('checks an unobserved foreground tab when loading finishes without a page signal', async () => {
  const app = browser()
  app.tab.status = 'loading'
  app.probe.mockRejectedValueOnce(new Error('Not ready'))
  await app.flush()
  expect(app.worker.checkpoint.gaps ?? []).toEqual([])
  app.tab.status = 'complete'
  app.probe.mockRejectedValueOnce(new Error('No observer'))
  app.update(2, { status: 'complete' }, app.current)
  await app.flush()
  expect(app.worker.checkpoint.gaps).toEqual([dayKey(now)])
  expect(app.writes).toEqual([])
})

it('avoids an extra probe when an active visit has already started or a background tab finishes', async () => {
  const app = browser()
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeDefined()
  app.probe.mockClear()
  app.update(2, { status: 'complete' }, app.current)
  await app.flush()
  expect(app.probe).not.toHaveBeenCalled()
  app.focus(-1)
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  app.update(3, { status: 'complete' }, { ...app.current, active: false, id: 3 })
  app.update(4, { status: 'complete' }, { ...app.current, incognito: true, id: 4 })
  app.update(5, { status: 'complete' }, { ...app.current, url: undefined, id: 5 })
  await app.flush()
  expect(app.probe).not.toHaveBeenCalled()
})

it('does not flag intentional inactivity as an observation error', async () => {
  const app = browser()
  app.queryState.mockResolvedValueOnce('idle')
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  expect(app.worker.ledger.record).not.toHaveBeenCalled()
})

it('a transient blur before foreground verification cannot create a phantom visit', async () => {
  const app = browser()
  app.probe.mockImplementationOnce(async () => {
    vi.setSystemTime(now + 2)
    app.focus(-1)
    vi.setSystemTime(now + 7)
    return { ...sample, visible: true }
  })
  await app.flush()
  expect(app.writes).toEqual([])
  expect(app.worker.checkpoint.cursor?.at).toBe(now + 7)
  vi.setSystemTime(now + 1300)
  app.focus(-1)
  await app.flush()
  expect(app.writes).toMatchObject([{ start: now + 7, end: now + 1300 }])
})

it('a delayed foreground check cannot swallow a queued loss of focus', async () => {
  const app = browser()
  app.probe.mockImplementationOnce(async () => {
    vi.setSystemTime(now + 300)
    return { ...sample, visible: true }
  })
  app.queryState.mockImplementationOnce(async () => {
    vi.setSystemTime(now + 302)
    app.focus(-1)
    vi.setSystemTime(now + 305)
    return 'active'
  })
  await app.flush()
  expect(app.worker.checkpoint.cursor).toBeUndefined()
  expect(app.writes).toMatchObject([{ start: now + 300, end: now + 302 }])
  vi.setSystemTime(now + 9000)
  app.focus(1)
  await app.flush()
  expect(app.worker.checkpoint.cursor?.tail.start).toBe(now + 9000)
  expect(app.writes).toHaveLength(1)
})

for (const event of ['lock', 'close'] as const) {
  it('closes the matching visit on ' + event + ' during worker startup', async () => {
    const cursor = tick(undefined, sample, now - 2000).cursor!
    cursor.session = 'browser'
    const app = browser(cursor)
    app.remove(1)
    vi.setSystemTime(now + 100)
    if (event === 'lock') app.idle('locked')
    else app.remove(2)
    vi.setSystemTime(now + 200)
    app.focus(-1)
    await app.flush()
    expect(app.worker.checkpoint.cursor).toBeUndefined()
    expect(app.worker.checkpoint.gaps).toEqual([])
    expect(app.writes).toMatchObject([{ visit: cursor.tail.visit, start: now - 2000, end: now + 100 }])
  })
}
