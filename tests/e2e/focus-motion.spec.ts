import { button, expect, setGoal, state, test } from './browser'

test('Focus carries the same goal between the two clocks in both directions', async ({ app: { tab } }) => {
  await setGoal(tab, 'Write the outline')
  const goal = tab.getByRole('heading', { name: 'Write the outline' })
  // Freeze at the commit so even a slow test runner can inspect the first frame.
  await tab.evaluate(() => {
    const main = document.querySelector('main')!
    new MutationObserver(() => {
      for (const animation of document.getAnimations())
        if (animation.id !== 'focus-progress') animation.pause()
    }).observe(main, { childList: true })
  })
  for (const [control, expanded] of [
    [button(tab, 'Start now'), true],
    [button(tab, 'Back to new tab'), false],
    [tab.locator('main .ad-mini'), true],
    [button(tab, 'Stop'), false],
  ] as const) {
    const before = (await goal.boundingBox())!
    await control.click()
    await expect(tab.getByRole('timer')).toHaveCount(expanded ? 1 : 0)
    const first = (await goal.boundingBox())!
    expect(Math.abs(first.y + first.height / 2 - before.y - before.height / 2)).toBeLessThan(1)
    const incoming = tab.locator(expanded ? 'main .ad-clock-face' : 'main .ad-welcome')
    const outgoing = tab.locator(expanded ? '.ad-exit .ad-welcome' : '.ad-exit .ad-clock-face')
    await expect(incoming).toHaveCSS('opacity', '0')
    await expect(outgoing).toHaveCSS('opacity', '1')
    await tab.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.id !== 'focus-progress')
        .forEach((a) => (a.currentTime = 200)),
    )
    const mid = (await goal.boundingBox())!
    const alpha = await incoming.evaluate((el) => Number(getComputedStyle(el).opacity))
    expect(alpha).toBeGreaterThan(0)
    expect(alpha).toBeLessThan(1)
    await tab.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.id !== 'focus-progress')
        .forEach((a) => a.finish()),
    )
    await expect(outgoing).toHaveCount(0)
    await expect(incoming).toHaveCSS('opacity', '1')
    const after = (await goal.boundingBox())!
    expect(mid.y).toBeGreaterThan(Math.min(first.y, after.y))
    expect(mid.y).toBeLessThan(Math.max(first.y, after.y))
  }
})

test('rapid reversals preserve the running timer and never replay the transition on ticks or reload', async ({
  app: { tab },
}) => {
  await setGoal(tab, 'Review the changes')
  await button(tab, 'Start now').click()
  const timer = tab.getByRole('timer')
  await expect(timer).toBeVisible()
  const id = (await state(tab)).timer!.id
  await button(tab, 'Back to new tab').dispatchEvent('click')
  await tab.locator('main .ad-mini').dispatchEvent('click')
  await expect(timer).toBeVisible()
  await expect(tab.locator('.ad-exit > *')).toHaveCount(0)
  expect((await state(tab)).timer?.id).toBe(id)
  const transition = () =>
    tab
      .locator('main')
      .evaluate(
        (el) =>
          el
            .getAnimations({ subtree: true })
            .filter((a) => a.id !== 'focus-progress' && a.id !== 'focus-digit').length,
      )
  await expect.poll(transition).toBe(0)
  const time = await timer.innerText()
  expect(time).toMatch(/^\d+:\d\d$/)
  await expect(timer).not.toHaveText(time)
  expect(await transition()).toBe(0)
  await tab.reload()
  await expect(timer).toBeVisible()
  expect(await transition()).toBe(0)
})

test('reduced motion switches directly to the live controls and back', async ({ app: { tab } }) => {
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  await setGoal(tab, 'Write the outline')
  for (const control of ['Start now', 'Stop']) {
    await button(tab, control).click()
    await expect(tab.getByRole('timer')).toHaveCount(control === 'Start now' ? 1 : 0)
    expect(await tab.evaluate(() => document.getAnimations().length)).toBe(0)
    await expect(tab.locator('.ad-exit > *')).toHaveCount(0)
  }
})

test('a fast stop cannot be submitted twice or leave a fading header in the tab order', async ({
  app: { tab },
}) => {
  await setGoal(tab, 'Review the first draft')
  for (let i = 0; i < 3; i++) {
    await button(tab, 'Start now').click()
    await expect(tab.getByRole('timer')).toBeVisible()
    await expect(button(tab, 'Start now')).toHaveCount(0)
    await expect(button(tab, 'Quote options')).toHaveCount(0)
    // The header stays mounted during the fade. Its controls must only be
    // announced when they can really receive keyboard focus.
    await expect(tab.locator('.ad-header')).toHaveAttribute('aria-hidden', 'true')
    const locked = await button(tab, 'Stop').evaluate(async (el: HTMLButtonElement) => {
      el.click()
      await Promise.resolve()
      el.click()
      return el.disabled
    })
    expect(locked).toBe(true)
    await button(tab, 'Settings').focus()
    await tab.keyboard.press('Enter')
    await expect(tab.getByRole('searchbox')).toBeFocused()
    await tab.keyboard.press('Escape')
    await expect(tab.getByRole('alert')).toHaveCount(0)
    expect((await state(tab)).timer).toBeNull()
  }
})

test('a goal that changes line count keeps its old line breaks for the first frame in both directions', async ({
  app: { tab },
}) => {
  await tab.setViewportSize({ width: 1280, height: 800 })
  const text = 'Write the opening paragraph'
  await setGoal(tab, text)
  await tab.evaluate(async () => {
    await document.fonts.ready
    new MutationObserver(() => {
      for (const motion of document.getAnimations()) if (motion.id !== 'focus-progress') motion.pause()
    }).observe(document.querySelector('main')!, { childList: true })
  })
  const heading = tab.getByRole('heading', { name: text })
  for (const buttonName of ['Start now', 'Back to new tab']) {
    const before = await heading.boundingBox()
    await button(tab, buttonName).click()
    const old = tab.locator('.ad-exit .ad-exit-title')
    await expect(old).toHaveText(text)
    await expect(heading).toHaveCount(1)
    await expect(heading).toHaveCSS('opacity', '0')
    const initial = await old.boundingBox()
    expect(Math.abs(initial!.width - before!.width)).toBeLessThan(1)
    expect(Math.abs(initial!.y - before!.y)).toBeLessThan(1)
    await tab.evaluate(() => {
      for (const motion of document.getAnimations()) if (motion.id !== 'focus-progress') motion.finish()
    })
    await expect(old).toHaveCount(0)
    await expect(heading).toHaveCSS('opacity', '1')
    const after = await heading.boundingBox()
    expect(Math.abs(after!.height - before!.height)).toBeGreaterThan(24)
  }
})
