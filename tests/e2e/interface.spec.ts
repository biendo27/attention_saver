import type { Page } from '@playwright/test'
import {
  test,
  expect,
  button,
  openSettings,
  protect,
  accessible,
  setGoal,
  capture,
  nativeKeys,
} from './browser'
import { facebook, facebookPages, expectLocked } from './facebook'

async function fits(page: Page) {
  const overflow = await page.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll('dialog[open], .af-detail, .af-settings, .ad-priority'),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.tagName + '.' + el.className),
  )
  expect(overflow).toEqual([])
}

test('keyboard users can save and start immediately, then return from the tools dialog', async ({
  app: { tab },
}) => {
  await tab.keyboard.press('g')
  const input = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  await expect(input).toBeFocused()
  await input.fill('Write a one-page proposal')
  await input.press('Enter')
  await expect(button(tab, 'Start now')).toBeFocused({ timeout: 1500 })
  await tab.keyboard.press('Enter')
  await expect(tab.getByRole('timer')).toBeVisible()
  await button(tab, 'Stop').click()
  await button(tab, 'Settings').focus()
  await tab.keyboard.press('Enter')
  await expect(tab.getByRole('searchbox')).toBeFocused()
  await tab.keyboard.press('Escape')
  await expect(tab.getByRole('dialog')).toHaveCount(0)
  await expect(button(tab, 'Settings')).toBeFocused({ timeout: 1500 })
  await tab.keyboard.press('Enter')
  await button(tab.getByRole('dialog'), 'Focus time').click()
  await expect(tab.getByRole('heading', { name: 'Last 7 days < 1 min', exact: true })).toBeVisible()
  const today = tab.getByRole('meter').first()
  await expect(today).toHaveAttribute('aria-valuetext', '< 1 min')
  await expect(today).toHaveJSProperty('max', 60_000)
  await expect(tab.getByRole('meter').nth(1)).toHaveAttribute('aria-valuetext', '0 min')
})

test('weather settings stay compact and opening the city picker never requests permission', async ({
  app: { tab },
}) => {
  const city = tab.getByRole('textbox', { name: 'Choose city' })
  await openSettings(tab)
  await expect(city).toHaveCount(0)
  const weather = tab.getByRole('checkbox', { name: 'Weather' })
  await weather.click()
  await expect(weather).toBeChecked()
  await expect(city).toBeVisible()
  const unit = tab.getByRole('combobox', { name: 'Temperature unit' })
  await unit.selectOption('F')
  await expect(unit).toHaveValue('F')
  await tab.keyboard.press('Escape')
  await tab.setViewportSize({ width: 375, height: 600 })
  await button(tab, 'Choose city').click()
  await expect(city).toBeFocused()
  await expect(city).toBeInViewport()
  await expect(unit).toHaveValue('F')
  await fits(tab)
  await weather.click()
  await expect(tab.getByRole('dialog')).toHaveCount(0)
  await expect(button(tab, 'Choose city')).toHaveCount(0)
  await openSettings(tab)
  await expect(weather).not.toBeChecked()
  await expect(city).toHaveCount(0)
  expect(await tab.evaluate(async () => (await chrome.permissions.getAll()).origins)).toEqual([])
})

