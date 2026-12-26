import type { Page } from '@playwright/test'
import { expect, test, protect, state, button, permission, capture } from './browser'
import { command, enable, ledger, restart, save, site, status, team } from './insights-support'

test('measures an opt-in group and Reels without enabling filtering, and never resurrects erased evidence', async ({
  app,
}) => {
  const { tab, context, open } = app
  await context.route(site + '/**', (route) => route.fulfill({ contentType: 'text/html', body: team }))
  expect((await status(tab)).settings).toMatchObject({ enabled: false, budgets: [{ minutes: 30 }] })
  const page = await open(site + '/groups/team/?token=private')
  expect((await ledger(tab)).segments).toEqual([])
  expect((await enable(tab)).access).toBe(true)
  expect((await state(tab)).sites.facebook.enabled).toBe(false)
  await page.bringToFront()
  await page.waitForTimeout(1300)
  await page.evaluate(() => history.pushState(null, '', '/reel/42?token=private#private'))
  await page.waitForTimeout(1200)
  await tab.bringToFront()
  await expect
    .poll(async () => (await ledger(tab)).segments.map((s) => s.decision.group))
    .toEqual(['valuable', 'wasted'])
  const data = await ledger(tab)
  expect(JSON.stringify(data)).not.toMatch(/private|token|Members only/)
  expect(await page.locator('attention-video-gate').count()).toBe(0)
  const { settings } = await status(tab)
  await command(tab, {
    op: 'visit',
    visit: data.segments[1].visit,
    category: 'neutral',
    reflection: { note: 'secret note', motive: 'break' },
    expected: settings.revision,
    generation: data.generation,
  })
  await expect.poll(async () => (await ledger(tab)).segments.at(-1)?.decision.group).toBe('neutral')
  await command(tab, {
    op: 'erase',
    site: 'facebook.com',
    expected: settings.revision,
    generation: (await ledger(tab)).generation,
  })
  await restart(tab, app.url)
  await expect.poll(async () => (await ledger(tab)).segments).toEqual([])
  expect(JSON.stringify(await tab.evaluate(() => chrome.storage.local.get(null)))).not.toContain(
    'secret note',
  )
})
for (const order of ['tracking first', 'filter first']) {
  test('separates broad tracking access from site filtering, ' + order, async ({ app }) => {
    const { tab } = app
    if (order === 'filter first') await protect(app)
    const { settings } = await enable(tab, true)
    if (order === 'tracking first') {
      const popup = await app.open('popup.html')
      await popup.getByRole('button', { name: 'Choose sites to filter' }).click()
      await popup.getByRole('switch', { name: 'Facebook', exact: true }).click()
      await expect(popup.getByRole('status')).toContainText('Filtering 1 site')
      await popup.close()
    }
    expect((await state(tab)).sites.facebook.enabled).toBe(true)
    const off = await save(tab, { ...settings, enabled: false })
    expect(off.settings.enabled).toBe(false)
    expect((await state(tab)).sites.facebook.enabled).toBe(true)
    const grants = await tab.evaluate(() => chrome.permissions.getAll())
    expect(grants.origins).toContain('https://web.facebook.com/*')
    expect(grants.origins).not.toContain('https://*/*')
    expect(grants.permissions).not.toContain('idle')
    const scripts = await tab.evaluate(() => chrome.scripting.getRegisteredContentScripts())
    expect(scripts.map((s) => s.id)).toEqual(['attention-facebook'])
  })
}

async function openInsights(tab: Page) {
  await tab.bringToFront()
  await tab.keyboard.press('Escape')
  await tab.locator('.attention-dashboard').click({ position: { x: 10, y: 10 } })
  await tab.keyboard.press('i')
  const dialog = tab.getByRole('dialog', { name: 'Insights' })
  await expect(dialog).toBeVisible()
  return dialog
}

