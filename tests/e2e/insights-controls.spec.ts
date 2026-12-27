import { resolve } from 'node:path'
import { test, expect, accessible, capture, nativeKeys, protect, setGoal, state } from './browser'
import { expectLocked, player } from './facebook'
import { enable, ledger, restart, rule, save, site, status, team } from './insights-support'

test('alerts on a measured unfiltered site, survives a restart and opens matching evidence', async ({
  app,
}) => {
  const { tab, context, open, url } = app
  const { settings } = await enable(tab, false, true)
  await save(tab, { ...settings, warning: 4, budgets: [{ kind: 'all', id: 'daily', value: '', minutes: 1 }] })
  await context.route(site + '/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<main>Stopwatch</main>' }),
  )
  const page = await open(site + '/reel/42')
  await page.setViewportSize({ width: 360, height: 560 })
  const banner = page.locator('attention-insight')
  await expect(banner).toBeVisible({ timeout: 13000 })
  const ax = await accessible(page)
  await expect.poll(ax.names).toContain('View evidence')
  await capture(page, 'insights-alert')
  const info = await ledger(tab)
  expect(info.deliveries).toHaveLength(2)
  expect(info.deliveries.find((d) => d.channel === 'page')?.displayed).toBeGreaterThan(0)
  expect(info.deliveries.find((d) => d.channel === 'system')?.accepted).toBeGreaterThan(0)
  const first = info.segments[0]
  await restart(tab, url)
  await page.evaluate(() => history.replaceState({ position: 1 }, '', location.href))
  await page.waitForTimeout(350)
  await expect(banner).toBeVisible()
  expect((await ledger(tab)).deliveries).toHaveLength(2)
  const [evidence] = await Promise.all([context.waitForEvent('page'), ax.click('View evidence')])
  await expect(evidence.locator('.ai-receipt').first()).toContainText('4%')
  await evidence.locator('.ai-receipt').first().getByRole('button', { name: 'View evidence' }).click()
  await expect(evidence.locator('.ai-item')).toHaveCount(1)
  await expect(evidence.locator('.ai-item')).toContainText('Reels')
  const result = await ledger(tab)
  expect(result.segments.every((s) => s.visit === first.visit)).toBe(true)
  expect(result.deliveries.find((d) => d.channel === 'page')?.action).toBe('evidence')
  expect(await page.locator('attention-feed').count()).toBe(0)
  expect(page.url()).toBe(site + '/reel/42')
})

for (const trigger of ['button', 'text'])
  test(`Back to work via ${trigger} preserves the visit without system notifications`, async ({ app }) => {
    const { tab, context, open } = app
    const work = 'https://work.example/priority'
    await setGoal(tab, 'Write a sketch', work)
    const { settings } = await enable(tab, true, false)
    await save(tab, {
      ...settings,
      warning: 4,
      budgets: [{ kind: 'all', id: 'daily', value: '', minutes: 1 }],
    })
    await context.route(site + '/**', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<textarea>Unsaved</textarea>' }),
    )
    await context.route(work, (r) => r.fulfill({ contentType: 'text/html', body: '<main>Editor</main>' }))
    const page = await open(site + '/reel/12')
    await expect(page.locator('attention-insight')).toBeVisible({ timeout: 13000 })
    const ax = await accessible(page)
    const box = await page.locator('attention-insight').boundingBox()
    expect(box).toBeTruthy()
    const [destination] = await Promise.all([
      context.waitForEvent('page'),
      trigger === 'button' ? ax.click('Back to work') : page.mouse.click(box!.x + 70, box!.y + 65),
    ])
    await expect(destination).toHaveURL(work)
    await expect(page.locator('textarea')).toHaveValue('Unsaved')
    await expect.poll(async () => (await ledger(tab)).deliveries[0]?.returned).toBeGreaterThan(0)
    expect((await ledger(tab)).deliveries).toHaveLength(1)
    expect((await status(tab)).system).toBe(false)
  })
