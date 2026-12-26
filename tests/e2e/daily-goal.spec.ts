import { button, expect, setGoal, state, test } from './browser'

test('the daily question stays put while typing, and Enter saves then starts', async ({ app: { tab } }) => {
  const prompt = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  await expect(prompt).toBeVisible()
  const before = await prompt.boundingBox()
  await prompt.click()
  await prompt.pressSequentially('Plan the launch')
  expect(await prompt.boundingBox()).toEqual(before)
  await expect(prompt).toHaveAccessibleDescription('Press Enter to save')
  await expect(button(tab, 'Save')).toBeVisible()
  // The live clock can legitimately display 04:00 or 14:00.
  const editor = tab.locator('main section.ad-priority').filter({ has: prompt })
  await expect(editor).toBeVisible()
  await expect(editor).not.toContainText(/4 am|4:00|optional/)
  await prompt.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(prompt).toBeFocused()
  await prompt.press('Enter')
  await expect(button(tab, 'Start now')).toBeFocused()
  await tab.keyboard.press('Enter')
  await expect(tab.getByRole('timer')).toBeFocused()
  await tab.getByRole('timer').dispatchEvent('keydown', { key: 'Enter', repeat: true })
  await expect(button(tab, 'Pause')).toBeVisible()
  await expect(tab.getByRole('heading', { name: 'Plan the launch' })).toBeVisible()
})

test('work link and edits are contextual, reversible and preserve completion', async ({ app: { tab } }) => {
  const text = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  await text.fill('Bản thảo')
  await text.press('Enter')
  const menu = button(tab, 'Goal options')
  await menu.click()
  const add = tab.getByRole('menuitem', { name: 'Add work link' })
  await expect(add).toBeVisible()
  await add.click()
  const link = tab.getByRole('textbox', { name: 'Work link' })
  await link.fill('javascript:alert(0)')
  await link.press('Enter')
  await expect(tab.getByRole('alert')).toBeVisible()
  await link.fill('https://example.org/doc')
  await link.press('Enter')
  await expect.poll(async () => (await state(tab)).goal?.url).toBe('https://example.org/doc')
  await expect(button(tab, 'Start now')).toHaveAttribute('title', 'example.org')
  await button(tab, 'Mark complete').click()
  await expect(button(tab, 'Mark incomplete')).toBeVisible()
  await menu.click()
  await tab.getByRole('menuitem', { name: 'Edit', exact: true }).click()
  await text.fill('New text')
  await text.press('Escape')
  await button(tab, 'Bản thảo').click()
  await text.fill('Bản thảo mới')
  await text.press('Enter')
  await expect
    .poll(async () => (await state(tab)).goal)
    .toMatchObject({ done: true, text: 'Bản thảo mới', url: 'https://example.org/doc' })
  await menu.press('Enter')
  await expect(tab.getByRole('menuitem').first()).toBeFocused()
  await tab.keyboard.press('End')
  await expect(tab.getByRole('menuitem').last()).toBeFocused()
  await tab.keyboard.press('Escape')
  await expect(menu).toBeFocused()
})

test('a stale editor cannot overwrite a newer goal in another tab', async ({ app: { tab, open } }) => {
  const other = await open('newtab.html')
  const first = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  const second = other.getByRole('textbox', { name: 'What is your main goal for today?' })
  await tab.bringToFront()
  await first.fill('Draft on first tab')
  await other.bringToFront()
  await second.fill('Current goal')
  await second.press('Enter')
  await expect(button(other, 'Current goal')).toBeVisible()
  await tab.bringToFront()
  await expect(tab.getByRole('alert')).toContainText('Goal changed')
  await first.press('Enter')
  await expect(first).toHaveValue('Draft on first tab')
  expect((await state(tab)).goal?.text).toBe('Current goal')
  await first.press('Escape')
  await expect(button(tab, 'Current goal')).toBeVisible()
})

test('the cursor and draft survive a toolbar language change', async ({ app: { tab, open } }) => {
  const text = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  await text.fill('Viết nốt phần kết')
  const popup = await open('popup.html')
  await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
  const goal = tab.getByRole('textbox', { name: 'Hôm nay, điều gì quan trọng nhất?' })
  await tab.bringToFront()
  await expect(goal).toHaveValue('Viết nốt phần kết')
  await expect(goal).toHaveAccessibleDescription('Nhấn Enter để lưu')
  await expect(button(tab, 'Lưu')).toBeVisible()
  await popup.close()
  await expect(goal).toBeFocused()
  await goal.press('Enter')
  await expect(button(tab, 'Bắt đầu 25 phút')).toBeVisible()
  await expect(button(tab, 'Làm ngay')).toBeFocused()
  await button(tab, 'Tuỳ chọn mục tiêu').click()
  await tab.getByRole('menuitem', { name: 'Thêm link công việc' }).click()
  const link = tab.getByRole('textbox', { name: 'Link công việc' })
  await link.fill('https://example.org/doc')
  await link.press('Enter')
  await expect(button(tab, 'Làm ngay')).toBeFocused()
  await button(tab, 'Tuỳ chọn mục tiêu').click()
  await tab.getByRole('menuitem', { name: 'Gỡ link công việc' }).click()
  await tab.keyboard.press('Escape')
  expect((await state(tab)).goal?.url).toBe('https://example.org/doc')
})