test('onboarding saves a custom limit and handles denial, then relabels, exports and removes a visit', async ({
  app,
}) => {
  const { tab, context, open } = app
  const dialog = await openInsights(tab)
  await expect(dialog.getByRole('spinbutton', { name: /minutes per day/ })).toHaveValue('30')
  await capture(tab, 'insights-first')
  await button(dialog, 'Enable tracking').hover()
  await capture(tab, 'insights-enable-hover')
  await button(dialog, 'Not now').click()
  expect((await status(tab)).settings.enabled).toBe(false)
  await openInsights(tab)
  const scope = dialog.getByRole('group', { name: 'Sites to measure' })
  await expect(scope.getByRole('radio', { name: 'All supported sites' })).toBeChecked()
  await scope.getByRole('radio', { name: 'Only sites I choose' }).check()
  await dialog.getByLabel('Included domains').fill('facebook.com')
  await dialog.getByLabel(/minutes per day/).fill('43')
  await permission(button(dialog, 'Enable tracking'), false)
  await expect(dialog.getByRole('alert')).toContainText('did not grant')
  await capture(tab, 'insights-denied')
  expect((await status(tab)).settings.enabled).toBe(false)
  await permission(button(dialog, 'Enable tracking'))
  await expect(button(dialog, 'Allow system alerts')).toBeVisible()
  await permission(button(dialog, 'Allow system alerts'), false)
  await expect(button(dialog, 'Allow system alerts')).toBeHidden()
  await expect.poll(async () => (await status(tab)).settings.notifications).toBe(false)
  await expect(dialog.getByText('No measured time yet')).toBeVisible()
  await capture(tab, 'insights-empty')
  expect((await status(tab)).settings).toMatchObject({
    enabled: true,
    mode: 'selected',
    include: ['facebook.com'],
    onPage: true,
    budgets: [{ minutes: 43 }],
  })
  await context.route(site + '/**', (route) => route.fulfill({ contentType: 'text/html', body: team }))
  const page = await open(site + '/reel/42?auth=DO-NOT-STORE')
  await page.waitForTimeout(1550)
  await tab.bringToFront()
  await button(dialog, 'Refresh').click()
  const waste = dialog.locator('.ai-groups button').filter({ hasText: 'Wasted' })
  await expect(waste).toBeEnabled()
  await capture(tab, 'insights-overview')
  await waste.click()
  await dialog.getByRole('button', { name: /facebook.com · Reels/ }).click()
  await dialog.getByLabel('Label this visit').selectOption('neutral')
  await dialog.getByLabel('Why did you visit?').selectOption('break')
  await dialog.getByLabel('Private note').fill('Never export me')
  await button(dialog, 'Save visit').click()
  await expect.poll(async () => (await ledger(tab)).segments[0]?.decision.group).toBe('neutral')
  await button(dialog, 'Overview').click()
  await expect(waste).toContainText('0s')
  await expect(waste).toBeDisabled()
  await button(dialog, 'Settings').click()
  await button(dialog, 'Export & delete').click()
  await button(dialog, 'Preview export').click()
  await expect(dialog.locator('pre')).toContainText('neutral')
  await expect(dialog.locator('pre')).not.toContainText('Never export me')
  await dialog.getByLabel('Format').selectOption('json')
  const [file] = await Promise.all([tab.waitForEvent('download'), button(dialog, 'Download JSON').click()])
  expect(file.suggestedFilename()).toMatch(/\.json$/)
  await dialog.getByLabel('Delete by').selectOption('all')
  await button(dialog, 'Delete…').click()
  await button(dialog, 'Delete permanently').click()
  await expect(dialog.getByText('No rows for this selection.')).toBeVisible()
  await button(dialog, 'Access').click()
  await button(dialog, 'Turn off tracking').click()
  await expect(button(dialog, 'Enable tracking')).toBeVisible()
  await restart(tab, app.url)
  expect((await status(tab)).settings.enabled).toBe(false)
  expect((await ledger(tab)).segments).toEqual([])
})

test('keeps controls accessible at phone width in Vietnamese and dark mode', async ({ app }) => {
  const { tab, open } = app
  const popup = await open('popup.html')
  await popup.getByLabel('Language').selectOption('vi')
  await expect.poll(async () => (await state(tab)).language).toBe('vi')
  await popup.close()
  const reply = await tab.evaluate(() =>
    chrome.runtime.sendMessage({ kind: 'change', action: { type: 'preferences', patch: { theme: 'dark' } } }),
  )
  expect(reply.ok).toBe(true)
  const page = await open('newtab.html#insights')
  await expect(page.getByRole('button', { name: 'Bật đo thời gian' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 860 })
    await capture(page, 'insights-vi-' + width)
    const overflow = await page.locator('dialog').evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }
  await button(page, 'Để sau').click()
  await expect(page.getByRole('dialog')).toBeHidden()
})
