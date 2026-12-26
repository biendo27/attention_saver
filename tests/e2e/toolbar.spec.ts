import { test, expect, nativeKeys, button, state, permission, capture } from './browser'

test('the native toolbar popup can change language and grant Facebook access', async ({ app: { tab } }) => {
  await tab.bringToFront()
  const popupState = () =>
    tab.evaluate(() => {
      const view = chrome.extension.getViews({ type: 'popup' })[0]
      if (!view?.document.querySelector('select')) return null
      const active = view.document.activeElement
      return {
        tag: active?.tagName,
        text: active?.textContent,
        role: active?.getAttribute('role'),
        label: active?.getAttribute('aria-label'),
      }
    })
  await tab.evaluate(() => chrome.action.openPopup())
  await expect.poll(popupState).not.toBeNull()
  nativeKeys('Tab')
  await expect.poll(async () => (await popupState())?.tag).toBe('SELECT')
  nativeKeys('Down')
  await expect(tab.getByRole('textbox', { name: 'Hôm nay, điều gì quan trọng nhất?' })).toBeVisible()
  nativeKeys('Tab')
  await expect.poll(async () => (await popupState())?.text).toContain('Chọn trang cần lọc')
  nativeKeys('Return', 'Tab')
  await expect.poll(popupState).toMatchObject({ tag: 'A', text: 'Chính sách quyền riêng tư' })
  nativeKeys('Tab')
  await expect.poll(popupState).toMatchObject({ role: 'switch', label: 'Facebook' })
  nativeKeys('space')
  await tab.waitForTimeout(750)
  nativeKeys('Tab', 'Return')
  await tab.waitForTimeout(500)
  await expect.poll(async () => (await state(tab)).sites.facebook.enabled).toBe(true)
})

test('popup tracks independent site grants and opens both dashboard editors', async ({
  app: { open, tab, context, url },
}) => {
  const popup = await open('popup.html')
  await popup.setViewportSize({ width: 312, height: 560 })
  const summary = popup.getByRole('button', { name: 'Choose sites to filter' })
  await expect(summary).toHaveAttribute('aria-expanded', 'false')
  await expect(popup.getByRole('switch')).toHaveCount(0)
  await summary.click()
  await expect(summary).toHaveAttribute('aria-expanded', 'true')
  await expect(popup.getByRole('switch')).toHaveCount(12)
  const facebook = popup.getByRole('switch', { name: 'Facebook', exact: true })
  const youtube = popup.getByRole('switch', { name: 'YouTube', exact: true })
  await expect(popup.getByRole('link', { name: 'Privacy policy' })).toBeInViewport()
  await expect(youtube).toHaveAccessibleDescription(/on your device.*goal, quotes.*video activity/)
  await expect(facebook).toBeInViewport()
  await permission(youtube)
  await expect(youtube).toBeChecked()
  await expect(facebook).not.toBeChecked()
  const status = popup.getByRole('status')
  await expect(status).toContainText('Filtering 1 site')
  await permission(facebook)
  await expect(facebook).toBeChecked()
  await expect(status).toContainText('Filtering 2 sites')
  await expect(popup.getByRole('switch').last()).toBeInViewport({ ratio: 1 })
  expect(await popup.locator('#site-list').evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0)
  await capture(popup, 'popup-multiple-sites')
  const pause = async (snoozedUntil: number) => {
    await tab.evaluate(
      (until) =>
        chrome.runtime.sendMessage({
          kind: 'change',
          action: { type: 'site', siteId: 'facebook', patch: { snoozedUntil: until } },
        }),
      snoozedUntil,
    )
  }
  await pause(Date.now() + 300000)
  await expect(popup.getByRole('button', { name: 'Filtering 1 site 1 site paused' })).toBeVisible()
  await expect(facebook).toHaveAccessibleDescription(/Videos still locked/)
  await capture(popup, 'popup-paused')
  await pause(0)
  await expect(status).toHaveText('Filtering 2 sites')
  await popup.reload()
  await popup.getByRole('button', { name: 'Filtering 2 sites' }).click()
  await expect(youtube).toBeChecked()
  await expect(facebook).toBeChecked()
  await facebook.click()
  await expect(status).toContainText('Filtering 1 site')
  await expect(facebook).not.toBeChecked()
  await expect(youtube).toBeChecked()
  expect((await state(tab)).sites.youtube.enabled).toBe(true)
  await popup.getByRole('button', { name: 'Filtering 1 site' }).click()
  await expect(popup.getByRole('switch')).toHaveCount(0)
  for (const [name, panel] of [
    ['Customize feed sections', 'feeds'],
    ['Quotes', 'quotes'],
  ]) {
    await popup.bringToFront()
    const opened = context.waitForEvent('page')
    await button(popup, name).click()
    const page = await opened
    await expect(page).toHaveURL(url + 'newtab.html#' + panel)
    await expect(page.getByRole('dialog')).toHaveAttribute('data-panel', panel)
    await page.close()
  }
})

