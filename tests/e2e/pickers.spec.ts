import type { Locator } from '@playwright/test'
import { chooseVietnamese, test, expect, button, capture } from './browser'
import { enable, ledger, save, status } from './insights-support'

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

test('reminders preview the selected tone and daily budget without saving or sending an alert', async ({
  app,
}) => {
  const { tab, open } = app
  const { settings } = await enable(tab)
  const configured = await save(tab, {
    ...settings,
    warning: 75,
    budgets: [{ ...settings.budgets[0], minutes: 20 }],
  })
  await tab.keyboard.press('i')
  const dialog = tab.getByRole('dialog')
  await button(dialog, 'Settings').click()
  await button(dialog, 'Reminders').click()
  const preview = dialog.getByRole('region', { name: 'Reminder preview' })
  const sample = preview.getByRole('status')
  await expect(sample).toContainText('15 minutes')
  await expect(sample).toContainText('5 minutes')
  await expect(sample).toContainText('15m / 20m')
  const contrast = await sample.evaluate((el) => {
    function luminance(rgb: string) {
      const [r, g, b] = rgb.match(/\d+/g)!.map((n) => {
        const f = Number(n) / 255
        return f <= 0.04045 ? f / 12.92 : ((f + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const base = luminance(getComputedStyle(el).backgroundColor)
    return Array.from(el.children, (child) => {
      const foreground = luminance(getComputedStyle(child).color)
      return (Math.max(base, foreground) + 0.05) / (Math.min(base, foreground) + 0.05)
    })
  })
  expect(Math.min(...contrast)).toBeGreaterThanOrEqual(4.5)
  await capture(tab, 'preview-tone')
  await button(preview, '100%').click()
  await expect(sample).toContainText('20m / 20m')
  await button(preview, 'System').click()
  await expect(sample).toContainText('Limit hit.')
  await expect(sample).not.toContainText(/Click to|Tap to/i)
  await expect(sample).not.toContainText(/\d|facebook|youtube/i)
  await button(preview, '75%').click()
  await expect(sample).toContainText('fucking loser')
  await expect(sample).not.toContainText(/Click to|Tap to/i)
  await capture(tab, 'system-warning')
  await button(preview, 'On page').click()
  const profanity = dialog.getByLabel('Allow profanity at maximum intensity')
  await profanity.uncheck()
  await expect(sample).not.toContainText(/fuck|shit|loser/i)
  const select = dialog.getByLabel('Alert and review intensity')
  await select.selectOption('0')
  await expect(profanity).toBeDisabled()
  await expect(sample.locator('strong,p')).toHaveCount(0)
  await expect(sample).toContainText('15m / 20m')
  expect((await status(tab)).settings).toEqual(configured.settings)
  expect((await ledger(tab)).deliveries).toHaveLength(0)
  await button(dialog, 'Save reminders').click()
  await expect.poll(async () => (await status(tab)).settings.intensity).toBe(0)
  const popup = await open('popup.html')
  await chooseVietnamese(popup)
  await expect(popup.locator('html')).toHaveAttribute('lang', 'vi')
  await popup.close()
  await tab.setViewportSize({ width: 360, height: 740 })
  const vi = dialog.getByRole('region', { name: 'Xem trước lời nhắc' })
  await expect(vi).toContainText('15 phút / 20 phút')
  await dialog.getByLabel('Độ gắt khi nhắc và nhìn lại').selectOption('5')
  await dialog.getByLabel('Cho phép chửi tục ở mức cao nhất').check()
  await expect(vi).toContainText('Mày đã mất 15 phút cuộc đời.')
  await expect(vi).toContainText('Định đốt nốt 5 phút')
  await button(dialog, 'Lưu lời nhắc').scrollIntoViewIfNeeded()
  await capture(tab, 'preview-tone-vi')
  await button(vi, 'Hệ thống').click()
  await expect(vi).toContainText('thằng chó rách')
  await expect(vi).not.toContainText(/bấm để|nhấn để/i)
  await capture(tab, 'system-warning-vi')
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  expect((await ledger(tab)).deliveries).toHaveLength(0)
})
