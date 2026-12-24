import { button, expect, openSettings, permission, protect, state, test } from './browser'
import { facebook, facebookPages, expectLocked } from './facebook'

test('Settings and popup follow system changes and remember a manual theme', async ({
  app: { tab, open },
}) => {
  const popup = await open('popup.html')
  const pages = [tab, popup]
  const system = (colorScheme: 'light' | 'dark') =>
    Promise.all(pages.map((page) => page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })))
  const resolved = async (theme: 'light' | 'dark') => {
    for (const page of pages) await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  }
  const backgrounds = () =>
    Promise.all(
      [tab.getByRole('dialog'), popup.locator('html')].map((surface) =>
        surface.evaluate((el) => getComputedStyle(el).backgroundColor),
      ),
    )

  await system('light')
  await tab.bringToFront()
  await openSettings(tab)
  const select = tab.getByRole('combobox', { name: 'Theme' })
  await expect(select).toHaveValue('system')
  await expect(select.locator('option[value="sun"]')).toHaveCount(1)
  await resolved('light')
  const light = await backgrounds()
  await system('dark')
  await resolved('dark')
  await expect.poll(async () => (await backgrounds()).every((value, i) => value !== light[i])).toBe(true)
  const dark = await backgrounds()

  await select.selectOption('light')
  await resolved('light')
  await expect.poll(backgrounds).toEqual(light)
  await Promise.all(pages.map((page) => page.reload()))
  await openSettings(tab)
  await expect(select).toHaveValue('light')
  await resolved('light')

  await system('light')
  await select.selectOption('dark')
  await resolved('dark')
  await expect.poll(backgrounds).toEqual(dark)
  await select.selectOption('system')
  await resolved('light')
  await expect.poll(backgrounds).toEqual(light)
})

test('solar mode switches on an open tab and needs no weather forecast or GPS', async ({
  app: { tab, context },
}) => {
  const forecasts: string[] = []
  await context.route('https://api.open-meteo.com/**', (route) => {
    forecasts.push(route.request().url())
    return route.abort()
  })
  await context.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        results: [{ name: 'Hà Nội', country: 'Việt Nam', latitude: 21.0278, longitude: 105.8342 }],
      },
    }),
  )
  // Hanoi sunset at 11:07 UTC, then sunrise at 23:00 UTC.
  await tab.clock.install({ time: new Date('2026-03-20T11:06:00Z') })
  await tab.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await openSettings(tab)
  const select = tab.getByRole('combobox', { name: 'Theme' })
  await select.selectOption('sun')
  const root = tab.locator('html')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  const search = tab.getByRole('textbox', { name: 'Choose city' })
  await search.fill('Hanoi')
  expect(await tab.evaluate(async () => (await chrome.permissions.getAll()).origins)).toEqual([])
  await permission(button(tab, 'Find'))
  await button(tab, 'Hà Nội, Việt Nam').click()
  expect((await tab.evaluate(() => chrome.permissions.getAll())).origins).toEqual([
    'https://geocoding-api.open-meteo.com/*',
  ])
  await expect(root).toHaveAttribute('data-theme', 'light')
  await expect(tab.getByText(/Dark at sunset/)).toBeVisible()
  expect((await state(tab)).prefs.showWeather).toBe(false)
  await tab.clock.fastForward(2 * 60_000)
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await tab.clock.fastForward(12 * 60 * 60_000)
  await expect(root).toHaveAttribute('data-theme', 'light')
  await tab.reload()
  await openSettings(tab)
  await expect(select).toHaveValue('sun')
  await expect(root).toHaveAttribute('data-theme', 'light')
  const city = tab.getByRole('button', { name: /Hà Nội/ })
  await city.click()
  await button(tab, 'Delete').click()
  await expect(search).toBeVisible()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  expect((await state(tab)).prefs.city).toBe(null)
  expect(forecasts).toEqual([])
})

