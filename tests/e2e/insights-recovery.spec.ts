import { test, expect, button, accessible, nativeKeys, protect } from './browser'
import { facebook, facebookPages, expectLocked } from './facebook'
import { enable, grant, ledger, restart, save, status, site, today } from './insights-support'

test('a foreground page without an observer is flagged only after it finishes loading', async ({
  app: { tab, context },
}) => {
  await enable(tab)
  // Keep the grant but make this document unable to send a first heartbeat.
  await tab.evaluate(() => chrome.scripting.unregisterContentScripts({ ids: ['insights-observer'] }))
  const page = await context.newPage()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => {
    finish = resolve
  })
  await page.route(site + '/**', async (route) => {
    if (route.request().url() === site + '/style.css') {
      await pending
      return route.fulfill({ contentType: 'text/css', body: 'main { display: block }' })
    }
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="stylesheet" href="/style.css"><main>Page</main>',
    })
  })
  await page.bringToFront()
  const stylesheet = page.waitForRequest(site + '/style.css')
  try {
    await page.goto(site + '/groups/team/', { waitUntil: 'commit' })
    await stylesheet
    await expect
      .poll(() =>
        tab.evaluate(async () => {
          const [active] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
          return [active?.status, active?.url]
        }),
      )
      .toEqual(['loading', site + '/groups/team/'])
    expect((await status(tab)).gaps).toEqual([])
  } finally {
    finish()
  }
  await page.waitForLoadState('load')
  await expect.poll(async () => (await status(tab)).gaps).toEqual([today])
  expect((await ledger(tab)).segments).toEqual([])
})

test('a rejected tab creation can be retried exactly once without replaying the notification', async ({
  app,
}) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, { ...settings, warning: 3, budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }] })
  await context.route(site + '/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<main>Fixture</main>' }),
  )
  const page = await open(site + '/reel/55')
  const panel = page.locator('attention-insight')
  await expect(panel).toBeVisible({ timeout: 10000 })
  const ax = await accessible(page)
  // Reject one call at the browser boundary. The retry must open a real extension page.
  await context.serviceWorkers()[0].evaluate(() => {
    const create = chrome.tabs.create
    chrome.tabs.create = (() => {
      chrome.tabs.create = create
      return Promise.reject(Error('Unavailable'))
    }) as typeof chrome.tabs.create
  })
  await ax.click('Back to work')
  await expect.poll(ax.names).toContain('Retry')
  const failed = await ledger(tab)
  expect(failed.deliveries).toHaveLength(1)
  expect(failed.deliveries[0].navigationFailed).toBe(true)
  const [next] = await Promise.all([context.waitForEvent('page'), ax.click('Retry')])
  await expect(next).toHaveURL(app.url + 'newtab.html#goal')
  await expect(panel).toHaveCount(0)
  const result = await ledger(tab)
  expect(result.deliveries).toHaveLength(1)
  expect(result.deliveries[0]).toMatchObject({
    id: failed.deliveries[0].id,
    action: 'work',
    navigationFailed: false,
  })
})

test('a failed storage write stops the recorder and retry does not charge the missing interval', async ({
  app,
}) => {
  const { context, tab, open } = app
  await enable(tab)
  await facebookPages(context)
  // DevTools can report the overridden quota while Chrome still accepts
  // small transactions. Fail exactly one write on the isolated extension DB.
  await context.serviceWorkers()[0].evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
      if (this.transaction.db.name === 'attention-insights' && this.name === 'meta' && key === 'checkpoint') {
        IDBObjectStore.prototype.put = put
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      }
      return put.call(this, value, key)
    }
  })
  const page = await open(facebook + '/reel/123/')
  await expect.poll(async () => (await status(tab)).storageError, { timeout: 8000 }).toBe(true)
  const before = await ledger(tab)
  await restart(tab, app.url)
  expect(await status(tab)).toMatchObject({ storageError: true })
  await page.waitForTimeout(1200)
  await tab.bringToFront()
  await tab.keyboard.press('i')
  await expect(tab.getByRole('alert')).toContainText('Recording stopped')
  expect((await ledger(tab)).segments).toEqual(before.segments)
  await button(tab, 'Retry').click()
  await expect.poll(async () => (await status(tab)).storageError).toBe(false)
  const resumed = Date.now()
  await page.bringToFront()
  await page.waitForTimeout(750)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments.length).toBeGreaterThan(before.segments.length)
  expect((await ledger(tab)).segments.at(-1)!.start).toBeGreaterThanOrEqual(resumed)
})

