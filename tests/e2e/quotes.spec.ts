import type { Page } from '@playwright/test'
import type { QuoteContext } from '../../src/feeds/context-quotes'
import { quotePool } from '../../src/feeds/quotes'
import { openSettings, accessible, button, capture, expect, protect, setGoal, state, test } from './browser'
import { facebook, facebookPages } from './facebook'

async function readTabQuote(tab: Page) {
  const line = tab.locator('footer blockquote button > span')
  await expect(line).toBeVisible()
  return line.innerText()
}

async function feedQuote(page: Page) {
  await expect(page.locator('attention-feed')).toHaveCount(1)
  const ui = await accessible(page)
  try {
    let text = ''
    await expect
      .poll(async () => {
        const parts = (await ui.tree()).filter((n) => n.role?.value === 'StaticText')
        text = String(parts.find((n) => String(n.name?.value).startsWith('“'))?.name?.value ?? '')
        return text
      })
      .toBeTruthy()
    return text
  } finally {
    await ui.session.detach()
  }
}

test('new tabs and reloads get another quote, returning to a tab keeps its own quote', async ({ app }) => {
  const { tab, open } = app
  const first = await readTabQuote(tab)
  const revision = (await state(tab)).revision
  await tab.reload()
  const second = await readTabQuote(tab)
  expect(second).not.toEqual(first)
  const other = await open('chrome://newtab/')
  expect(await readTabQuote(other)).not.toEqual(second)
  await tab.bringToFront()
  await openSettings(tab)
  await tab.keyboard.press('Escape')
  expect(await readTabQuote(tab)).toEqual(second)
  expect((await state(tab)).revision).toBe(revision)
  await tab.reload()
  expect(await readTabQuote(tab)).not.toEqual(second)
})

test('refreshing a filtered Facebook feed changes the prompt, switching tabs does not', async ({ app }) => {
  await facebookPages(app.context)
  await protect(app)
  const page = await app.open(facebook + '/')
  const first = await feedQuote(page)
  await app.tab.bringToFront()
  await page.bringToFront()
  expect(await feedQuote(page)).toBe(first)
  const seen = new Set([first])
  // Exercise more reloads than the entire legacy Facebook collection.
  for (let i = 0; i < 10; i++) {
    await page.reload()
    const line = await feedQuote(page)
    expect(seen.has(line), line).toBe(false)
    seen.add(line)
  }
})

test('Facebook counts feed entries, with the fifth visit overriding both focus and the goal', async ({
  app,
}) => {
  const { tab, context, open } = app
  const title = 'Finish the project proposal'
  await facebookPages(context)
  await setGoal(tab, title)
  await protect(app)
  const { quotes } = await state(tab)
  const matches = (line: string, detail: QuoteContext) =>
    quotePool('en', quotes, 'facebook', detail).some((q) => line === '“' + q.text + '”')

  const page = await open(facebook + '/')
  const first = await feedQuote(page)
  expect(first).toContain(title)
  expect(matches(first, { kind: 'goal', title })).toBe(true)
  const ui = await accessible(page)
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).toContain('Next quote')
  await ui.click('Next quote')
  await expect.poll(() => feedQuote(page)).not.toBe(first)
  const next = await feedQuote(page)
  expect(matches(next, { kind: 'goal', title })).toBe(true)
  await ui.session.detach()
  await tab.bringToFront()
  await page.bringToFront()
  expect(await feedQuote(page)).toBe(next)

  await tab.bringToFront()
  await button(tab, 'Start now').click()
  await expect(tab.getByRole('timer')).toBeVisible()
  const startedAt = (await state(tab)).timer!.startedAt!
  await page.bringToFront()
  const elapsed = () => Math.floor((Date.now() - startedAt) / 1000)
  for (let visit = 2; visit <= 4; visit++) {
    // A reload can straddle a second boundary before the worker draws the prompt.
    const before = elapsed()
    await page.reload()
    const line = await feedQuote(page)
    const readings = Array.from({ length: elapsed() - before + 1 }, (_, i) => before + i)
    expect(
      readings.some((seconds) => matches(line, { kind: 'focus', seconds })),
      line,
    ).toBe(true)
  }

  await page.evaluate(() => history.pushState(null, '', '/messages/'))
  await expect(page.locator('attention-feed')).toHaveCount(0)
  await page.evaluate(() => history.pushState(null, '', '/'))
  await expect.poll(async () => matches(await feedQuote(page), { kind: 'return', visits: 5 })).toBe(true)
  await page.reload()
  expect(matches(await feedQuote(page), { kind: 'return', visits: 6 })).toBe(true)
  expect((await state(tab)).timer).toMatchObject({ phase: 'focus', startedAt })
})