test('an exception never follows a verified group into a member page, a shared post or Reels', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  const active = settings.rules.map((r) =>
    r.id === rule.id ? { ...r, guard: 'off' as const, feed: 'off' as const } : r,
  )
  await save(tab, { ...settings, rules: active })
  await context.route(site + '/**', (r) =>
    new URL(r.request().url()).pathname === '/fixture-media'
      ? r.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
      : r.fulfill({ contentType: 'text/html', body: team + player }),
  )
  const page = await open(site + '/groups/team')
  const gate = page.locator('attention-video-gate')
  await expect(page.locator('video')).toBeVisible()
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => (document.querySelector('h1')!.style.display = 'none'))
  await expectLocked(page)
  await page.evaluate(() => document.querySelector('h1')!.style.removeProperty('display'))
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => history.pushState(null, '', '/groups/team/user/33'))
  await expectLocked(page)
  await page.goBack()
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => history.pushState(null, '', '/groups/team/posts/42'))
  await expectLocked(page)
  await page.evaluate(() => history.pushState(null, '', '/groups/team'))
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => document.querySelector('[role=tab]')!.setAttribute('href', '/groups/unrelated'))
  await expectLocked(page)
  await page.evaluate(() => history.pushState(null, '', '/reel/123'))
  await expectLocked(page)
  await page.evaluate(() => {
    document.querySelector('[role=tab]')!.setAttribute('href', '/groups/team')
    history.pushState(null, '', '/groups/team')
  })
  await expect(gate).toHaveCount(0)
  // Removing the Valuable exception must restore the ordinary site guard.
  await save(tab, { ...(await status(tab)).settings, rules: settings.rules.filter((r) => r.id !== rule.id) })
  await expectLocked(page)
})

test('turning off a filter retains tracking and a revoked tracking grant stops new visits', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  await enable(tab, true, true)
  const popup = await open('popup.html')
  await popup.getByRole('button', { name: 'Filtering 1 site' }).click()
  await popup.getByRole('switch', { name: 'Facebook', exact: true }).click()
  await expect(popup.getByRole('status')).toContainText('Choose sites to filter')
  await popup.close()
  expect((await status(tab)).access).toBe(true)
  const registrations = () =>
    tab.evaluate(async () => (await chrome.scripting.getRegisteredContentScripts()).map((s) => s.id))
  await expect.poll(registrations).toEqual(['insights-observer'])
  await context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: team }))
  const page = await open(site + '/groups/team')
  await page.waitForTimeout(700)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments.length).toBeGreaterThan(0)
  await tab.evaluate(() =>
    chrome.notifications.create('insights-revoked', {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icon/128.png'),
      title: 'Attention',
      message: 'Time limit',
    }),
  )
  const worker = context.serviceWorkers()[0]
  // Observe the real notification API call while the grant is still held.
  await worker.evaluate(() => {
    const clear = chrome.notifications.clear
    chrome.notifications.clear = (async (id: string) => {
      const cleared = await clear(id)
      if (cleared) await chrome.storage.session.set({ cleared })
      return cleared
    }) as typeof chrome.notifications.clear
  })
  await tab.evaluate(() => chrome.permissions.remove({ permissions: ['idle'] }))
  await expect.poll(async () => (await status(tab)).settings.enabled).toBe(false)
  await expect.poll(registrations).toEqual([])
  await expect
    .poll(() => tab.evaluate(async () => (await chrome.storage.session.get('cleared')).cleared))
    .toBe(true)
  const before = await ledger(tab)
  await page.bringToFront()
  await page.evaluate(() => history.pushState(null, '', '/reel/45'))
  await page.waitForTimeout(800)
  await tab.bringToFront()
  expect(await ledger(tab)).toEqual(before)
  expect((await status(tab)).remaining).toBe(false)
  expect((await state(tab)).sites.facebook.enabled).toBe(false)
})

test('narrowing a broad grant injects an already open included site and erases no existing history', async ({
  app,
}) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab, true)
  await save(tab, { ...settings, exclude: ['facebook.com'] })
  await context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: team }))
  const page = await open(site + '/groups/team')
  await page.waitForTimeout(600)
  await tab.bringToFront()
  expect((await ledger(tab)).segments).toEqual([])
  const current = await status(tab)
  await save(tab, { ...current.settings, mode: 'selected', include: ['facebook.com'], exclude: [] })
  expect((await tab.evaluate(() => chrome.permissions.getAll())).origins?.sort()).toEqual([
    'http://*.facebook.com/*',
    'https://*.facebook.com/*',
  ])
  await page.bringToFront()
  await page.waitForTimeout(900)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments[0]?.decision.group).toBe('valuable')
  await save(tab, { ...(await status(tab)).settings, enabled: false })
  expect((await ledger(tab)).segments[0].decision.group).toBe('valuable')
})

