import { expect, protect, test } from './browser'
import { enable, site, ledger } from './insights-support'
import {
  expectPlaying,
  expectViewerLocked,
  openPlayer,
  sourcePlayer,
  stackPlayerControls,
} from './facebook-player'

test('the group stays verified when scrolling strips the tab href and fades the sticky link', async ({
  app,
}) => {
  await protect(app)
  await enable(app.tab)
  await sourcePlayer(app.context, '42')
  const page = await app.open(site + '/groups/team/')
  const video = page.locator('video')
  const gates = page.locator('attention-video-gate')
  await expect(video).toHaveCSS('opacity', '1')
  await page.evaluate(() => {
    document.querySelector('main a')!.outerHTML =
      '<div class="switcher"><div role="tablist"><a role="tab" aria-selected="true" href="/groups/team/">Discussion</a></div>' +
      '<div style="position:absolute;opacity:0"><a href="/groups/team/">Design Lab</a></div></div>'
  })
  await expect.poll(async () => (await ledger(app.tab)).segments.at(-1)?.decision.group).toBe('valuable')
  await page.evaluate(() => {
    document.querySelector('[role=tab]')!.removeAttribute('href')
    document.querySelector<HTMLElement>('[role=feed]')!.style.marginTop = '1800px'
    window.scrollTo(0, 1680)
  })
  await page.waitForTimeout(550)
  await expect(gates).toHaveCount(0, { timeout: 1200 })
  await openPlayer(page, 'untitled worker video')
  await expectPlaying(page)
  await page.evaluate(() => history.pushState({}, '', '/reel/43'))
  await expectViewerLocked(page)
})

test('the inline lock is above the separate Facebook poster and play controls', async ({ app }) => {
  await protect(app)
  await sourcePlayer(app.context, '42')
  const page = await app.open(site + '/groups/team/')
  const gate = page.locator('attention-video-gate')
  await expect(gate).toBeVisible()
  await stackPlayerControls(page)
  expect(await gate.boundingBox()).toEqual(await page.locator('video').boundingBox())
  await page.evaluate(() => document.querySelector('[role=group]')!.remove())
  await expect(gate).toHaveCount(1)
  await expect(gate).toBeVisible()
})