const pair = [
  { text: 'Finish the first draft.', author: 'Minh' },
  { text: 'One paragraph at a time.', author: 'An' },
]

async function useCollection(tab: Page) {
  const reply = await tab.evaluate(async (quotes) => {
    await chrome.runtime.sendMessage({ kind: 'change', action: { type: 'quote-built-in', enabled: false } })
    return chrome.runtime.sendMessage({
      kind: 'change',
      action: {
        type: 'quote-list',
        previous: null,
        list: { id: 'personal', name: 'My list', enabled: true, quotes },
      },
    })
  }, pair)
  expect(reply.ok).toBe(true)
  await expect(tab.locator('footer blockquote cite')).toHaveText(/^(An|Minh)$/)
}

test('quote toolbar cycles the enabled list, keeps the last line readable, and restores hidden quotes', async ({
  app: { tab },
}) => {
  await useCollection(tab)
  const first = await readTabQuote(tab)
  const options = button(tab, 'Quote options')
  const next = button(tab, 'Next quote')
  const future = tab.getByRole('checkbox', { name: 'Show this quote in future' })
  const line = tab.locator('footer blockquote button > span')
  const author = tab.locator('footer cite')
  await options.hover()
  await expect(author).toHaveCSS('opacity', '1')
  await options.click()
  await next.click()
  await expect(line).not.toHaveText(first)
  const second = await readTabQuote(tab)
  await expect(author).toHaveText(pair.find((q) => second.includes(q.text))!.author)
  await future.uncheck()
  await expect(future).not.toBeChecked()
  expect(await readTabQuote(tab)).toBe(second)
  await future.check()
  await expect(future).toBeChecked()
  await future.uncheck()
  await expect(future).not.toBeChecked()
  await next.click()
  await expect(line).toHaveText(first)
  await expect(next).toBeDisabled()
  await tab.keyboard.press('Escape')
  await expect(next).toHaveCount(0)
  for (let i = 0; i < 3; i++) {
    await tab.reload()
    expect(await readTabQuote(tab)).toBe(first)
  }
  await options.click()
  await future.uncheck()
  await expect(future).not.toBeChecked()
  await tab.reload()
  await expect(tab.locator('.attention-dashboard')).toBeVisible()
  await expect(options).toHaveCount(0)
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  await button(tab, 'Quotes').click()
  await button(tab, 'Restore hidden quotes (2)').click()
  await expect(button(tab, 'Restore hidden quotes (2)')).toHaveCount(0)
  await tab.keyboard.press('Escape')
  await options.click()
  await expect(next).toBeEnabled()
  await button(tab, 'More options').click()
  await expect(tab.getByRole('dialog', { name: 'Quotes', exact: true })).toBeVisible()
  expect((await state(tab)).quotes.lists[0].quotes).toEqual(pair)
})

test('feed controls change one quote, apply the site theme, and link back to the local editor', async ({
  app,
}) => {
  const { tab, context, open, url } = app
  await setGoal(tab, 'Finish the project proposal')
  await useCollection(tab)
  await protect(app)
  const origin = 'https://web.facebook.com/'
  await context.route(origin + '**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body style="background:#f0f2f5;margin:24px auto;max-width:680px"><main><div role="feed">Feed</div></main></body>',
    }),
  )
  const page = await open(origin)
  await page.setViewportSize({ width: 740, height: 505 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const ui = await accessible(page)
  const first = await feedQuote(page)
  async function select(name: string, role = 'button') {
    const node = (await ui.tree()).find((n) => n.role?.value === role && n.name?.value === name)
    if (!node?.backendDOMNodeId) throw Error('Missing ' + name)
    await ui.session.send('DOM.scrollIntoViewIfNeeded', { backendNodeId: node.backendDOMNodeId })
    const { x, y } = await ui.point(name, role)
    await page.mouse.click(x, y)
  }
  expect(await ui.names()).not.toContain('Quote options')
  await capture(page, 'quote-card')
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).toContain('Done')
  await capture(page, 'quote-toolbar')
  await select('Next quote')
  await expect.poll(() => feedQuote(page)).not.toEqual(first)
  const current = await feedQuote(page)
  await select('Dark mode', 'switch')
  await expect.poll(async () => (await state(tab)).sites.facebook.theme).toBe('dark')
  expect((await state(tab)).sites.youtube.theme).toBe('system')
  const hiddenCount = () =>
    tab.evaluate(async () => (await chrome.runtime.sendMessage({ kind: 'read' })).data.hiddenQuotes)
  await select('Hide this quote')
  await expect.poll(hiddenCount).toBe(1)
  await expect.poll(ui.names).toContain('Restore quote')
  expect(await feedQuote(page)).toBe(current)
  await capture(page, 'quote-dark')
  await select('Restore quote')
  await expect.poll(hiddenCount).toBe(0)
  await expect.poll(ui.names).toContain('Hide this quote')
  await select('Hide this quote')
  await expect.poll(hiddenCount).toBe(1)
  await select('Done')
  await expect.poll(ui.names).not.toContain('Next quote')
  await page.reload()
  expect(await feedQuote(page)).toBe(first)
  await page.keyboard.press('Alt+q')
  await expect.poll(ui.names).toContain('Manage quotes')
  await page.setViewportSize({ width: 320, height: 620 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0)
  await capture(page, 'quote-narrow')
  const opened = context.waitForEvent('page')
  await select('Manage quotes')
  const settings = await opened
  await expect(settings).toHaveURL(url + 'newtab.html#quotes')
  await expect(button(settings, 'Restore hidden quotes (1)')).toBeVisible()
  await settings.close()
  await ui.session.detach()
})

