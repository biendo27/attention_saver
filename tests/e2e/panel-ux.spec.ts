import { button, capture, expect, setGoal, state, test } from './browser'

test('corner panels keep the dashboard still and controls within reach', async ({ app: { tab, open } }) => {
  await setGoal(tab, 'Send the proposal')
  const panel = tab.getByRole('dialog')
  const clock = tab.locator('time').first()
  await tab.keyboard.press('t')
  const add = panel.getByRole('textbox')
  for (const task of ['Check the brief', 'Review the outline', 'Send the proposal']) {
    await add.fill(task)
    await add.press('Enter')
    await expect(add).toHaveValue('')
  }
  await panel.getByRole('checkbox').first().click()
  await expect(panel.getByRole('checkbox').first()).toBeChecked()
  await panel.getByRole('checkbox').last().hover()
  await capture(tab, 'panel-task-hover')
  await button(panel, 'Task options').last().click()
  await expect(panel.getByRole('menuitem').first()).toBeFocused()
  await capture(tab, 'panel-task-menu')
  await tab.keyboard.press('Escape')
  await tab.keyboard.press('Escape')
  await tab.keyboard.press('n')
  await panel
    .getByRole('textbox')
    .fill('Begin with the problem the proposal will solve.\n\nThen outline the two most important outcomes.')
  await tab.keyboard.press('Escape')
  for (const lang of ['en', 'vi']) {
    if (lang === 'vi') {
      const popup = await open('popup.html')
      await popup.getByRole('combobox', { name: 'Language' }).selectOption('vi')
      await popup.close()
      await tab.bringToFront()
      await expect(button(tab, 'Cài đặt')).toBeVisible()
    }
    for (const [width, height] of [
      [1440, 900],
      [768, 1024],
      [375, 812],
    ]) {
      await tab.setViewportSize({ width, height })
      const before = await clock.boundingBox()
      for (const key of [',', 'w', 'l', 'n', 't', 'f', '?', 'tools']) {
        if (key === 'tools') await button(tab, lang === 'vi' ? 'Cài đặt' : 'Settings').click()
        else await tab.keyboard.press(key)
        await expect(panel).toBeInViewport({ ratio: 1 })
        expect(
          await panel.evaluate((el) =>
            [el, ...el.querySelectorAll('.ad-body')].every((n) => n.scrollWidth <= n.clientWidth + 1),
          ),
        ).toBe(true)
        const current = (await clock.boundingBox())!
        expect(current.x + current.width / 2).toBeCloseTo(before!.x + before!.width / 2, 0)
        expect(current.y).toBe(before!.y)
        if (key === ',') {
          const theme = panel.getByRole('combobox', { name: lang === 'vi' ? 'Giao diện' : 'Theme' })
          await expect(theme).toHaveValue('system')
          const rows = panel.locator('label')
          const photos = lang === 'vi' ? 'Đổi ảnh theo buổi' : 'Change photos by time of day'
          await expect(panel.getByRole('checkbox', { name: photos })).not.toBeChecked()
          await expect(rows).toHaveCount(11)
          expect(await rows.evaluateAll((labels) => labels.every((row) => row.clientHeight >= 44))).toBe(true)
        }
        await capture(tab, 'panel-' + lang + '-' + width + '-' + (await panel.getAttribute('data-panel')))
        await tab.keyboard.press('Escape')
        await expect(panel).toHaveCount(0)
      }
    }
  }
})

test('Tools keeps its corner while navigating, even when panel contents scroll', async ({ app: { tab } }) => {
  await tab.setViewportSize({ width: 375, height: 320 })
  await button(tab, 'Settings').click()
  const panel = tab.getByRole('dialog')
  await panel.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
  })
  const tools = await panel.boundingBox()
  await button(panel, 'Keyboard shortcuts').click()
  await expect(panel).toHaveAccessibleName('Keyboard shortcuts')
  await panel.locator('kbd').last().scrollIntoViewIfNeeded()
  await expect(button(panel, 'Back')).toBeInViewport({ ratio: 1 })
  const shortcuts = await panel.boundingBox()
  expect(shortcuts!.x).toEqual(tools!.x)
  expect(shortcuts!.y + shortcuts!.height).toEqual(tools!.y + tools!.height)
  await button(panel, 'Back').click()
  await expect(panel.getByRole('searchbox')).toBeFocused()
})