async function popupSwitch(tab: import('@playwright/test').Page, name: 'Allow videos' | 'Show full feed') {
  return tab.evaluate((name) => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]?.document
    const root = popup?.querySelector('.quick-rule[aria-busy="false"]')
    return root?.querySelector('[role="switch"][aria-label="' + name + '"]')?.getAttribute('aria-checked')
  }, name)
}

test('a verified source in the real popup can change filtering without pinning an inherited category', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await status(tab)
  await save(tab, { ...settings, names: { neutral: 'N'.repeat(48) } })
  await context.route(site + '/**', (r) => r.fulfill({ contentType: 'text/html', body: team }))
  const page = await open(site + '/groups/team')
  // The real toolbar popup keeps the underlying tab active.
  const read = () =>
    tab.evaluate(
      () =>
        chrome.extension.getViews({ type: 'popup' })[0]?.document.querySelector('.quick-rule')?.textContent,
    )
  await tab.evaluate(() => chrome.action.openPopup())
  await expect.poll(read).toContain('Team')
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0].document
    popup.querySelector<HTMLButtonElement>('[aria-label="Edit rule"]')!.click()
  })
  const initial = await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0].document
    const controls = popup.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      '.quick-rule :is(select,input:checked)',
    )
    const selections = [...controls].map((s) => s.value)
    popup.querySelector<HTMLInputElement>('[name=feed][value=off]')!.click()
    return selections
  })
  expect(initial).toEqual(['', 'inherit', 'inherit'])
  if (await tab.evaluate(() => CSS.supports('appearance', 'base-select'))) {
    const picker = () =>
      tab.evaluate(() => {
        const doc = chrome.extension.getViews({ type: 'popup' })[0]?.document
        return {
          open: !!doc?.querySelector('select:open'),
          focus: doc?.activeElement?.localName,
          feed: doc?.querySelector<HTMLInputElement>('[name=feed]:checked')?.value,
        }
      })
    await tab.evaluate(() =>
      chrome.extension
        .getViews({ type: 'popup' })[0]
        .document.querySelector<HTMLSelectElement>('.quick-rule select')!
        .focus(),
    )
    nativeKeys('space')
    await expect.poll(async () => (await picker()).open).toBe(true)
    nativeKeys('Escape')
    await expect.poll(picker).toEqual({ open: false, focus: 'select', feed: 'off' })
  }
  const layout = await tab.evaluate(async () => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    const doc = popup.document
    const summary = doc.querySelector<HTMLButtonElement>('.summary')!
    const category = doc.querySelector<HTMLSelectElement>('.quick-rule select')!
    const feed = doc.querySelector<HTMLInputElement>('[name=feed]:checked')!
    const frame = () => new Promise(popup.requestAnimationFrame.bind(popup))
    const select = (value: string) => {
      category.value = value
      category.dispatchEvent(new (popup as typeof window).Event('change', { bubbles: true }))
    }
    select('neutral')
    await frame()
    const overflow = doc.documentElement.scrollWidth - doc.documentElement.clientWidth
    const bounds = category.getBoundingClientRect()
    summary.click()
    await frame()
    const hidden = !category.getClientRects().length
    summary.click()
    await frame()
    const result = {
      overflow,
      width: bounds.width,
      height: bounds.height,
      hidden,
      category: category.value,
      feed: feed.value,
    }
    select('')
    return result
  })
  expect(layout).toMatchObject({ hidden: true, category: 'neutral', feed: 'off', overflow: 0 })
  expect(layout.width).toBeGreaterThan(220)
  expect(layout.height).toBeGreaterThanOrEqual(44)
  expect(layout.height).toBeLessThanOrEqual(96)
  const readyWhenShown = await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    const root = popup.document.querySelector('.quick-rule')!
    // Polling can skip the first render and hide a lost click during the refresh.
    return new Promise<boolean>((resolve) => {
      let locked = false
      const observer = new MutationObserver(() => {
        if (root.querySelector('form')) {
          locked =
            root.getAttribute('aria-busy') === 'true' &&
            !root.querySelector('form :is(button, select, input):enabled')
          return
        }
        const mark = root.querySelector<HTMLButtonElement>('.group-category [data-category=valuable]')
        clearTimeout(timer)
        observer.disconnect()
        resolve(
          locked &&
            mark?.textContent === 'Valuable' &&
            !mark.disabled &&
            mark.getAttribute('aria-pressed') === 'false',
        )
      })
      const timer = setTimeout(() => {
        observer.disconnect()
        resolve(false)
      }, 3000)
      observer.observe(root, { childList: true, subtree: true, attributes: true })
      root.querySelector<HTMLButtonElement>('[type="submit"]')!.click()
    })
  })
  expect(readyWhenShown).toBe(true)
  await expect
    .poll(async () => (await status(tab)).settings.rules.find((r) => r.kind === 'scope'))
    .toMatchObject({ category: null, value: 'group:team', feed: 'off', guard: 'inherit' })
  // Removing the last override changes the inferred shortcut, but Undo
  // must still restore the previous selector and never pin its category.
  await expect.poll(() => popupSwitch(tab, 'Show full feed')).toBe('true')
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    const doc = popup.document
    doc.querySelector<HTMLButtonElement>('[aria-label="Edit rule"]')!.click()
  })
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    popup.document.querySelector<HTMLInputElement>('[name=feed][value=inherit]')!.click()
    popup.document.querySelector<HTMLButtonElement>('.quick-rule [type="submit"]')!.click()
  })
  await expect.poll(() => popupSwitch(tab, 'Show full feed')).toBe('false')
  expect((await status(tab)).settings.rules.some((r) => r.kind === 'scope')).toBe(false)
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0].document
    popup.querySelector<HTMLButtonElement>('.quick-rule [aria-label="Undo"]')!.click()
  })
  await expect.poll(() => popupSwitch(tab, 'Show full feed')).toBe('true')
  await expect.poll(read).toContain('Inherited · Wasted')
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0].document
    popup.querySelector<HTMLButtonElement>('.quick-rule button')!.click()
  })
  await expect
    .poll(async () => (await status(tab)).settings.rules.find((r) => r.kind === 'scope'))
    .toMatchObject({ category: 'valuable', value: 'group:team', feed: 'off', guard: 'inherit' })
  expect((await status(tab)).settings.enabled).toBe(false)
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0]?.close())
  await page.bringToFront()
  expect((await ledger(tab)).segments).toEqual([])
  await tab.bringToFront()
  await tab.keyboard.press('i')
  await expect(tab.getByText('Where did your time go?')).toBeVisible()
})
for (const stopWorker of [false, true]) {
  test(
    'toolbar closes without losing the next short visit, worker restart = ' + stopWorker,
    async ({ app }) => {
      const { tab, context, open, url } = app
      await enable(tab, true)
      const site = 'news.example'
      await context.route('https://' + site + '/**', (r) =>
        r.fulfill({ contentType: 'text/html', body: '<main>Sample</main>' }),
      )
      const page = await open('https://' + site + '/news')
      await tab.evaluate(() => chrome.action.openPopup())
      await expect
        .poll(() =>
          tab.evaluate(
            () =>
              !!chrome.extension
                .getViews({ type: 'popup' })[0]
                ?.document.querySelector('.quick-rule .rule-actions button:first-of-type:enabled'),
          ),
        )
        .toBe(true)
      await tab.evaluate(() =>
        chrome.extension
          .getViews({ type: 'popup' })[0]
          .document.querySelector<HTMLButtonElement>('.quick-rule .rule-actions button:first-of-type')!
          .click(),
      )
      await expect
        .poll(async () => (await status(tab)).settings.rules.find((r) => r.site === site)?.category)
        .toBe('valuable')
      if (stopWorker) {
        await restart(tab, url)
        // Let the initial page pulses finish while the toolbar owns focus.
        await tab.waitForTimeout(4100)
      }
      await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
      await page.bringToFront()
      // Switch away before the next regular ten-second pulse.
      await page.waitForTimeout(1900)
      await tab.bringToFront()
      await expect
        .poll(async () =>
          (await ledger(tab)).segments
            .filter((s) => s.page.site === site && s.decision.group === 'valuable')
            .reduce((total, s) => total + s.end - s.start, 0),
        )
        .toBeGreaterThan(1000)
    },
  )
}

