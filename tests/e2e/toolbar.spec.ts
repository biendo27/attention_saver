import { chooseVietnamese, test, expect, nativeKeys, button, state, permission, capture } from './browser'

test('the native toolbar popup can change language and grant Facebook access', async ({ app: { tab } }) => {
  await tab.bringToFront()
  const popupState = () =>
    tab.evaluate(() => {
      const view = chrome.extension.getViews({ type: 'popup' })[0]
      if (!view?.document.querySelector('[role=radiogroup]')) return null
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
  await expect.poll(async () => (await popupState())?.tag).toBe('INPUT')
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

test('both languages fit the toolbar and remain keyboard accessible at high contrast', async ({
  app: { open },
}) => {
  const popup = await open('popup.html')
  const group = popup.getByRole('radiogroup')
  const english = group.getByRole('radio', { name: 'English' })
  const vietnamese = group.getByRole('radio', { name: 'Tiếng Việt' })
  await popup.setViewportSize({ width: 312, height: 224 })
  await expect(group).toHaveAccessibleName('Language')
  await expect(english).toBeChecked()
  for (const choice of [english, vietnamese]) {
    await expect(choice).toBeInViewport({ ratio: 1 })
    const hit = (await choice.boundingBox())!
    expect(Math.min(hit.width, hit.height)).toBeGreaterThanOrEqual(44)
  }
  const checkHeader = async () => {
    const brand = (await popup.getByRole('heading').boundingBox())!
    const controls = (await group.boundingBox())!
    expect(controls.y).toBeLessThan(brand.y + brand.height)
    expect(controls.x).toBeGreaterThan(brand.x + brand.width)
  }
  await checkHeader()
  await capture(popup, 'popup-language')
  await english.press('ArrowRight')
  await expect(vietnamese).toBeChecked()
  await expect(vietnamese).toBeFocused()
  await expect(group).toHaveAccessibleName('Ngôn ngữ')
  await checkHeader()
  await vietnamese.press('Escape')
  await expect(vietnamese).toBeChecked()
  await expect(vietnamese).toBeFocused()
  await english.click()
  await expect(english).toBeChecked()
  await popup.emulateMedia({ forcedColors: 'active' })
  await popup.setViewportSize({ width: 156, height: 230 })
  await english.press('ArrowDown')
  await expect(vietnamese).toBeChecked()
  await expect(vietnamese).toBeFocused()
  await expect(group.getByText('Tiếng Việt')).toHaveCSS('text-decoration-line', 'underline')
  expect(
    await popup.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0)
  await capture(popup, 'popup-high-contrast')
  await button(popup, 'Chọn trang cần lọc').click()
  const last = popup.getByRole('switch').last()
  await last.focus()
  await expect(last).toBeInViewport({ ratio: 1 })
  await last.press('Escape')
  await expect(button(popup, 'Chọn trang cần lọc')).toBeFocused()
  await vietnamese.press('ArrowUp')
  await expect(english).toBeChecked()
  await expect(english).toBeFocused()
})

test('all site controls fit together in Vietnamese without nested scrolling', async ({ app: { open } }) => {
  const page = await open('popup.html')
  await page.setViewportSize({ width: 312, height: 600 })
  await chooseVietnamese(page)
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

test('a late language reply cannot replace a newer choice and failed changes remain retryable', async ({
  app: { open, tab },
}) => {
  const popup = await open('popup.html')
  const english = popup.getByRole('radio', { name: 'English' })
  const vietnamese = popup.getByRole('radio', { name: 'Tiếng Việt' })
  await expect(english).toBeChecked()
  await popup.evaluate(() => {
    const send = chrome.runtime.sendMessage.bind(chrome.runtime)
    let attempts = 0
    Object.defineProperty(chrome.runtime, 'sendMessage', {
      value: async (message: { action?: { type: string } }) => {
        if (message.action?.type !== 'language') return send(message)
        const number = ++attempts
        if (number === 3) return { ok: false, error: 'Unavailable' }
        const reply = await send(message)
        if (number === 1) {
          document.body.dataset.held = 'true'
          await new Promise<void>((release) => {
            window.addEventListener('deliver', () => release(), { once: true })
          })
        }
        return reply
      },
    })
  })
  await vietnamese.click()
  await expect(popup.locator('body')).toHaveAttribute('data-held', 'true')
  await expect(vietnamese).toBeChecked()
  // Use physical coordinates. Locator clicks can silently wait for a
  // pending save, hiding the lost second click this test guards against.
  const box = (await english.boundingBox())!
  await popup.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect.poll(async () => (await state(tab)).language).toBe('en')
  await popup.evaluate(() => window.dispatchEvent(new Event('deliver')))
  await expect(english).toBeChecked()
  await expect(english).toBeFocused()
  await expect(popup.locator('html')).toHaveAttribute('lang', 'en')
  await english.press('ArrowRight')
  await expect(popup.getByRole('alert')).toHaveText('Couldn’t save. Try again.')
  await expect(english).toBeChecked()
  await expect(vietnamese).toBeFocused()
  await vietnamese.press('Space')
  await expect(popup.getByRole('alert')).toHaveCount(0)
  await expect.poll(async () => (await state(tab)).language).toBe('vi')
  await popup.reload()
  await expect(popup.getByRole('radiogroup')).toHaveAccessibleName('Ngôn ngữ')
  await expect(vietnamese).toBeChecked()
})
