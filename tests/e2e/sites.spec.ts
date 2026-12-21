import { test, expect, permission, state, button } from './browser'
import { sites } from '../../src/feeds/catalog'
import { originsFor } from '../../src/core/protocol'
import { fixtures } from '../feeds/fixtures'

test('12 optional grants register only the chosen sites, each of 44 regions hides and restores independently', async ({
  app,
}) => {
  test.setTimeout(115_000)
  const { tab, context } = app
  await button(tab, 'Settings').click()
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
  expect(count).toBe(44)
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
