import type { Locator } from '@playwright/test'
import { test, expect, button, capture } from './browser'
import { enable, save } from './insights-support'

async function checkPicker(control: Locator, name: string) {
  const page = control.page()
  const before = await control.inputValue()
  await expect(control).toBeInViewport({ ratio: 1 })
  expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  if (!(await page.evaluate(() => CSS.supports('appearance', 'base-select')))) {
    // The menu itself is outside the Chrome 120 renderer.
    await expect(control).not.toHaveCSS('background-image', 'none')
    await control.focus()
    await control.press('ArrowDown')
    await expect(control).not.toHaveValue(before)
    await control.press('ArrowUp')
    await expect(control).toHaveValue(before)
    return
  }
  await control.click()
  const selected = control.locator('option:checked')
  await expect(selected).toBeInViewport({ ratio: 1 })
  const box = (await selected.boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.x).toBeGreaterThanOrEqual(10)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width - 10)
  await capture(page, name)
  await page.keyboard.press('Escape')
  await expect(control).toBeFocused()
  await expect(control).toHaveValue(before)
  await expect(page.locator('select:open')).toHaveCount(0)
}

test('settings, weather and filter menus keep focus in their own dialog', async ({ app: { tab, open } }) => {
  await tab.setViewportSize({ width: 375, height: 812 })
  await tab.keyboard.press(',')
  const theme = tab.getByRole('combobox', { name: 'Theme' })
  await checkPicker(theme, 'theme-open')
  await theme.selectOption('dark')
  await tab.keyboard.press('Escape')
  await tab.keyboard.press('w')
  await checkPicker(tab.getByRole('combobox', { name: 'Temperature unit' }), 'units-open')
  await tab.keyboard.press('Escape')
  const feeds = await open('newtab.html#feeds')
  const card = feeds.locator('.af-theme select')
  await card.scrollIntoViewIfNeeded()
  await checkPicker(card, 'card-open')
  await feeds.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  await expect(card).toHaveCSS('appearance', 'auto')
  await card.focus()
  await expect(card).toBeFocused()
  await capture(feeds, 'card-contrast')
})

test('a long group name fits a narrow filter and keyboard selection remains local', async ({
  app: { tab },
}) => {
  const { settings } = await enable(tab)
  const name = 'Đọc tài liệu và ghi chép công việc'
  await save(tab, { ...settings, names: { valuable: name, neutral: 'N'.repeat(48) } })
  await tab.setViewportSize({ width: 360, height: 740 })
  await tab.keyboard.press('i')
  const dialog = tab.getByRole('dialog')
  const period = dialog.getByRole('combobox', { name: 'Period', exact: true })
  await checkPicker(period, 'period-open')
  await button(dialog, 'Settings').click()
  await button(dialog, 'Reminders').click()
  const hour = dialog.getByRole('combobox', { name: 'Review time (local)' })
  await hour.scrollIntoViewIfNeeded()
  await checkPicker(hour, 'hours-open')
  await button(dialog, 'Categories').click()
  await expect(dialog.getByRole('textbox', { name, exact: true })).toHaveValue(name)
  const group = dialog.getByRole('combobox', { name: 'Group', exact: true })
  await group.selectOption('valuable')
  await group.scrollIntoViewIfNeeded()
  await checkPicker(group, 'group-open')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('the final date option stays reachable on a short window at large zoom', async ({ app: { tab } }) => {
  await enable(tab)
  // A 728 by 836 content area at 200% browser zoom.
  await tab.setViewportSize({ width: 364, height: 418 })
  await tab.keyboard.press('i')
  const period = tab.getByRole('combobox', { name: 'Period', exact: true })
  await period.selectOption('custom')
  if (await tab.evaluate(() => CSS.supports('appearance', 'base-select'))) {
    await checkPicker(period, 'period-short')
  } else {
    await period.focus()
    await period.press('Home')
    await expect(period).toHaveValue('today')
    await period.press('End')
    await expect(period).toHaveValue('custom')
  }
  await expect(tab.getByLabel('From', { exact: true })).toBeVisible()
})