test('dashboard discloses filtering before a site grant and supports refusal and revocation', async ({
  app: { open },
}) => {
  const page = await open('newtab.html#feeds')
  const facebook = page.getByRole('switch', { name: 'Facebook', exact: true })
  const policy = page.getByRole('dialog').getByRole('link', { name: 'Privacy policy' })
  await expect(policy).toBeInViewport()
  await expect(policy).toHaveAttribute('href', 'https://biendo27.github.io/attention_saver/')
  await expect(facebook).toHaveAccessibleDescription(/feed visits.*goal, quotes.*3-minute wait/)
  await expect(facebook).not.toBeChecked()
  await permission(facebook, false)
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Check site access')
  await expect(facebook).not.toBeChecked()
  await permission(facebook)
  await expect(facebook).toBeChecked()
  await facebook.click()
  await expect(facebook).not.toBeChecked()
  await expect.poll(async () => (await state(page)).sites.facebook.enabled).toBe(false)
})

test('language picker fits the popup and dismisses without changing the current choice', async ({
  app: { open },
}) => {
  const popup = await open('popup.html')
  await popup.setViewportSize({ width: 312, height: 224 })
  const picker = popup.getByRole('combobox')
  const english = popup.getByRole('option', { name: 'English' })
  const vietnamese = popup.getByRole('option', { name: 'Tiếng Việt' })
  await picker.click()
  await expect(english).toBeInViewport({ ratio: 1 })
  await expect(vietnamese).toBeInViewport({ ratio: 1 })
  await capture(popup, 'popup-language')
  await popup.keyboard.press('Escape')
  await expect(popup.locator('select:open')).toHaveCount(0)
  await expect(picker).toHaveValue('en')
  await picker.click()
  await vietnamese.click()
  await expect(picker).toHaveAccessibleName('Ngôn ngữ')
  await expect(picker).toHaveValue('vi')
  await picker.click()
  await popup.getByRole('heading').click()
  await expect(popup.locator('select:open')).toHaveCount(0)
  await expect(picker).toHaveValue('vi')
  await picker.click()
  await english.click()
  await expect(picker).toHaveAccessibleName('Language')
})

test('all site controls fit together in Vietnamese without nested scrolling', async ({ app: { open } }) => {
  const page = await open('popup.html')
  await page.setViewportSize({ width: 312, height: 600 })
  await page.getByRole('combobox').selectOption('vi')
  await button(page, 'Chọn trang cần lọc').click()
  const controls = page.getByRole('switch')
  await expect(controls).toHaveCount(12)
  await expect(controls.last()).toBeInViewport({ ratio: 1 })
  expect(await page.locator('body').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  await capture(page, 'popup-sites-vi')
  await page.setViewportSize({ width: 312, height: 300 })
  const summary = button(page, 'Chọn trang cần lọc')
  await summary.focus()
  await page.keyboard.press('Tab')
  const link = page.getByRole('link')
  const verifyFocus = async (item: typeof link) => {
    await expect(item).toBeFocused()
    await expect(item).toBeInViewport({ ratio: 1 })
    const boundary = (await summary.boundingBox())!
    expect((await item.boundingBox())!.y).toBeGreaterThanOrEqual(boundary.y + boundary.height)
  }
  await verifyFocus(link)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    await verifyFocus(controls.nth(i))
  }
  await expect(controls.last()).toBeInViewport({ ratio: 1 })
  await expect(button(page, 'Chọn trang cần lọc')).toBeInViewport({ ratio: 1 })
  for (let i = 10; i >= 0; i--) {
    await page.keyboard.press('Shift+Tab')
    await verifyFocus(controls.nth(i))
  }
  await page.keyboard.press('Shift+Tab')
  await verifyFocus(link)
  await link.press('Escape')
  await expect(button(page, 'Chọn trang cần lọc')).toBeFocused()
  await expect(button(page, 'Thống kê')).toBeVisible()
})