test('only one window counts and excluded hosts interrupt the observed chain', async ({ app }) => {
  const { tab, context, open } = app
  const { settings } = await enable(tab, true)
  await save(tab, { ...settings, exclude: ['private.example'] })
  for (const host of ['one.example', 'two.example', 'private.example']) {
    await context.route('https://' + host + '/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<main>Sample</main>' }),
    )
  }
  const at = Date.now()
  const one = await open('https://one.example/a?token=secret')
  await one.waitForTimeout(950)
  const [two] = await Promise.all([
    context.waitForEvent('page'),
    tab.evaluate(() => chrome.windows.create({ url: 'about:blank', focused: true })),
  ])
  await two.goto('https://two.example/b')
  await expect(two.getByRole('main')).toBeVisible()
  await two.waitForTimeout(950)
  await two.goto('https://private.example/secret')
  await two.waitForTimeout(1400)
  await two.goto('https://two.example/c')
  await two.waitForTimeout(950)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments.length).toBeGreaterThanOrEqual(3)
  const rows = (await ledger(tab)).segments
  expect(rows.map((s) => s.page.site)).toEqual(['one.example', 'two.example', 'two.example'])
  expect(rows[2].chain).not.toBe(rows[1].chain)
  expect(rows.every((r, i) => !i || r.start >= rows[i - 1].end)).toBe(true)
  const counted = rows.reduce((n, r) => n + r.end - r.start, 0)
  expect(counted).toBeLessThan(Date.now() - at - 900)
  expect(counted).toBeGreaterThan(1800)
  expect(JSON.stringify(rows)).not.toMatch(/private|secret|token/)
})