test('saving a one-line goal keeps the clock and greeting centered, with the quote toolbar below it', async ({
  app: { tab },
}) => {
  await tab.evaluate(() => document.fonts.ready)
  const prompt = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  const heading = tab.getByRole('heading', { name: 'Send proposal' })
  const clock = tab.locator('time')
  const greeting = tab.locator('.ad-welcome > span')
  const before = []
  const sizes = [
    [375, 812],
    [768, 1024],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]
  for (const [width, height] of sizes) {
    await tab.setViewportSize({ width, height })
    await expect(prompt).toBeVisible()
    expect((await prompt.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    before.push([(await clock.boundingBox())!.y, (await greeting.boundingBox())!.y])
  }
  await prompt.fill('Send proposal')
  await prompt.press('Enter')
  await expect(heading).toBeVisible()
  for (const [i, [width, height]] of sizes.entries()) {
    await tab.setViewportSize({ width, height })
    const today = await heading.boundingBox()
    const time = await clock.boundingBox()
    const hello = await greeting.boundingBox()
    for (const area of [today, time, hello]) {
      expect(Math.abs(area!.x + area!.width / 2 - width / 2)).toBeLessThan(1)
    }
    expect(Math.abs(time!.y - before[i][0])).toBeLessThan(1)
    expect(Math.abs(hello!.y - before[i][1])).toBeLessThan(1)
    await button(tab, 'Quote options').click()
    const toolbar = await tab.getByRole('dialog', { name: 'Quote options' }).boundingBox()
    const quote = await tab.locator('blockquote').boundingBox()
    expect(toolbar!.y).toBeGreaterThan(today!.y + today!.height)
    expect(toolbar!.y + toolbar!.height).toBeLessThan(quote!.y)
    expect(toolbar!.x).toBeGreaterThanOrEqual(0)
    expect(toolbar!.x + toolbar!.width).toBeLessThanOrEqual(width)
    await tab.keyboard.press('Escape')
  }
})

test('the first session can be saved and started by mouse with the configured length', async ({
  app: { tab },
}) => {
  await tab.setViewportSize({ width: 320, height: 700 })
  await tab.evaluate(() =>
    chrome.runtime.sendMessage({
      kind: 'change',
      action: { type: 'preferences', patch: { focusMinutes: 12 } },
    }),
  )
  const prompt = tab.getByRole('textbox', { name: 'What is your main goal for today?' })
  await prompt.fill('Read a chapter')
  await button(tab, 'Save').click()
  await button(tab, 'Start 12 min').click()
  await expect(tab.getByRole('timer')).toBeVisible()
  expect((await state(tab)).timer?.durationMs).toBe(720000)
  await button(tab, 'Stop').click()
  await expect(button(tab, 'Start now')).toBeVisible()
  await expect(button(tab, 'Start 12 min')).toHaveCount(0)
})

test('a discarded link warning does not follow a goal cleared in another tab', async ({
  app: { tab, open },
}) => {
  await setGoal(tab, 'First')
  await button(tab, 'Goal options').click()
  await tab.getByRole('menuitem', { name: 'Add work link' }).click()
  const link = tab.getByRole('textbox', { name: 'Work link' })
  await link.fill('bad link')
  await link.press('Enter')
  await expect(tab.getByRole('alert')).toBeVisible()
  const other = await open('newtab.html')
  await other.evaluate(
    (id) => chrome.runtime.sendMessage({ kind: 'change', action: { type: 'goal-clear', id } }),
    (await state(other)).goal!.id,
  )
  await tab.bringToFront()
  await expect(tab.getByRole('alert')).toContainText('Goal changed')
  await link.press('Escape')
  await tab.locator('#ad-goal').fill('Next goal')
  await expect(tab.locator('#ad-goal')).toHaveAttribute('aria-invalid', 'false')
  await expect(tab.getByRole('alert')).toHaveCount(0)
})
