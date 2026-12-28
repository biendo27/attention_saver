import { chooseVietnamese, openSettings, button, expect, setGoal, state, test } from './browser'
import type { Page } from '@playwright/test'

async function arcTime(tab: Page) {
  return tab.locator('main .ad-arc-progress').evaluate((el) => {
    const progress = 1 - parseFloat(getComputedStyle(el).strokeDashoffset)
    return {
      progress,
      time: Date.now(),
      running: el.getAnimations().filter((a) => a.playState === 'running').length,
    }
  })
}

test('the arc advances between seconds and tracks real elapsed time across pause, resume, tab changes and reload', async ({
  app,
}) => {
  const { tab } = app
  await setGoal(tab, 'Write first draft')
  await openSettings(tab)
  const minutes = tab.getByLabel('Focus (min)')
  await minutes.fill('1')
  await minutes.press('Enter')
  await expect.poll(async () => (await state(tab)).prefs.focusMinutes).toBe(1)
  await tab.keyboard.press('Escape')
  // Simulate one long task between mounting the dial and its first paint.
  // The browser must not add that delay to the rest of the countdown.
  await tab.evaluate(() => {
    const observer = new MutationObserver(() => {
      const line = document.querySelector('main .ad-arc-progress')
      if (!line?.getAnimations().some((a) => a.id === 'focus-progress')) return
      observer.disconnect()
      const start = performance.now()
      while (performance.now() - start < 180) {
        // Deliberately hold this frame in the isolated browser.
      }
      performance.measure('focus-mount-delay', { start })
    })
    observer.observe(document.body, { childList: true, subtree: true })
  })
  await button(tab, 'Start now').click()
  const path = tab.locator('main .ad-arc-progress')
  await expect(path).toHaveCount(1)
  expect(await tab.evaluate(() => performance.getEntriesByName('focus-mount-delay'))).toHaveLength(1)
  const id = (await state(tab)).timer!.id
  async function matchesClock() {
    const timer = (await state(tab)).timer!
    const sample = await arcTime(tab)
    const elapsed = timer.startedAt === null ? 0 : sample.time - timer.startedAt
    const diff = (1 - sample.progress) * timer.durationMs - (timer.remainingMs - elapsed)
    expect(timer.id).toBe(id)
    expect(Math.abs(diff)).toBeLessThan(timer.startedAt === null ? 2 : 100)
    return sample
  }
  await tab.waitForTimeout(750)
  const stats = await path.evaluate(
    (el) =>
      new Promise<{ frames: number; steps: number; reversed: boolean; ms: number }>((resolve) => {
        const start = performance.now()
        const values: number[] = []
        function frame() {
          values.push(parseFloat(getComputedStyle(el).strokeDashoffset))
          const ms = performance.now() - start
          if (ms < 660) return requestAnimationFrame(frame)
          resolve({
            frames: values.length,
            steps: new Set(values).size,
            reversed: values.some((v, i) => i > 0 && v > values[i - 1]),
            ms,
          })
        }
        requestAnimationFrame(frame)
      }),
  )
  console.log('Arc samples', JSON.stringify(stats))
  expect(stats.reversed).toBe(false)
  expect(stats.steps).toBeGreaterThan(4)
  expect(stats.steps / stats.frames).toBeGreaterThan(0.78)
  expect((await matchesClock()).running).toBe(1)
  await button(tab, 'Pause').click()
  await expect(button(tab, 'Resume')).toBeVisible()
  const held = await matchesClock()
  expect(held.running).toBe(0)
  await tab.waitForTimeout(400)
  expect((await arcTime(tab)).progress).toEqual(held.progress)
  await button(tab, 'Resume').click()
  await expect(button(tab, 'Pause')).toBeVisible()
  await tab.waitForTimeout(290)
  expect((await matchesClock()).progress).toBeGreaterThan(held.progress)
  const elsewhere = await app.context.newPage()
  await elsewhere.bringToFront()
  await elsewhere.waitForTimeout(1010)
  await tab.bringToFront()
  await expect.poll(async () => (await arcTime(tab)).running).toBe(1)
  await matchesClock()
  await button(tab, 'Back to new tab').click()
  await tab.locator('main .ad-mini').click()
  await expect(path).toHaveCount(1)
  await matchesClock()
  await tab.reload()
  await expect(path).toHaveCount(1)
  await matchesClock()
  await tab.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await arcTime(tab)).running).toBe(0)
  await tab.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(async () => (await arcTime(tab)).running).toBe(1)
  await matchesClock()

  // On wake, the wall clock can jump even when the tab never became hidden.
  // Only the test page's Date changes. Its animation timeline keeps running.
  const timer = (await state(tab)).timer!
  await tab.evaluate(() => {
    const wall = Date.now
    Date.now = () => wall() + 30_000
  })
  await expect
    .poll(
      async () => {
        const sample = await arcTime(tab)
        const left = (1 - sample.progress) * timer.durationMs
        return Math.abs(left - (timer.remainingMs - (sample.time - timer.startedAt!)))
      },
      { intervals: [50] },
    )
    .toBeLessThan(100)
})

test('the open arc frames the remaining time, priority and pause control across sizes and languages', async ({
  app,
}) => {
  const { tab, open } = app
  const task = 'Prepare the outline'
  await setGoal(tab, task)
  await button(tab, 'Start now').click()
  await expect(tab.locator('main .ad-arc-progress')).toHaveCount(1)
  await tab.waitForTimeout(760)
  const popup = await open('popup.html')
  for (const vi of [false, true]) {
    if (vi) {
      await chooseVietnamese(popup)
      await tab.bringToFront()
      await expect(button(tab, 'Tạm dừng')).toBeVisible()
    }
    await tab.bringToFront()
    for (const [width, height] of [
      [1440, 900],
      [768, 1024],
      [375, 812],
      [1024, 450],
    ]) {
      await tab.setViewportSize({ width, height })
      const boxes = await tab.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().toJSON()
        const path = document.querySelector<SVGPathElement>('main .ad-arc-progress')!
        const length = path.getTotalLength()
        const points = [0, 0.25, 0.5, 0.75, 1].map((r) => path.getPointAtLength(length * r))
        return {
          phase: box('main .ad-phase'),
          timer: box('[role=timer]'),
          task: box('main h1'),
          pause: box('main .ad-controls button'),
          stop: box('main .ad-end'),
          arc: box('main .ad-arc'),
          overflow: document.documentElement.scrollWidth - innerWidth,
          open:
            points[0].x < points[4].x &&
            points[0].y > points[2].y &&
            points[0].y > points[1].y &&
            Math.abs(points[0].y - points[4].y) < 1,
        }
      })
      expect(boxes.open).toBe(true)
      expect(boxes.overflow).toBeLessThanOrEqual(0)
      expect(boxes.phase.bottom).toBeLessThanOrEqual(boxes.timer.top)
      expect(boxes.timer.bottom).toBeLessThanOrEqual(boxes.task.top)
      expect(boxes.task.bottom).toBeLessThanOrEqual(boxes.pause.top)
      expect(boxes.stop.bottom).toBeLessThan(boxes.arc.top)
      expect(boxes.pause.bottom).toBeLessThan(height - 44)
      expect(boxes.pause.height).toBeGreaterThanOrEqual(44)
      for (const rect of [boxes.timer, boxes.phase, boxes.pause, boxes.arc, boxes.task]) {
        expect(Math.abs(rect.left + rect.width / 2 - width / 2)).toBeLessThan(2)
      }
    }
  }
})