test('an idle reader stops accruing time but visible playback remains distinct from Video Guard', async ({
  app,
}) => {
  test.setTimeout(65000)
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, { ...settings, idleSeconds: 15 })
  await facebookPages(context)
  const page = await open(facebook + '/')
  nativeKeys('Shift_L')
  await expect.poll(() => tab.evaluate(() => chrome.idle.queryState(15)), { timeout: 5000 }).toBe('active')
  await expect
    .poll(() => tab.evaluate(() => chrome.idle.queryState(15)), { timeout: 24000, intervals: [750] })
    .toBe('idle')
  await page.waitForTimeout(1250)
  const idle = await ledger(tab)
  const ms = idle.segments.reduce((n, s) => n + s.end - s.start, 0)
  expect(ms).toBeGreaterThan(11000)
  expect(ms).toBeLessThan(20000)
  await page.waitForTimeout(1300)
  await page.goto(facebook + '/reel/12')
  await expect
    .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0))
    .toBe(true)
  await expect
    .poll(async () => (await ledger(tab)).segments.some((s) => s.media === 'playing'), {
      timeout: 24500,
      intervals: [1000],
    })
    .toBe(true)
  const playback = await ledger(tab)
  expect(playback.segments.filter((s) => s.page.area === 'feed')).toEqual(idle.segments)
  expect(playback.segments.some((s) => s.media === 'guard')).toBe(false)
  await tab.bringToFront()
  const popup = await open('popup.html')
  await button(popup, 'Choose sites to filter').click()
  // Tracking already covers this site. Chrome will grant the narrower filter
  // immediately, so no keyboard interaction with a permission dialog is needed.
  await popup.getByRole('switch', { name: 'Facebook', exact: true }).click()
  await expect(popup.getByRole('status')).toContainText('Filtering 1 site')
  await popup.close()
  await page.bringToFront()
  nativeKeys('Shift_L')
  await expectLocked(page)
  await expect
    .poll(() => tab.evaluate(async () => (await chrome.windows.getLastFocused()).focused))
    .toBe(true)
  await expect.poll(() => tab.evaluate(() => chrome.idle.queryState(15))).toBe('active')
  await page.waitForTimeout(1500)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments.some((s) => s.media === 'guard')).toBe(true)
  const final = (await ledger(tab)).segments
  expect(final.some((s) => s.media === 'guard')).toBe(true)
  expect(final.every((s, i) => i === 0 || s.start >= final[i - 1].end)).toBe(true)
})

for (const layer of ['fullscreen', 'modal', 'video', 'iframe'] as const)
  test('confirms an on-page alert over ' + layer + ' without taking over the player', async ({ app }) => {
    const { tab, context, open } = app
    const { settings } = await enable(tab)
    await save(tab, {
      ...settings,
      warning: 5,
      budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }],
    })
    await context.route(site + '/**', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<main style="background:white"><button>Player</button><video controls></video><iframe srcdoc="Player"></iframe></main><dialog>Comments</dialog>',
      }),
    )
    const page = await open(site + '/reel/22')
    await page.evaluate(async (layer) => {
      if (layer === 'modal') document.querySelector('dialog')!.showModal()
      else await document.querySelector(layer === 'fullscreen' ? 'main' : layer)!.requestFullscreen()
    }, layer)
    const banner = page.locator('attention-insight')
    await expect(banner).toBeVisible({ timeout: 12000 })
    const native = layer === 'video' || layer === 'iframe'
    await expect.poll(async () => (await ledger(tab)).deliveries[0]?.displayed).toBeGreaterThan(0)
    if (native) {
      await expect(banner).toHaveAttribute('data-native-player', '')
      await expect.poll(() => page.evaluate(() => document.elementFromPoint(30, 30)?.localName)).toBe(layer)
      await page.evaluate(() => document.exitFullscreen())
      await expect(banner).not.toHaveAttribute('data-native-player', '')
      // Re-enter with an already open popover. CSS visibility alone does
      // not prove it is above the fullscreen element in Chrome's top layer.
      await page.evaluate((selector) => document.querySelector(selector)!.requestFullscreen(), layer)
      await expect(banner).toHaveAttribute('data-native-player', '')
      await expect
        .poll(() =>
          banner.evaluate(
            (el) =>
              new Promise<boolean>((resolve) => {
                const options = { trackVisibility: true, delay: 100, threshold: 0.9 }
                const observer = new IntersectionObserver(([entry]) => {
                  observer.disconnect()
                  resolve(!!(entry as IntersectionObserverEntry & { isVisible?: boolean }).isVisible)
                }, options)
                observer.observe(el)
              }),
          ),
        )
        .toBe(true)
      await page.evaluate(() => document.exitFullscreen())
      await expect(banner).not.toHaveAttribute('data-native-player', '')
    }
    expect(
      await banner.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el
      }),
    ).toBe(true)
    const ax = await accessible(page)
    await ax.click('Dismiss')
    await expect(banner).toHaveCount(0)
    await expect.poll(async () => (await ledger(tab)).deliveries[0]?.action).toBe('dismiss')
    expect(
      await page.evaluate(
        (layer) =>
          layer === 'modal' ? document.querySelector('dialog')!.open : !!document.fullscreenElement,
        layer,
      ),
    ).toBe(!native)
    expect((await ledger(tab)).deliveries).toHaveLength(1)
  })

