import { openSettings, test, expect, permission, state, button } from './browser'
import { sites } from '../../src/feeds/catalog'
import { originsFor } from '../../src/core/protocol'
import { fixtures } from '../feeds/fixtures'

test('12 optional grants register only the chosen sites, each of 46 regions hides and restores independently', async ({
  app,
}) => {
  test.setTimeout(115_000)
  const { tab, context } = app
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  let count = 0
  let markup = ''
  await context.route(/^https?:/, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><title>Regional filters</title><body>' + markup + '</body></html>',
    }),
  )
  const target = await context.newPage()
  for (const [i, site] of sites.entries()) {
    const control = tab.getByRole('switch', { name: site.name, exact: true })
    await permission(control)
    await expect(control).toBeChecked()
    const scripts = await tab.evaluate(() => chrome.scripting.getRegisteredContentScripts())
    expect(scripts).toHaveLength(i + 1)
    const script = scripts.find((script) => script.id === 'attention-' + site.id)!
    expect(script.runAt).toBe('document_start')
    expect(script.matches?.sort()).toEqual(originsFor(site).sort())
    await target.bringToFront()
    for (const region of site.regions) {
      const [path, html] = fixtures[site.id][region.id]
      markup = html
      const toggle = (on: boolean) =>
        tab.evaluate(
          async ({ siteId, regions }) => {
            const result = await chrome.runtime.sendMessage({
              kind: 'change',
              action: { type: 'site', siteId, patch: { regions } },
            })
            if (!result.ok) throw Error('Cannot change filters')
          },
          {
            siteId: site.id,
            regions: Object.fromEntries(site.regions.map((s) => [s.id, s.id === region.id && on])),
          },
        )
      await toggle(true)
      await target.goto('https://' + site.hosts[0] + path)
      const visibility = () =>
        target.evaluate(() =>
          ['hit', 'keep'].map((id) => getComputedStyle(document.getElementById(id)!).display !== 'none'),
        )
      await expect.poll(visibility, { message: site.name + ' / ' + region.id }).toEqual([false, true])
      await toggle(false)
      await expect
        .poll(visibility, { message: 'Restore ' + site.name + ' / ' + region.id })
        .toEqual([true, true])
      count++
    }
  }
  expect(count).toBe(46)
  const permissions = await tab.evaluate(() => chrome.permissions.getAll())
  expect(permissions.origins?.sort()).toEqual(sites.flatMap(originsFor).sort())
  await tab.bringToFront()
  for (const site of sites) {
    const control = tab.getByRole('switch', { name: site.name, exact: true })
    await control.click()
    await expect(control).not.toBeChecked()
  }
  await expect.poll(() => tab.evaluate(() => chrome.scripting.getRegisteredContentScripts())).toEqual([])
  await expect.poll(() => tab.evaluate(async () => (await chrome.permissions.getAll()).origins)).toEqual([])
  expect(Object.values((await state(tab)).sites).some((site) => site.enabled)).toBe(false)
})

// The desktop guide puts Home and several expandable menus in one section.
// Check real link visibility, since a hidden ancestor leaves the link's own display unchanged.
test('YouTube keeps Subscriptions and Explore independent in a shared guide', async ({ app }) => {
  const { tab, context, open } = app
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  const youtube = tab.getByRole('switch', { name: 'YouTube', exact: true })
  await permission(youtube)
  await expect(youtube).toBeChecked()
  const subscriptions = tab.getByRole('checkbox', { name: 'Subscriptions menu' })
  const explore = tab.getByRole('checkbox', { name: 'Explore menu' })
  await expect(subscriptions).not.toBeChecked()
  await expect(explore).toBeChecked()
  const entry = (url: string, label: string) =>
    `<ytd-guide-entry-renderer><a href="${url}">${label}</a></ytd-guide-entry-renderer>`
  const group = (header: string, items: string) =>
    `<ytd-guide-collapsible-section-entry-renderer>
      <div id="header">${header}</div>
      <div id="section-items-wrapper"><div id="section-items">${items}</div></div>
    </ytd-guide-collapsible-section-entry-renderer>`
  const guide = `<ytd-guide-section-renderer><div id="items">
    ${entry('/', 'Home')}
    <ytd-guide-entry-renderer><a title="Shorts">Shorts</a></ytd-guide-entry-renderer>
    ${group(entry('/feed/you', 'You'), entry('/feed/history', 'History'))}
    ${group(entry('/feed/subscriptions', 'Subscriptions'), entry('/@channel', 'Channel'))}
    ${group('Explore', entry('/gaming', 'Gaming') + entry('/playables', 'Playables'))}
  </div></ytd-guide-section-renderer>
  <ytd-mini-guide-entry-renderer><a href="/feed/subscriptions">Mini</a></ytd-mini-guide-entry-renderer>`
  await context.route('https://www.youtube.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html>' + guide + '<ytd-browse>Feed</ytd-browse>',
    }),
  )
  const page = await open('https://www.youtube.com/')
  const checkMenu = async (hideSubs: boolean, hideExplore: boolean, hideShorts = true) => {
    const visible = ['Home', ...(!hideShorts ? ['Shorts'] : []), 'You', 'History']
    if (!hideSubs) visible.push('Subscriptions', 'Channel')
    if (!hideExplore) visible.push('Gaming', 'Playables')
    if (!hideSubs) visible.push('Mini')
    await expect(page.locator('a:visible')).toHaveText(visible)
  }
  await expect(page.locator('attention-feed')).toBeVisible()
  await checkMenu(false, true)
  await subscriptions.click()
  await expect(subscriptions).toBeChecked()
  await checkMenu(true, true)
  await explore.click()
  await expect(explore).not.toBeChecked()
  await checkMenu(true, false)
  await subscriptions.click()
  await expect(subscriptions).not.toBeChecked()
  await checkMenu(false, false)
  await explore.click()
  await expect(explore).toBeChecked()
  await page.evaluate(() => history.pushState(null, '', '/feed/subscriptions'))
  await expect(page.locator('attention-feed')).toHaveCount(0)
  await checkMenu(false, true)
  await tab.bringToFront()
  await youtube.click()
  await checkMenu(false, false, false)
})
