import { button, capture, expect, setGoal, test } from './browser'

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
      await popup.getByRole('radio', { name: 'Tiếng Việt' }).click()
      await expect(button(tab, 'Cài đặt')).toBeVisible()
      await popup.close()
      await tab.bringToFront()
    }
    for (const [width, height] of [
      [1440, 900],
      [768, 1024],
      [375, 812],
    ]) {
      await tab.setViewportSize({ width, height })
      const before = await clock.boundingBox()
      for (const key of [',', 'w', 'l', 'n', 't', 'f', '?', 'tools']) {
        if (key === 'tools') await button(tab, lang === 'vi' ? 'Công cụ' : 'Tools').click()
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
          const rows = panel.locator('label')
          await expect(rows).toHaveCount(9)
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
  await button(tab, 'Tools').click()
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
  expect(shortcuts!.y).toEqual(tools!.y)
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
  for (const name of ['Settings', 'Notes']) {
    await button(tab, name).click()
    await expect(tab.getByRole('dialog')).toBeVisible()
    expect(await layout()).toEqual(original)
    await tab.keyboard.press('Escape')
    await expect(tab.getByRole('dialog')).toHaveCount(0)
    expect(await layout()).toEqual(original)
  }
})