test('an active notice follows modal open, close and removal without a duplicate', async ({ app }) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, { ...settings, warning: 3, budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }] })
  await context.route(site + '/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<main>Page</main><dialog>Menu</dialog>' }),
  )
  const page = await open(site + '/reel/22')
  const banner = page.locator('attention-insight')
  await expect(banner).toBeVisible({ timeout: 9000 })
  for (const exit of ['close', 'remove'] as const) {
    await page.evaluate(() => document.querySelector('dialog')!.showModal())
    await expect(page.locator('dialog attention-insight')).toBeVisible()
    await page.evaluate((exit) => document.querySelector('dialog')![exit](), exit)
    await expect(page.locator('html > attention-insight')).toBeVisible()
  }
  const ax = await accessible(page)
  await ax.click('Dismiss')
  await expect(banner).toHaveCount(0)
  await expect.poll(async () => (await ledger(tab)).deliveries).toMatchObject([{ action: 'dismiss' }])
})

test('a fullscreen player inside a shadow tree keeps a legible read-only notice', async ({ app }) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, { ...settings, warning: 3, budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }] })
  await context.route(site + '/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<x-player></x-player>' }),
  )
  const page = await open(site + '/reel/22')
  await page.evaluate(async () => {
    const root = document.querySelector('x-player')!.attachShadow({ mode: 'closed' })
    const video = document.createElement('video')
    root.append(video)
    await video.requestFullscreen()
  })
  const banner = page.locator('attention-insight')
  await expect(banner).toBeVisible({ timeout: 9000 })
  await expect(banner).toHaveAttribute('data-native-player', '')
  await expect.poll(async () => (await ledger(tab)).deliveries[0]?.displayed).toBeGreaterThan(0)
  await page.evaluate(() => document.exitFullscreen())
  await expect(banner).not.toHaveAttribute('data-native-player', '')
  const ax = await accessible(page)
  await ax.click('Dismiss')
  await expect(banner).toHaveCount(0)
})

test('leaving fullscreen evidence unconfirmed never triggers duplicate delivery', async ({ app }) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, { ...settings, warning: 3, budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }] })
  await context.route(site + '/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<video controls></video>' }),
  )
  const page = await open(site + '/reel/22')
  await page.evaluate(async () => {
    await document.querySelector('video')!.requestFullscreen()
    const watch = new MutationObserver(() => {
      if (document.querySelector('attention-insight')) {
        watch.disconnect()
        history.pushState(null, '', '/reel/23')
      }
    })
    watch.observe(document.documentElement, { childList: true })
  })
  await expect(page).toHaveURL(site + '/reel/23', { timeout: 9000 })
  await page.waitForTimeout(1200)
  await page.evaluate(() => document.exitFullscreen())
  await expect.poll(async () => (await ledger(tab)).segments.length).toBeGreaterThan(1)
  await expect(page.locator('attention-insight')).toHaveCount(0)
  const { deliveries } = await ledger(tab)
  expect(deliveries).toHaveLength(1)
  expect(deliveries[0].failed).toBeUndefined()
  expect(deliveries[0].retried).toBeUndefined()
})

