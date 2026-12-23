import { resolve } from 'node:path'
import { test, expect, openSettings, bundle, setGoal, state } from './browser'
import { photoRoot, photoCache } from '../../src/browser/photo-cache'
import { periods } from '../../src/core/photo-period'

test('period photos opt in, fill a week, work offline and clear when disabled', async ({
  app: { context, tab, open },
}) => {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  const requests: string[] = []
  const rows = Object.fromEntries(
    periods.map((period, i) => [
      period,
      Array.from({ length: 31 }, (_, j) => ({
        id: i * 31 + j + 1,
        credit: 'Photo credit',
        caption: { en: period, vi: period },
      })),
    ]),
  )
  await context.route(photoRoot + '**', async (route) => {
    const url = route.request().url()
    requests.push(url)
    const headers = { 'Access-Control-Allow-Origin': '*' }
    if (url === photoRoot + 'index.json') return route.fulfill({ json: rows, headers })
    await pending
    return route.fulfill({ path: resolve(bundle, 'photos/lake.webp'), headers, contentType: 'image/webp' })
  })
  const size = () =>
    tab.evaluate(
      async (name) => ((await caches.has(name)) ? (await (await caches.open(name)).keys()).length : 0),
      photoCache,
    )
  await setGoal(tab, 'Read a chapter')
  await openSettings(tab)
  const toggle = tab.getByLabel('Change photos by time of day')
  await expect(toggle).not.toBeChecked()
  expect(requests).toHaveLength(0)
  await toggle.click()
  await expect(toggle).toBeChecked()
  const credit = tab.locator('a.ad-attribution')
  const fallback = await credit.getAttribute('href')
  const goalId = (await state(tab)).goal!.id
  await tab.evaluate(
    (goalId) =>
      chrome.runtime.sendMessage({ kind: 'change', action: { type: 'start', goalId, requestId: 'reading' } }),
    goalId,
  )
  await expect(tab.locator('.ad-phase')).toBeAttached()
  release()
  await expect.poll(size, { timeout: 24000 }).toBe(28)
  await expect(credit).toHaveAttribute('href', fallback!)
  const timerId = (await state(tab)).timer!.id
  await tab.evaluate(
    (timerId) => chrome.runtime.sendMessage({ kind: 'change', action: { type: 'stop', timerId } }),
    timerId,
  )
  await expect(credit).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/\?curid=\d+$/, {
    timeout: 12000,
  })
  const url = await credit.getAttribute('href')
  expect(new Set(requests).size).toBe(29)
  await context.setOffline(true)
  const second = await open('newtab.html#settings')
  await expect(second.locator('a.ad-attribution')).toHaveAttribute('href', url!)
  await expect
    .poll(() =>
      second.locator('.ad-attribution img').evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0)
  await second.close()
  await tab.bringToFront()
  await toggle.click()
  await expect(toggle).not.toBeChecked()
  await expect.poll(size).toBe(0)
  await expect(credit).toHaveAttribute('href', /^https:\/\/unsplash\.com\//)
  expect(requests).toHaveLength(29)
})
