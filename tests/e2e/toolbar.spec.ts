import { test, expect, nativeKeys, button, state } from './browser'

test('the native toolbar popup can change language and grant Facebook access', async ({ app: { tab } }) => {
  await tab.bringToFront()
  const popupState = () =>
    tab.evaluate(() => {
      const view = chrome.extension.getViews({ type: 'popup' })[0]
      return view
        ? [
            view.document.documentElement.lang,
            view.document.activeElement?.tagName,
            view.document.activeElement?.textContent?.slice(0, 40),
          ]
        : null
    })
  await tab.evaluate(() => chrome.action.openPopup())
  await expect.poll(popupState).not.toBeNull()
  nativeKeys('Tab')
  expect((await popupState())?.[1]).toBe('INPUT')
  nativeKeys('Right')
  await expect(tab.getByRole('textbox', { name: 'Hôm nay, điều gì quan trọng nhất?' })).toBeVisible()
  nativeKeys('Tab')
  expect((await popupState())?.[2]).toBe('Bật bảo vệ Facebook')
  nativeKeys('Return')
  await tab.waitForTimeout(750)
  nativeKeys('Tab', 'Return')
  await tab.waitForTimeout(500)
  await expect.poll(async () => (await state(tab)).sites.facebook.enabled).toBe(true)
})
