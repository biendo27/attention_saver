import type { Page } from '@playwright/test'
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

async function mountSwitcher(page: Page, animate = false) {
  await page.evaluate((animate) => {
    document.title = '(4) Design Lab | Facebook'
    document.querySelector('main a')!.outerHTML =
      '<div style="position:sticky;top:56px"><div style="position:relative">' +
      '<div id="strip"><div role="tablist"><a role="tab" aria-selected="false" href="/groups/team/about/">About</a>' +
      '<a role="tab" aria-selected="true" href="/groups/team/">Discussion</a></div></div>' +
      '<div style="position:absolute;top:0;opacity:0"><a href="/groups/team/">Design Lab</a></div>' +
      '</div></div>'
    document.querySelector<HTMLElement>('[role=feed]')!.style.marginTop = '1800px'
    if (animate) document.querySelector<HTMLElement>('#strip')!.style.transition = 'opacity .45s linear'
    const hidden = document.querySelector('main')!.cloneNode(true) as HTMLElement
    hidden.setAttribute('aria-hidden', 'true')
    hidden.hidden = true
    hidden.querySelector('[role=feed]')!.remove()
    document.body.append(hidden)
  }, animate)
  await expect(page.locator('main:not([hidden]) #strip')).toHaveCSS('opacity', '1')
}

function collapseTabs(page: Page) {
  return page.evaluate(() => {
    const watch = new MutationObserver((records) => {
      if (
        records.some((r) =>
          [...r.addedNodes].some((n) => n instanceof Element && n.matches('attention-video-gate')),
        )
      ) {
        document.body.dataset.flashed = 'true'
        watch.disconnect()
      }
    })
    watch.observe(document.body, { childList: true, subtree: true })
    window.scrollTo(0, 1680)
    const strip = document.querySelector<HTMLElement>('#strip')!
    strip.style.opacity = '0'
    strip.querySelectorAll('[role=tab]').forEach((tab) => {
      tab.removeAttribute('href')
      tab.setAttribute('aria-hidden', 'true')
    })
    return Date.now()
  })
}

test('a scrolled group keeps its category, toolbar and video when both sticky panels fade', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  await enable(tab)
  await sourcePlayer(context, '42')
  const page = await open(site + '/groups/team')
  const video = page.locator('video')
  await expect(video).toHaveCSS('opacity', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await mountSwitcher(page)
  await expect.poll(async () => (await ledger(tab)).segments.at(-1)?.decision.group).toBe('valuable')
  const scrolledAt = await collapseTabs(page)
  await page.waitForTimeout(650)
  await tab.evaluate(() => chrome.action.openPopup())
  const toolbar = () =>
    tab.evaluate(() => {
      const root = chrome.extension.getViews({ type: 'popup' })[0]?.document.querySelector('.quick-rule')
      return {
        name: root?.querySelector('.source-title')?.textContent,
        category: root?.querySelector('.rule-actions select option:checked')?.textContent,
        editable: !!root?.querySelector('[aria-label="Edit rule"]:enabled'),
        videos: root?.querySelector('[aria-label="Allow videos"]')?.getAttribute('aria-checked'),
      }
    })
  await expect.poll(toolbar, { timeout: 3000 }).toEqual({
    name: 'Design Lab',
    category: 'Valuable',
    editable: true,
    videos: 'true',
  })
  await expect(video).toHaveCSS('opacity', '1')
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await page.bringToFront()
  await page.waitForTimeout(500)
  await tab.bringToFront()
  await expect.poll(async () => (await ledger(tab)).segments.at(-1)?.end ?? 0).toBeGreaterThan(scrolledAt)
  const rows = (await ledger(tab)).segments.filter((row) => row.end > scrolledAt)
  expect(rows.every((row) => row.decision.group === 'valuable' && row.page.scope === 'group:team')).toBe(true)
  await page.bringToFront()
  await openPlayer(page, 'untitled worker video')
  await expectPlaying(page)
  await page.evaluate(() => history.pushState({}, '', '/reel/43'))
  await expectViewerLocked(page)
})

test('the compact group survives a CSS fade that finishes without another DOM mutation', async ({ app }) => {
  const { tab, context, open } = app
  await protect(app)
  await enable(tab)
  await sourcePlayer(context, '42')
  const page = await open(site + '/groups/team')
  const video = page.locator('video')
  await expect(video).toHaveCSS('opacity', '1')
  await mountSwitcher(page, true)
  await collapseTabs(page)
  const strip = page.locator('main:not([hidden]) #strip')
  await expect(strip).toHaveCSS('opacity', '0')
  await expect(video).toHaveCSS('opacity', '1', { timeout: 1800 })
  const gate = page.locator('attention-video-gate')
  await expect(gate).toHaveCount(0)
  expect(await page.locator('body').getAttribute('data-flashed')).toBeNull()
  // A visible tab strip with no links and no accessible selection no longer
  // proves the group. Revoke on transition end, not the next feed update.
  await strip.evaluate((el) => (el.style.opacity = '1'))
  await expect(strip).toHaveCSS('opacity', '1')
  await expect(gate).toHaveCount(1, { timeout: 1800 })
  await strip.evaluate((el) => (el.style.opacity = '0'))
  await expect(gate).toHaveCount(0)
  await page.evaluate(() => document.querySelector('main [role=tab]')!.setAttribute('href', '/groups/other/'))
  await expect(gate).toHaveCount(1)
})
