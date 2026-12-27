import { test, expect, accessible, protect, focusPlayer } from './browser'
import { site } from './insights-support'
import {
  openPlayer,
  sourcePlayer,
  expectPlaying,
  expectViewerLocked,
  stackPlayerControls,
} from './facebook-player'

test('the manual unlock follows only the same video from an inline player to the viewer', async ({ app }) => {
  test.setTimeout(245000)
  await protect(app)
  await sourcePlayer(app.context, '42')
  const start = Date.now()
  const page = await app.open(site + '/groups/team/')
  const guard = page.locator('attention-video-gate')
  await stackPlayerControls(page)
  const ui = await accessible(page)
  await focusPlayer(page, ui.session)
  await expect(guard).toHaveCount(1)
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(178)
  await expect.poll(ui.names, { timeout: 210000, intervals: [750] }).toContain('Watch this video')
  console.log('Manual unlock offered after', Date.now() - start, 'ms from opening the page')
  expect(Date.now() - start).toBeGreaterThanOrEqual(180000)
  await ui.click('Watch this video')
  await expect(guard).toHaveCount(0)
  await expect(page.locator('video')).toHaveCSS('opacity', '1')

  await openPlayer(page, 'untitled player')
  await expectPlaying(page)
  await page.evaluate(() => history.pushState({}, '', '/reel/43/'))
  await expectViewerLocked(page)
})
