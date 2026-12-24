import { test, expect, protect, setGoal, accessible, capture } from './browser'
import { facebook, facebookPages, expectLocked } from './facebook'

test('requires all 180 seconds in foreground, then a real click for only one video', async ({ app }) => {
  test.setTimeout(255_000)
  await facebookPages(app.context)
  await setGoal(app.tab, 'Finish the first draft')
  await protect(app)
  const start = Date.now()
  const video = await app.open(facebook + '/reel/111/')
  const ui = await accessible(video)
  await ui.session.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  await expectLocked(video)
  await expect.poll(ui.names).toContain('Get back to work')
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(178)
  await capture(video, 'gate-en')
  await expect.poll(ui.seconds).toBeLessThanOrEqual(178)
  await app.tab.bringToFront()
  await expect.poll(() => video.evaluate(() => document.hasFocus())).toBe(false)
  const held = await ui.seconds()
  await video.waitForTimeout(3600)
  expect(await ui.seconds()).toBe(held)
  await video.bringToFront()
  await expect.poll(() => video.evaluate(() => document.hasFocus())).toBe(true)
  await expect.poll(ui.seconds).toBeLessThan(held!)
  await expect.poll(ui.seconds).toBeLessThanOrEqual(175)
  const beforeComments = await ui.seconds()
  await video.evaluate(() => history.replaceState({}, '', '#comments'))
  await expect.poll(ui.seconds, { timeout: 3000 }).toBeLessThan(beforeComments!)
  const t = await ui.seconds()
  console.log('Focused countdown resumed at', t, 'seconds')
  await video.waitForTimeout((t! - 3) * 1000)
  await expectLocked(video)
  expect(await ui.names()).not.toContain('Watch this video')
  await expect.poll(ui.names, { timeout: 30_000, intervals: [200] }).toContain('Watch this video')
  const waited = Date.now() - start
  expect(waited).toBeGreaterThanOrEqual(183_600)
  console.log('Manual unlock available after', waited, 'ms including 3600 ms on another tab')
  await expectLocked(video)
  await ui.click('Watch this video')
  await expect
    .poll(() =>
      video
        .locator('video')
        .evaluate((item: HTMLVideoElement) => [
          item.paused,
          item.muted,
          item.currentTime > 0,
          getComputedStyle(item).opacity,
        ]),
    )
    .toEqual([false, false, true, '1'])
  await expect(video.locator('attention-video-gate')).toHaveCount(0)
  await video.evaluate(() => history.replaceState({}, '', location.pathname))
  await expect(video.locator('attention-video-gate')).toHaveCount(0)
  await expect
    .poll(() =>
      video.locator('video').evaluate((v: HTMLVideoElement) => !v.paused && !v.muted && v.currentTime > 0),
    )
    .toBe(true)
  await video.evaluate(() => {
    document.querySelector('video')!.src = '/fixture-media?id=2'
  })
  await expectLocked(video)
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(179)
  await video.evaluate(() => history.pushState({}, '', '/reel/222/'))
  await expectLocked(video)
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(179)
})