test('closing the settings page during cleanup leaves an existing filter usable and offers safe cleanup', async ({
  app,
}) => {
  const { tab, open } = app
  await protect(app)
  const { settings } = await enable(tab, true)
  // No listener remains for this settings action, as if the user closed the tab.
  await tab.evaluate(
    (settings) =>
      chrome.runtime.sendMessage({
        kind: 'insights',
        body: {
          op: 'save',
          change: { settings: { ...settings, enabled: false } },
          token: 'expired',
        },
      }),
    settings,
  )
  const paused = await status(tab)
  expect(paused.settings.enabled).toBe(false)
  expect(paused.remaining).toBe(true)
  expect((await state(tab)).sites.facebook.enabled).toBe(true)
  const page = await open('newtab.html#insights/settings')
  await page.getByRole('button', { name: 'Release unused access' }).click()
  await expect.poll(async () => (await status(tab)).remaining).toBe(false)
  expect((await state(tab)).sites.facebook.enabled).toBe(true)
  const access = await tab.evaluate(() => chrome.permissions.getAll())
  expect(access.origins).toContain('https://web.facebook.com/*')
  expect(access.origins).not.toContain('https://*/*')
  expect(access.permissions).not.toContain('idle')
})

test('a real Settings click preserves existing protection across a broad grant downgrade', async ({
  app,
}) => {
  const { tab, open } = app
  await protect(app)
  await enable(tab, true)
  const page = await open('newtab.html#insights/settings')
  await page.getByRole('button', { name: 'Turn off tracking' }).click()
  await expect(page.getByText('Tracking off', { exact: true })).toBeVisible()
  await expect.poll(async () => (await status(tab)).remaining).toBe(false)
  const access = await tab.evaluate(() => chrome.permissions.getAll())
  expect(access.origins).toContain('https://web.facebook.com/*')
  expect(access.origins).not.toContain('https://*/*')
  expect((await state(tab)).sites.facebook.enabled).toBe(true)
})

