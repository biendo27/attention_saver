import { button, openSettings, capture, expect, setGoal, state, test } from './browser'

test('the clock reveals only its own format toggle and the greeting edits in place', async ({
  app: { tab, open },
}) => {
  await setGoal(tab, 'Write the first page')
  const time = tab.locator('time')
  const menu = button(tab, 'Clock options')
  await tab.mouse.move(8, 120)
  await expect(menu).toHaveCSS('opacity', '0')
  const initial = (await state(tab)).prefs.clock24
  await time.hover()
  await expect(menu).toHaveCSS('opacity', '1')
  await menu.click()
  const setting = tab.getByRole('switch', { name: '24-hour time' })
  await expect(setting).toBeFocused()
  await capture(tab, 'clock-menu')
  await setting.press('Space')
  await expect.poll(async () => (await state(tab)).prefs.clock24).toBe(!initial)
  await tab.keyboard.press('Escape')
  await expect(menu).toBeFocused()
  await expect(setting).toHaveCount(0)
  const greeting = tab.locator('.ad-greeting')
  await greeting.dblclick()
  const name = tab.getByRole('textbox', { name: 'Your name' })
  await name.fill('Minh')
  await name.press('Enter')
  await expect(greeting).toContainText(', Minh.')
  await greeting.dblclick()
  await name.fill('Discard this')
  await name.press('Escape')
  await expect(greeting).toContainText(', Minh.')
  await tab.reload()
  await expect(greeting).toContainText(', Minh.')
  expect((await state(tab)).goal?.text).toBe('Write the first page')
  const popup = await open('popup.html')
  await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
  await popup.close()
  await tab.bringToFront()
  await tab.setViewportSize({ width: 375, height: 812 })
  await time.hover()
  await button(tab, 'Tuỳ chọn đồng hồ').click()
  const toggle = tab.getByRole('switch', { name: 'Định dạng 24 giờ' })
  await expect(toggle).toBeInViewport({ ratio: 1 })
  await toggle.click()
  await expect.poll(async () => (await state(tab)).prefs.clock24).toBe(initial)
  await tab.keyboard.press('Escape')
  expect((await greeting.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await greeting.focus()
  await greeting.press('Enter')
  await expect(tab.getByRole('textbox', { name: 'Tên của bạn' })).toBeFocused()
  await tab.keyboard.press('Escape')
  expect((await state(tab)).prefs.name).toBe('Minh')
})

test('the goal menu starts the same session and the clock menu closes without shifting the priority', async ({
  app: { tab },
}) => {
  await setGoal(tab, 'Put first things first')
  const heading = tab.getByRole('heading', { name: 'Put first things first' })
  const original = await heading.boundingBox()
  await tab.locator('time').hover()
  await button(tab, 'Clock options').click()
  await tab.mouse.click(20, 210)
  expect(await heading.boundingBox()).toEqual(original)
  await button(tab, 'Goal options').click()
  await tab.getByRole('menuitem', { name: 'Start focus session' }).click()
  await expect(tab.getByRole('timer')).toBeVisible()
  await expect(heading).toBeVisible()
  const id = (await state(tab)).timer!.id
  await button(tab, 'Back to new tab').click()
  await button(tab, 'Goal options').click()
  await tab.getByRole('menuitem', { name: 'Return to work' }).click()
  await expect(tab.getByRole('timer')).toBeVisible()
  expect((await state(tab)).timer?.id).toBe(id)
})

test('Settings shows the local photo credit on desktop and narrow screens', async ({ app: { tab } }) => {
  const quote = tab.locator('.ad-quote')
  const original = await quote.boundingBox()
  await openSettings(tab)
  const credit = tab.getByRole('dialog').locator('a.ad-attribution')
  await expect(credit).toHaveAttribute('href', /^https:\/\/unsplash\.com\/photos\/[a-zA-Z0-9_-]{11}$/)
  await expect(credit).toHaveAttribute('rel', /noreferrer/)
  expect(await quote.boundingBox()).toEqual(original)
  for (const width of [1440, 375]) {
    await tab.setViewportSize({ width, height: 812 })
    await credit.scrollIntoViewIfNeeded()
    await credit.focus()
    await expect(credit).toBeFocused()
    for (const part of ['span', 'small']) {
      const text = credit.locator(part)
      await expect(text).toHaveText(/\S/)
      await expect(text).toHaveCSS('opacity', '1')
      await expect(text).toBeInViewport({ ratio: 1 })
    }
  }
  await tab.getByLabel('Background photo').click()
  await expect(credit).toHaveCount(0)
  expect(
    await tab.evaluate(() =>
      performance.getEntriesByType('resource').some((entry) => {
        const host = new URL(entry.name, location.href).hostname
        return host === 'unsplash.com' || host.endsWith('.unsplash.com')
      }),
    ),
  ).toBe(false)
})