test('a real click after idle can open evidence even when the fullscreen alert was initially occluded', async ({
  app,
}) => {
  test.setTimeout(45000)
  const { tab, context, open } = app
  const { settings } = await enable(tab)
  await save(tab, {
    ...settings,
    idleSeconds: 15,
    warning: 3,
    budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }],
  })
  await context.route(site + '/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<video controls></video><div popover="manual" style="position:fixed;inset:0;width:100vw;height:100vh;background:black">Player menu</div>',
    }),
  )
  const page = await open(site + '/reel/22')
  nativeKeys('Shift_L')
  await page.evaluate(async () => {
    await document.querySelector('video')!.requestFullscreen()
    const watch = new MutationObserver(() => {
      if (document.querySelector('attention-insight')) {
        watch.disconnect()
        document.querySelector('div')!.showPopover()
      }
    })
    watch.observe(document.documentElement, { childList: true })
  })
  await expect(page.locator('div:popover-open')).toBeVisible({ timeout: 10000 })
  await expect
    .poll(() => tab.evaluate(() => chrome.idle.queryState(15)), { timeout: 24000, intervals: [750] })
    .toBe('idle')
  const activeVisit = () =>
    tab.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const request = indexedDB.open('attention-insights')
        request.onsuccess = () => resolve(request.result)
      })
      try {
        return await new Promise<string | null>((resolve) => {
          const request = db.transaction('meta').objectStore('meta').get('checkpoint')
          request.onsuccess = () => resolve(request.result?.cursor?.tail?.visit ?? null)
        })
      } finally {
        db.close()
      }
    })
  await expect.poll(activeVisit).toBeNull()
  const { deliveries } = await ledger(tab)
  expect(deliveries).toHaveLength(1)
  expect(deliveries[0].displayed).toBeUndefined()
  expect(deliveries[0].failed).toBeUndefined()
  await page.evaluate(async () => {
    document.querySelector('div')!.hidePopover()
    await document.exitFullscreen()
  })
  nativeKeys('Shift_L')
  await expect.poll(() => tab.evaluate(() => chrome.idle.queryState(15))).toBe('active')
  await expect.poll(activeVisit).toEqual(expect.any(String))
  expect(await activeVisit()).not.toBe(deliveries[0].visit)
  await expect(page.locator('attention-insight')).not.toHaveAttribute('data-native-player', '')
  const ax = await accessible(page)
  const [evidence] = await Promise.all([
    context.waitForEvent('page', { timeout: 5000 }),
    ax.click('View evidence'),
  ])
  await expect(evidence.locator('.ai-receipt').first()).toContainText('Interacted')
  const result = await ledger(tab)
  expect(result.deliveries).toMatchObject([
    { id: deliveries[0].id, action: 'evidence', displayed: expect.any(Number) },
  ])
  expect(result.deliveries[0].displayed!).toBeLessThanOrEqual(result.deliveries[0].clicked!)
})

test('an on-page alert can be dismissed above Video Guard without unlocking the video', async ({ app }) => {
  const { context, tab, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  await save(tab, { ...settings, warning: 5, budgets: [{ id: 'daily', kind: 'all', value: '', minutes: 1 }] })
  await facebookPages(context)
  const page = await open(facebook + '/reel/55')
  await expectLocked(page)
  const ax = await accessible(page)
  await expect.poll(ax.names, { timeout: 12000 }).toContain('Dismiss')
  await expect.poll(async () => (await ledger(tab)).deliveries[0]?.displayed).toBeGreaterThan(0)
  await ax.click('Dismiss')
  await expect.poll(ax.names).not.toContain('Dismiss')
  await expectLocked(page)
  expect((await ledger(tab)).segments.some((s) => s.media === 'guard')).toBe(true)
})

test('re-granting optional APIs restores listeners in the same worker', async ({ app }) => {
  const { context, tab } = app
  const active = await enable(tab, false, true)
  const worker = context.serviceWorkers()[0]
  const bound = () =>
    worker.evaluate(() => [
      chrome.idle?.onStateChanged.hasListeners(),
      chrome.notifications?.onClicked.hasListeners(),
    ])
  await expect.poll(bound).toEqual([true, true])
  const stopped = await save(tab, { ...active.settings, enabled: false })
  await grant(tab, false, true)
  await save(tab, { ...stopped.settings, enabled: true })
  await expect.poll(bound).toEqual([true, true])
})

test('history read failure leaves tracking and erase controls reachable without a false empty report', async ({
  app,
}) => {
  const { context, tab, open } = app
  await enable(tab)
  await context.serviceWorkers()[0].evaluate(() => {
    const read = IDBIndex.prototype.getAll
    IDBIndex.prototype.getAll = function (
      this: IDBIndex,
      query?: IDBValidKey | IDBKeyRange | null,
      count?: number,
    ) {
      if (
        this.objectStore.transaction.db.name === 'attention-insights' &&
        this.objectStore.name === 'segments'
      )
        throw new DOMException('Read failed', 'UnknownError')
      return read.call(this, query, count)
    }
  })
  const page = await open('newtab.html#insights')
  await expect(page.getByRole('alert')).toContainText('Could not load activity')
  await expect(page.getByText('No measured time yet')).toHaveCount(0)
  await button(page.getByRole('dialog'), 'Settings').click()
  await expect(button(page, 'Preview export')).toHaveCount(0)
  await button(page, 'Turn off tracking').click()
  await expect.poll(async () => (await status(tab)).settings.enabled).toBe(false)
  await expect(page.getByText('Tracking off', { exact: true })).toBeVisible()
  await page.getByLabel('Delete by').selectOption('all')
  await button(page, 'Delete…').click()
  await expect(page.getByRole('group', { name: 'Confirm deletion' })).toContainText('all days and all sites')
  const previous = (await status(tab)).generation
  await button(page, 'Delete permanently').click()
  await expect(page.getByRole('group', { name: 'Confirm deletion' })).toHaveCount(0)
  await expect.poll(async () => (await status(tab)).generation).toBeGreaterThan(previous)
  await restart(tab, app.url)
  expect((await ledger(tab)).segments).toHaveLength(0)
})