test('a retained real popup draft cannot replace a newer rule after its context refreshes', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  await context.route(site + '/**', (route) => route.fulfill({ contentType: 'text/html', body: team }))
  await open(site + '/groups/team')
  await tab.evaluate(() => chrome.action.openPopup())
  const text = () =>
    tab.evaluate(
      () =>
        chrome.extension.getViews({ type: 'popup' })[0]?.document.querySelector('.quick-rule')?.textContent,
    )
  await expect.poll(text).toContain('Team')
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    popup.document.querySelector<HTMLButtonElement>('[aria-label="Edit rule"]')!.click()
  })
  await expect.poll(text).toContain('Future visits only')
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    popup.document.querySelector<HTMLInputElement>('[name=feed][value=off]')!.click()
    popup.document.querySelector<HTMLButtonElement>('.summary')!.click()
  })
  const { settings } = await status(tab)
  await save(tab, { ...settings, rules: [...settings.rules, rule] })
  await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    popup.document.querySelector<HTMLInputElement>('.language input[value="vi"]')!.click()
  })
  await expect
    .poll(() =>
      tab.evaluate(
        () =>
          chrome.extension
            .getViews({ type: 'popup' })[0]
            .document.querySelector('.quick-rule .source-category')?.textContent,
      ),
    )
    .toBe('Hữu ích')
  await tab.evaluate(() =>
    chrome.extension
      .getViews({ type: 'popup' })[0]
      .document.querySelector<HTMLButtonElement>('.summary')!
      .click(),
  )
  await tab.evaluate(() =>
    chrome.extension
      .getViews({ type: 'popup' })[0]
      .document.querySelector<HTMLButtonElement>('.quick-rule [type=submit]')!
      .click(),
  )
  await expect.poll(text).toContain('đã thay đổi')
  const draft = await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0]
    return [
      ...popup.document.querySelectorAll<HTMLSelectElement | HTMLInputElement>(
        '.quick-rule :is(select,input:checked)',
      ),
    ].map((el) => el.value)
  })
  expect(draft).toEqual(['', 'off', 'inherit'])
  const disabled = await tab.evaluate(() => {
    const popup = chrome.extension.getViews({ type: 'popup' })[0].document
    const locked = popup.querySelector<HTMLButtonElement>('.quick-rule [type=submit]')!.disabled
    popup.querySelector<HTMLButtonElement>('.quick-rule form [type=button]')!.click()
    return locked
  })
  expect(disabled).toBe(true)
  await expect.poll(text).not.toContain('đã thay đổi')
  expect((await status(tab)).settings.rules.find((r) => r.kind === 'scope')).toMatchObject({
    category: 'valuable',
    feed: 'inherit',
  })
})

test('compact Facebook group unlocks immediately in the toolbar, respects overrides and relocks on exit', async ({
  app,
}) => {
  const { tab, open, context } = app
  await protect(app)
  const compact =
    '<title>Design Lab | Facebook</title><main role="main"><h1>Design Lab</h1><div role="tablist" style="visibility:hidden"><a role="tab" aria-selected="true">Discussion</a></div><a id="sticky" href="/groups/team/">Design Lab</a><div role="feed">' +
    player +
    '</div></main>'
  await context.route(site + '/**', (r) =>
    new URL(r.request().url()).pathname === '/fixture-media'
      ? r.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
      : r.fulfill({ contentType: 'text/html', body: compact }),
  )
  const page = await open(site + '/groups/team')
  const gate = page.locator('attention-video-gate')
  await expectLocked(page)
  await tab.evaluate(() => chrome.action.openPopup())
  const read = () =>
    tab.evaluate(
      () =>
        chrome.extension
          .getViews({ type: 'popup' })[0]
          ?.document.querySelector('.quick-rule[aria-busy="false"]')?.textContent,
    )
  const click = (selector: string) =>
    tab.evaluate(
      (selector) =>
        chrome.extension
          .getViews({ type: 'popup' })[0]
          .document.querySelector<HTMLButtonElement>('.quick-rule ' + selector)!
          .click(),
      selector,
    )
  await expect.poll(read).toContain('Design Lab')
  expect(await read()).not.toContain('Wasted today')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('false')
  await click('.rule-actions button')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('true')
  await expect(gate).toHaveCount(0)
  await expect(page.locator('video')).toHaveCSS('opacity', '1')
  await click('[aria-label="Edit rule"]')
  const modes = await tab.evaluate(() => {
    const doc = chrome.extension.getViews({ type: 'popup' })[0].document
    return Array.from(doc.querySelectorAll('.quick-rule fieldset')).map((x) => [
      x.querySelector('legend')!.textContent,
      ...Array.from(x.querySelectorAll('label'), (l) => l.textContent),
    ])
  })
  expect(modes).toEqual([
    ['Feed', 'Auto', 'Show all', 'Filter'],
    ['VideosAuto allows videos', 'Auto', 'Allow', 'Block'],
  ])
  await click('button[type=button]')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('true')
  await click('[aria-label="Allow videos"]')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('false')
  await expectLocked(page)
  await click('[aria-label="Undo"]')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('true')
  await expect(gate).toHaveCount(0)
  await expect.poll(() => popupSwitch(tab, 'Show full feed')).toBe('false')
  await click('[aria-label="Show full feed"]')
  await expect.poll(() => popupSwitch(tab, 'Show full feed')).toBe('true')
  await expect.poll(() => popupSwitch(tab, 'Allow videos')).toBe('true')
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0]?.close())
  await page.bringToFront()
  await page.evaluate(() => {
    document.querySelector('#sticky')!.firstChild!.nodeValue = 'Other'
  })
  await expectLocked(page)
  await page.evaluate(() => {
    document.querySelector('#sticky')!.firstChild!.nodeValue = 'Design Lab'
  })
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => history.pushState(null, '', '/reel/42'))
  await expectLocked(page)
  await page.goBack()
  await expect(gate).toHaveCount(0)
  await page.reload()
  await expect(page.locator('video')).toHaveCSS('opacity', '1')
  await expect(gate).toHaveCount(0)
})