test('Messenger, non-feed pages and missing cards never consume the next Facebook quote', async ({ app }) => {
  const { tab, open, context } = app
  await useCollection(tab)
  await protect(app)
  await context.route(facebook + '/**', (route) => {
    const url = new URL(route.request().url())
    const hasFeed = !url.searchParams.has('empty')
    return route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><body><nav><a href="/reels/">Reels</a></nav><main>' +
        (hasFeed ? '<div role="feed">Original</div>' : '') +
        '</main></body>',
    })
  })
  const home = await open(facebook + '/')
  const first = await feedQuote(home)
  await home.evaluate(() => history.pushState(null, '', '/messages/'))
  await expect(home.locator('attention-feed')).toHaveCount(0)
  const msg = await open(facebook + '/messages/')
  await expect(msg.getByText('Reels')).toBeHidden()
  await expect(msg.locator('attention-feed')).toHaveCount(0)
  const second = await feedQuote(await open(facebook + '/'))
  expect(second).not.toBe(first)
  const empty = await open(facebook + '/?empty')
  await expect(empty.getByText('Reels')).toBeHidden()
  await expect(empty.locator('attention-feed')).toHaveCount(0)
  await home.bringToFront()
  // A visibility notification can arrive even while the feed card is gone.
  await home.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(home.locator('attention-feed')).toHaveCount(0)
  const third = await feedQuote(await open(facebook + '/'))
  expect(third).not.toBe(second)
  await empty.bringToFront()
  await empty.evaluate(() => (document.querySelector('main')!.innerHTML = '<div role="feed">Late</div>'))
  expect(await feedQuote(empty)).not.toBe(third)
  await home.bringToFront()
  await home.evaluate(() => history.pushState(null, '', '/'))
  expect(await feedQuote(home)).toBe(first)
})

test('a new tab also avoids the last line seen after returning to an older tab', async ({
  app: { tab, open },
}) => {
  await useCollection(tab)
  const first = await readTabQuote(tab)
  const second = await open('chrome://newtab/')
  expect(await readTabQuote(second)).not.toBe(first)
  await tab.bringToFront()
  await expect.poll(() => tab.evaluate(() => !document.hidden)).toBe(true)
  expect(await readTabQuote(tab)).toBe(first)
  const third = await open('chrome://newtab/')
  expect(await readTabQuote(third)).not.toBe(first)
})

