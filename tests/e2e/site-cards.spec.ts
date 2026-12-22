import type { CDPSession, Page } from '@playwright/test'
import { feedBounds, openSettings, accessible, button, expect, permission, setGoal, test } from './browser'
import { rules } from '../../src/feeds/catalog'
import { fixtures } from '../feeds/fixtures'

const goal = 'Write the outline'

// Track the visible host and toolbar clearance on each frame.
function watchPaint() {
  const frames: string[] = []
  const resizeErrors: string[] = []
  Object.assign(window, { framesSeen: frames, resizeErrors })
  window.addEventListener('error', (event) => {
    if (event.message.includes('ResizeObserver')) resizeErrors.push(event.message)
  })
  function tick() {
    const el = document.querySelector('attention-feed')
    const rect = el?.getBoundingClientRect()
    const css = el && getComputedStyle(el)
    const frame =
      rect && rect.height && css?.visibility === 'visible' && Number(css.opacity)
        ? [rect.x, rect.y + parseFloat(css.paddingTop), rect.width, rect.height].map(Math.round).join(',')
        : ''
    if (frame !== frames.at(-1)) frames.push(frame)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

function shell(feed: string) {
  return `<!doctype html>
  <style>
    body { margin:0; min-height:1600px }
    #bar { position:fixed; top:0; left:0; right:0; height:78px; background:white; z-index:5 }
    #column { width:min(86%,680px); margin:auto }
    #column.ready { width:min(100%,720px) }
    @media(max-width:800px) { #bar { height:62px } }
  </style>
  <div id="bar" role="banner"><button>Site menu</button></div>
  <div id="column"></div>
  <template>${feed}</template>
  <script>
    const render = () => document.querySelector('#column').replaceChildren(document.querySelector('template').content.cloneNode(true))
    setTimeout(render, 35)
    setTimeout(render, 140)
    setTimeout(() => document.querySelector('#column').className = 'ready', 250)
  </script>`
}

async function geometry(page: Page) {
  return page.evaluate(() => {
    const el = document.querySelector('attention-feed')!
    const r = el.getBoundingClientRect()
    const top = r.top + parseFloat(getComputedStyle(el).paddingTop)
    const bar = document.getElementById('bar')!.getBoundingClientRect()
    return {
      gap: Math.round(top - bar.bottom),
      clear: document.elementFromPoint(r.x + r.width / 2, (top + Math.min(r.bottom, innerHeight)) / 2) === el,
      fits: document.documentElement.scrollWidth <= innerWidth && r.left >= 0 && r.right <= innerWidth,
    }
  })
}

async function placementError(page: Page, session: CDPSession) {
  const card = await feedBounds(session)
  const { x, top } = await page.evaluate(() => ({
    x: document.documentElement.clientWidth / 2,
    top: document.getElementById('bar')!.getBoundingClientRect().bottom + 16,
  }))
  return Math.max(Math.abs(card.x - x), Math.abs(card.top - top))
}

test('all 12 feed cards settle once, clear changing headers and detach on SPA navigation', async ({
  app,
}) => {
  test.setTimeout(125_000)
  const { tab, context } = app
  await setGoal(tab, goal)
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  let markup = ''
  await context.route(/^https?:/, (route) => route.fulfill({ contentType: 'text/html', body: markup }))
  const page = await context.newPage()
  await page.addInitScript(watchPaint)
  const ui = await accessible(page)
  const card = page.locator('attention-feed')
  const clear = { gap: 0, clear: true, fits: true }
  const checked: string[] = []
  for (const site of rules) {
    await test.step(site.name, async () => {
      const control = tab.getByRole('switch', { name: site.name, exact: true })
      await permission(control)
      await expect(control).toBeChecked()
      const area = site.regions.find((r) => r.replace && r.defaultOn)!
      const [path, feed] = fixtures[site.id][area.id]
      markup = shell(feed)
      await page.bringToFront()
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto('https://' + site.hosts[0] + path)
      await expect(page.locator('#column.ready #hit')).toBeAttached()
      await expect(page.locator('#hit')).toBeHidden()
      await expect(card).toBeVisible()
      await expect.poll(ui.names).toContain('Back to work')
      await page.waitForTimeout(210)
      const frames = await page.evaluate(() => (window as Window & { framesSeen?: string[] }).framesSeen!)
      const initial = await geometry(page)
      console.log('Feed placement', site.id, JSON.stringify({ frames, initial }))
      expect(frames.slice(frames.findIndex(Boolean)), site.name).toHaveLength(1)
      expect(initial, site.name).toEqual(clear)
      await expect(card).toHaveCount(1)
      await expect(button(page, 'Site menu')).toBeVisible()
      await page.setViewportSize({ width: 1600, height: 1000 })
      for (const margin of ['0 0 0 240px', '0 240px 0 0', '']) {
        await test.step('Center card with column margin ' + (margin || 'auto'), async () => {
          await page.locator('#column').evaluate((column, margin) => {
            column.style.width = margin ? 'auto' : ''
            column.style.margin = margin
          }, margin)
          await expect.poll(() => placementError(page, ui.session)).toBeLessThanOrEqual(2)
        })
      }
      await page.setViewportSize({ width: 1440, height: 900 })
      // The header changes without a window resize, then switches at a breakpoint.
      await page.locator('#bar').evaluate((e) => (e.style.height = '105px'))
      await expect.poll(() => geometry(page)).toEqual(clear)
      await page.locator('#bar').evaluate((e) => e.style.removeProperty('height'))
      for (const width of [768, 375]) {
        await page.setViewportSize({ width, height: 850 })
        await expect.poll(() => geometry(page)).toEqual(clear)
        await expect.poll(() => placementError(page, ui.session)).toBeLessThanOrEqual(2)
        for (const p of [await ui.point(goal, 'heading'), await ui.point('Back to work')]) {
          expect(
            await page.evaluate(
              ({ x, y }) => document.elementFromPoint(x, y) === document.querySelector('attention-feed'),
              p,
            ),
            site.name,
          ).toBe(true)
        }
      }
      // Native top spacing already clears the fixed bar. Avoid double padding.
      await page.evaluate(() => {
        document.body.style.paddingTop = '88px'
        document.getElementById('bar')!.style.height = '88px'
      })
      await expect.poll(() => geometry(page)).toEqual(clear)
      await expect.poll(() => placementError(page, ui.session)).toBeLessThanOrEqual(2)
      await page.evaluate(() => history.pushState(null, '', '/attention-test/individual/post/'))
      await expect(card).toHaveCount(0)
      await expect
        .poll(() => page.locator('#hit').evaluate((n) => getComputedStyle(n).display))
        .not.toBe('none')
      await page.evaluate((p) => history.pushState(null, '', p), path)
      await expect(card).toBeVisible()
      expect(await geometry(page)).toEqual(clear)
      expect(
        await page.evaluate(() => (window as Window & { resizeErrors?: string[] }).resizeErrors),
      ).toEqual([])
      checked.push(site.id)
    })
  }
  expect(checked).toHaveLength(12)
  await ui.session.detach()
})

test('Substack and Threads hide server content while scripts load and paint only on the final column', async ({
  app: { tab, context },
}) => {
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  const page = await context.newPage()
  await page.addInitScript(watchPaint)
  for (const [id, name, origin, delay] of [
    ['substack', 'Substack', 'https://substack.com', 60],
    ['threads', 'Threads', 'https://www.threads.com', 275],
  ] as const) {
    const control = tab.getByRole('switch', { name, exact: true })
    await permission(control)
    await expect(control).toBeChecked()
    const [path, feed] = fixtures[id].main
    await page.route(origin + '/**', async (route) => {
      if (route.request().resourceType() === 'script') {
        // Let readyState become interactive while a deferred script is still loading.
        await new Promise((resolve) => setTimeout(resolve, 900))
        return route.fulfill({
          contentType: 'text/javascript',
          body: `window.addEventListener('load', () => setTimeout(() => {
            const column = document.querySelector('#column')
            column.innerHTML = ${JSON.stringify(feed)}
            column.className = 'ready'
          }, ${delay}))`,
        })
      }
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><script defer src="/boot.js"></script><div id="column">${feed}</div>`,
      })
    })
    await page.bringToFront()
    await page.goto(origin + path, { waitUntil: 'commit' })
    await expect(page.locator('#hit')).toBeAttached()
    await expect(page.locator('#hit')).toBeHidden()
    await expect(page.locator('#column.ready attention-feed')).toBeVisible()
    await page.waitForTimeout(210)
    const frames = await page.evaluate(() => (window as Window & { framesSeen?: string[] }).framesSeen!)
    console.log('Deferred column', id, JSON.stringify(frames))
    expect(frames).toHaveLength(2)
    expect(frames[0]).toBe('')
    await expect(page.locator('#hit')).toBeHidden()
  }
})