test('cover keeps keyboard focus on its action and the current video locked', async ({ app }) => {
  await facebookPages(app.context)
  await protect(app)
  const page = await app.open(facebook + '/groups/reading')
  await expectLocked(page)
  // Chrome 120 can leave the address bar selected after an automated
  // navigation. Start on the page and use real keys across the tab update.
  nativeKeys('Escape')
  await page.addStyleTag({
    content: 'dialog { display:none!important; opacity:0!important; height:0!important; }',
  })
  await page.evaluate(() => {
    document.addEventListener('keydown', (event) => {
      if (['k', 'Escape'].includes(event.key)) document.body.dataset.shortcut = event.key
    })
    history.pushState({}, '', '/reel/121')
  })
  await expect(page.locator('attention-video-gate').first()).toHaveCSS('position', 'fixed')
  await expectLocked(page)
  const ui = await accessible(page)
  await expect.poll(ui.names).toContain('Get back to work')
  nativeKeys('Tab')
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName), { timeout: 1500 })
    .toBe('ATTENTION-VIDEO-GATE')
  nativeKeys('k', 'Escape')
  await expectLocked(page)
  expect(await page.locator('body').getAttribute('data-shortcut')).toBeNull()
  nativeKeys('Return')
  const goal = page.getByRole('textbox', { name: 'What is your main goal for today?' })
  await expect(goal).toBeFocused()
  nativeKeys('d', 'r', 'a', 'f', 't')
  await expect(goal).toHaveValue('draft')
})

test('filters, popup and video controls stay usable at narrow widths in Vietnamese and dark mode', async ({
  app,
}) => {
  const { open, context, tab } = app
  await facebookPages(context)
  const goal =
    'Hoàn thành bản kế hoạch chi tiết cho buổi thuyết trình về trải nghiệm khách hàng trước cuộc họp'
  await setGoal(tab, goal)
  await protect(app)
  const popup = await open('popup.html')
  await popup.setViewportSize({ width: 312, height: 320 })
  await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
  await expect(popup.getByRole('status')).toContainText('Đang lọc 1 trang')
  await fits(popup)
  await popup.getByRole('button', { name: 'Đang lọc 1 trang' }).click()
  await expect(popup.getByRole('switch')).toHaveCount(12)
  await fits(popup)
  expect(
    await popup.locator('.settings').evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(14)
  await popup.close()
  await tab.bringToFront()
  await tab.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await button(tab, 'Cài đặt').click()
  await button(tab.getByRole('dialog'), 'Cài đặt').click()
  await button(tab, 'Bộ lọc bảng tin và trích dẫn').click()
  await expect(tab.getByRole('checkbox', { name: 'Lối tắt Marketplace' })).toBeChecked()
  await expect(tab.getByRole('checkbox', { name: 'Lối tắt Trò chơi' })).toBeChecked()
  await expect(tab.getByRole('checkbox', { name: 'Bảng tin tổng hợp các nhóm' })).not.toBeChecked()
  await capture(tab, 'filters-vi-enabled')
  for (const width of [1440, 768, 375, 320]) {
    await tab.setViewportSize({ width, height: 812 })
    await fits(tab)
    await button(tab, 'YouTube').click()
    await expect(tab.getByRole('group', { name: 'Ẩn trên YouTube' })).toBeVisible()
    await expect(tab.getByText(/Ví dụ, chọn “Video đề xuất”/)).toBeVisible()
    await fits(tab)
    await button(tab, 'Facebook').click()
    await fits(tab)
  }
  await button(tab, 'Facebook').press('Enter')
  await expect(tab.getByRole('checkbox', { name: 'Bảng tin trang chủ' })).toBeFocused()
  await button(tab, 'Trích dẫn').click()
  await button(tab, 'Danh sách mới').click()
  await fits(tab)
  await button(tab, 'Đóng').click()
  await fits(tab)
  const page = await open(facebook + '/reel/1')
  await expectLocked(page)
  const ui = await accessible(page)
  await expect.poll(ui.names).toContain('Quay lại làm việc')
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const node = (await ui.tree()).find(
      (r) => r.role?.value === 'button' && r.name?.value === 'Quay lại làm việc',
    )!
    const { model } = await ui.session.send('DOM.getBoxModel', { backendNodeId: node.backendDOMNodeId })
    expect(model.height).toBeGreaterThanOrEqual(44)
    expect(model.border[0]).toBeGreaterThanOrEqual(0)
    expect(model.border[2]).toBeLessThanOrEqual(width)
    expect(model.border[5]).toBeLessThanOrEqual(height)
  }
})