test('saved Video Guard Off survives compact group navigation, scope changes and a worker restart', async ({
  app,
}) => {
  const { tab, open, context, url } = app
  await protect(app)
  const { settings } = await enable(tab)
  await save(tab, {
    ...settings,
    rules: settings.rules.map((r) => (r.id === rule.id ? { ...r, category: 'neutral', guard: 'off' } : r)),
  })
  const markup =
    '<main role="main"><h1>Studio</h1><div role="tablist"><a role="tab" aria-selected="true" href="/groups/team/">Discussion</a></div><a href="/groups/team/">Studio</a><div role="feed">' +
    player +
    player +
    '</div></main>'
  await context.route(site + '/**', (r) =>
    new URL(r.request().url()).pathname === '/fixture-media'
      ? r.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
      : r.fulfill({ contentType: 'text/html', body: markup }),
  )
  const page = await open(site + '/groups/team')
  const gates = page.locator('attention-video-gate')
  const visible = async () => {
    await expect(gates).toHaveCount(0)
    await expect
      .poll(() =>
        page.locator('video').evaluateAll((items) => items.map((item) => getComputedStyle(item).opacity)),
      )
      .toEqual(['1', '1'])
  }
  await visible()
  // Early navigation can accrue time under the site rule before group verification.
  await expect.poll(async () => (await ledger(tab)).segments.at(-1)?.decision.group).toBe('neutral')
  const used = (await ledger(tab)).segments.reduce(
    (sum, segment) => (segment.decision.group === 'wasted' ? sum + segment.end - segment.start : sum),
    0,
  )
  await tab.evaluate(() => chrome.action.openPopup())
  await expect
    .poll(() =>
      tab.evaluate(() => {
        const popup = chrome.extension.getViews({ type: 'popup' })[0]?.document
        const progress = popup?.querySelector('progress')
        return [
          progress?.value,
          progress?.max,
          popup?.querySelector('.source-controls [role=switch]')?.getAttribute('aria-checked'),
        ]
      }),
    )
    .toEqual([used, 1800000, 'true'])
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0]?.close())
  await page.bringToFront()
  await page.evaluate(() => {
    const nav = document.querySelector<HTMLElement>('[role=tab]')!
    nav.style.visibility = 'hidden'
    nav.removeAttribute('href')
    window.scrollTo(0, 320)
  })
  await restart(tab, url)
  await visible()
  await page.evaluate(() => history.pushState(null, '', '/groups/other'))
  await expect(gates).toHaveCount(2)
  await page.goBack()
  await visible()
  await page.evaluate(() => history.pushState(null, '', '/'))
  await expect(gates).toHaveCount(2)
})