test('a panel beside a long daily goal never nudges the clock or rewraps the goal', async ({
  app: { tab },
}) => {
  await tab.setViewportSize({ width: 1000, height: 760 })
  await setGoal(tab, 'Revise the first section of the proposal and send the final version to the team')
  await tab.evaluate(() => document.fonts.ready)
  const layout = () =>
    tab.evaluate(() =>
      ['time', 'main h1'].map((selector) => {
        const { x, y, width, height } = document.querySelector(selector)!.getBoundingClientRect()
        return [Math.round(x + width / 2), Math.round(y), Math.round(height)]
      }),
    )
  const original = await layout()
  for (const [key, name] of [
    [',', 'Settings'],
    ['n', 'Notes'],
  ]) {
    await tab.keyboard.press(key)
    await expect(tab.getByRole('dialog')).toHaveAccessibleName(name)
    expect(await layout()).toEqual(original)
    await tab.keyboard.press('Escape')
    await expect(tab.getByRole('dialog')).toHaveCount(0)
    expect(await layout()).toEqual(original)
  }
})

test('Settings fields fit their values and keep a long name editable at 320px', async ({ app: { tab } }) => {
  await tab.setViewportSize({ width: 320, height: 740 })
  await tab.keyboard.press(',')
  const name = tab.getByLabel('Your name')
  const focus = tab.getByLabel('Focus (min)')
  const rest = tab.getByLabel('Break (min)')
  await name.fill('An')
  const short = (await name.boundingBox())!.width
  expect(short).toBeGreaterThanOrEqual(44)
  expect(short).toBeLessThan(64)
  await name.hover()
  await expect(name).not.toHaveAttribute('title')
  await tab.mouse.move(1, 1)
  const long = 'NguyễnThịMinhÁnh'.repeat(3)
  await name.fill(long)
  expect((await name.boundingBox())!.width).toBeGreaterThan(short)
  await expect(name).not.toHaveCSS('text-overflow', 'ellipsis')
  await name.press('Home')
  await tab.keyboard.insertText('Lê')
  await name.press('End')
  await tab.keyboard.insertText('Vân')
  await name.press('Enter')
  await expect(name).toHaveCSS('text-overflow', 'ellipsis')
  await name.hover()
  await expect(name).toHaveAttribute('title', 'Lê' + long + 'Vân')
  await focus.fill('120')
  await focus.press('Enter')
  await rest.fill('30')
  await rest.press('Enter')
  await tab.keyboard.press('Escape')
  await tab.keyboard.press(',')
  await expect(name).toHaveValue('Lê' + long + 'Vân')
  await expect(focus).toHaveValue('120')
  await expect(rest).toHaveValue('30')
  const fields = await tab.locator('.ad-pref input').evaluateAll((inputs) =>
    inputs.map((el) => {
      const row = el.closest('label')!
      const { width, right } = el.getBoundingClientRect()
      return {
        width,
        right,
        fits: el.scrollWidth <= el.clientWidth + 1,
        contained: row.scrollWidth <= row.clientWidth + 1 && row.getBoundingClientRect().right <= innerWidth,
      }
    }),
  )
  expect(fields).toHaveLength(3)
  for (const field of fields) {
    expect(field.right).toBeCloseTo(fields[0].right, 0)
    expect(field.contained).toBe(true)
  }
  for (const field of fields.slice(1)) {
    expect(field.width).toBeGreaterThanOrEqual(44)
    expect(field.width).toBeLessThan(76)
    expect(field.fits).toBe(true)
  }
})

test('Tools and Settings dismiss outside or with Escape and keep the last edit', async ({ app: { tab } }) => {
  const gear = button(tab, 'Settings')
  const panel = tab.getByRole('dialog')
  const outside = async () => {
    await tab.mouse.click(600, 180)
    await expect(panel).toHaveCount(0)
    await expect(gear).toBeFocused()
  }
  await gear.click()
  await expect(panel).toHaveAccessibleName('Tools')
  await expect(button(panel, 'Close')).toHaveCount(0)
  await outside()
  await gear.click()
  await button(panel, 'Settings').click()
  await expect(panel).toHaveAccessibleName('Settings')
  await expect(button(panel, 'Close')).toHaveCount(0)
  await tab.getByLabel('Your name').fill('Minh')
  await outside()
  await expect.poll(async () => (await state(tab)).prefs.name).toBe('Minh')
  await tab.keyboard.press(',')
  await tab.getByLabel('Focus (min)').fill('55')
  await tab.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect.poll(async () => (await state(tab)).prefs.focusMinutes).toBe(55)
})