test('long personal lines stay compact until opened, and the whole quote can be read at narrow widths', async ({
  app: { tab },
}) => {
  await setGoal(tab, 'Finish the draft')
  const text = 'Viết tới cuối đoạn rồi mới mở trang khác. '.repeat(12).slice(0, 500).trim()
  const author = 'Đ'.repeat(120)
  const result = await tab.evaluate(
    async (q) => {
      await chrome.runtime.sendMessage({ kind: 'change', action: { type: 'quote-built-in', enabled: false } })
      return chrome.runtime.sendMessage({
        kind: 'change',
        action: {
          type: 'quote-list',
          previous: null,
          list: { id: 'long', name: 'Mine', enabled: true, quotes: [q] },
        },
      })
    },
    { text, author },
  )
  expect(result.ok).toBe(true)
  await expect(tab.locator('footer cite')).toHaveText(author)
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [360, 740],
    [320, 640],
  ]) {
    await tab.setViewportSize({ width, height })
    const preview = tab.locator('footer blockquote span')
    expect(
      await preview.evaluate((el) => el.clientHeight / Number.parseFloat(getComputedStyle(el).lineHeight)),
    ).toBeLessThan(2.1)
    await button(tab, 'Quote options').click()
    const full = tab.getByRole('dialog', { name: 'Quote options' }).locator('p')
    await expect(full).toHaveText('“' + text + '” — ' + author)
    const toolbar = await tab.getByRole('dialog', { name: 'Quote options' }).boundingBox()
    expect(toolbar!.y).toBeGreaterThan(0)
    expect(toolbar!.x).toBeGreaterThan(0)
    expect(toolbar!.x + toolbar!.width).toBeLessThan(width)
    if (width <= 375) {
      const goal = await tab.getByRole('heading', { name: 'Finish the draft' }).boundingBox()
      expect(toolbar!.y).toBeGreaterThan(goal!.y + goal!.height)
      for (const name of ['Next quote', 'More options']) {
        const action = await button(tab, name).boundingBox()
        expect(action!.width).toBeGreaterThanOrEqual(44)
        expect(action!.height).toBeGreaterThanOrEqual(44)
      }
    }
    expect(await full.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
    await full.focus()
    await tab.keyboard.press('End')
    await expect
      .poll(() => full.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight))
      .toBeLessThan(2)
    await tab.keyboard.press('Escape')
    await expect(full).toBeHidden()
  }
})

test('a background feed waits for visibility and a Facebook DOM replacement does not inflate visits', async ({
  app,
}) => {
  const { tab, context } = app
  await context.route(facebook + '/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body><main></main></body>' }),
  )
  await protect(app)
  const page = await app.open(facebook + '/')
  // Playwright normally emulates focus even in a background tab.
  const session = await context.newCDPSession(page)
  await session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  await tab.bringToFront()
  const selected = () => tab.evaluate(async () => (await chrome.tabs.getCurrent())?.active)
  await expect.poll(selected).toBe(true)
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(false)
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div role="feed">Late feed</div>'))
  await expect(page.getByRole('feed', { includeHidden: true })).toBeAttached()
  await expect(page.getByRole('feed', { includeHidden: true })).toBeHidden()
  expect(await selected()).toBe(true)
  const count = () =>
    tab.evaluate(async () => {
      const key = 'quoteSlots:facebook'
      const source = (await chrome.storage.session.get(key))[key] as { visits: number[] } | undefined
      return source?.visits.length ?? 0
    })
  expect(await count()).toBe(0)
  await page.bringToFront()
  const original = await feedQuote(page)
  expect(await count()).toBe(1)
  await page.evaluate(() => document.querySelector('[role=feed]')!.remove())
  await expect(page.locator('attention-feed')).toHaveCount(0)
  await page.evaluate(() =>
    document.body.insertAdjacentHTML('beforeend', '<div role="feed">Replacement</div>'),
  )
  expect(await feedQuote(page)).toEqual(original)
  expect(await count()).toBe(1)
  await session.detach()
})

test('a stale quote editor keeps multiline text and cannot replace another tab’s list', async ({
  app: { tab, open },
}) => {
  await useCollection(tab)
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  await button(tab, 'Quotes').click()
  await button(tab, 'List options').click()
  await tab.getByRole('menuitem', { name: 'Edit' }).click()
  const text = tab.getByLabel('Quote 1', { exact: true })
  await text.fill('Một việc\nmỗi lần')
  const other = await open('newtab.html#quotes')
  await button(other, 'List options').click()
  await other.getByRole('menuitem', { name: 'Edit' }).click()
  await button(other, 'Add quote').click()
  await other.getByLabel('Quote 3', { exact: true }).fill('New in another tab')
  await button(other, 'Save list').click()
  await expect(button(other, 'New list')).toBeVisible()
  await tab.bringToFront()
  await button(tab, 'Save list').click()
  await expect(tab.getByRole('alert')).toContainText('another tab')
  await expect(text).toHaveValue('Một việc\nmỗi lần')
  expect((await state(tab)).quotes.lists[0].quotes).toEqual([
    ...pair,
    { text: 'New in another tab', author: '' },
  ])
})