test('a saved city survives forecast refusal and independent permission changes', async ({
  app: { tab, context },
}) => {
  const requests: string[] = []
  let offline = false
  await context.route('https://geocoding-api.open-meteo.com/**', (route) => {
    requests.push('lookup')
    return route.fulfill({ json: { results: [{ name: 'Hanoi', latitude: 21, longitude: 105 }] } })
  })
  await context.route('https://api.open-meteo.com/**', (route) => {
    requests.push('forecast')
    if (offline) return route.abort('internetdisconnected')
    return route.fulfill({ json: { current: { temperature_2m: 20, weather_code: 2, is_day: 1 } } })
  })
  await openSettings(tab)
  const weather = tab.getByRole('checkbox', { name: 'Weather' })
  await expect(weather).toHaveAccessibleDescription(/coordinates.*Open-Meteo.*30 minutes/)
  await weather.click()
  const search = tab.getByRole('textbox', { name: 'Choose city' })
  await expect(search).toHaveAccessibleDescription(/search text to Open-Meteo/)
  await search.fill('Hanoi')
  await permission(button(tab, 'Find'), false)
  await expect(tab.getByRole('alert')).toBeVisible()
  expect(requests).toEqual([])
  await permission(button(tab, 'Find'))
  const choice = button(tab, 'Hanoi')
  await expect(choice).toHaveAccessibleDescription(/coordinates.*Open-Meteo/)
  await permission(choice, false)
  await expect(weather).not.toBeChecked()
  expect((await state(tab)).prefs.city?.name).toBe('Hanoi')
  expect(requests).toEqual(['lookup'])
  await tab.evaluate(() => chrome.permissions.remove({ origins: ['https://geocoding-api.open-meteo.com/*'] }))
  await permission(weather, false)
  await expect(tab.getByRole('alert')).toContainText('Weather is off')
  expect(requests).toEqual(['lookup'])
  await permission(weather)
  const temperature = tab.locator('.ad-weather strong')
  await expect(temperature).toHaveText('20°')
  expect(requests).toEqual(['lookup', 'forecast'])
  await tab.evaluate(() => chrome.permissions.remove({ origins: ['https://api.open-meteo.com/*'] }))
  await expect(weather).not.toBeChecked()
  await expect(temperature).toHaveCount(0)
  await permission(weather)
  await expect(temperature).toHaveText('20°')
  expect(requests).toEqual(['lookup', 'forecast'])

  offline = true
  await tab.evaluate(async () => {
    const key = 'weather:21,105'
    const cached = await chrome.storage.session.get(key)
    await chrome.storage.session.set({ [key]: { ...(cached[key] as object), time: Date.now() - 3600000 } })
    window.dispatchEvent(new Event('online'))
  })
  const attribution = tab.locator('.ad-weather small')
  await expect(attribution).toContainText('Last updated')
  await expect(temperature).toHaveText('20°')
  offline = false
  await tab.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(attribution).not.toContainText('Last updated')
  await expect(temperature).toHaveText('20°')
  expect(requests).toEqual(['lookup', 'forecast', 'forecast', 'forecast'])
})

test('the video cover follows Attention, live OS changes and a site override', async ({ app }) => {
  await facebookPages(app.context)
  await protect(app)
  const page = await app.open(facebook + '/groups/reading')
  await expectLocked(page)
  const cover = page.locator('attention-video-gate').first()
  const dark = 'data-attention-dark'
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(cover).toHaveAttribute(dark)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(cover).not.toHaveAttribute(dark)
  await openSettings(app.tab)
  await app.tab.getByRole('combobox', { name: 'Theme' }).selectOption('dark')
  await expect(cover).toHaveAttribute(dark)
  await app.tab.evaluate(() =>
    chrome.runtime.sendMessage({
      kind: 'change',
      action: { type: 'site', siteId: 'facebook', patch: { theme: 'light' } },
    }),
  )
  await expect(cover).not.toHaveAttribute(dark)
  await expectLocked(page)
})
