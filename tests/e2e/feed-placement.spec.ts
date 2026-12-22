import { resolve } from 'node:path'
import type { BrowserContext } from '@playwright/test'
import {
  openSettings,
  accessible,
  button,
  bundle,
  capture,
  feedBounds,
  expect,
  permission,
  protect,
  setGoal,
  test,
} from './browser'

async function preloadedFacebook(context: BrowserContext, feed = '') {
  const image = 'https://static.xx.fbcdn.net/cover.webp'
  await context.route(image, (route) =>
    route.fulfill({ path: resolve(bundle, 'photos/lake.webp'), contentType: 'image/webp' }),
  )
  await context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><link rel="preload" as="image" href="${image}"><main>Composer${feed}</main>`,
    }),
  )
  const page = await context.newPage()
  const session = await context.newCDPSession(page)
  const warnings: string[] = []
  session.on('Log.entryAdded', ({ entry }) => {
    if (entry.text.includes('cross-world-for-csp'))
      warnings.push(JSON.stringify({ text: entry.text, frames: entry.stackTrace?.callFrames }))
  })
  await session.send('Log.enable')
  // A failed visibility probe makes Playwright snapshot the accessibility tree,
  // forcing layout in its isolated world before the page can use the preload.
  // Wait for insertion in the page's own world without reading styles.
  async function expectReuse() {
    await page.waitForFunction(() => document.querySelector('attention-feed') !== null)
    await expect(page.locator('attention-feed')).toBeVisible()
    await expect(page.locator('[role=feed]')).toBeHidden()
    await expect(page.locator('main')).toHaveCSS('background-image', `url("${image}")`)
    expect(warnings).toEqual([])
  }
  return { page, image, expectReuse }
}

test('Facebook can reuse its preloaded background before the extension measures the feed', async ({
  app,
}) => {
  await protect(app)
  const { page, image, expectReuse } = await preloadedFacebook(app.context)
  await page.goto('https://web.facebook.com/?_rdc=1&_rdr#')
  const main = page.locator('main')
  // Make the image and feed available in the same turn, before the next paint.
  await main.evaluate((node, url) => {
    node.style.backgroundImage = 'url(' + url + ')'
    node.insertAdjacentHTML('beforeend', '<div role="feed">Feed</div>')
    window.dispatchEvent(new Event('pageshow'))
  }, image)
  await expectReuse()
})

test('Facebook can apply a preloaded background during its own resize callback', async ({ app }) => {
  await protect(app)
  const { page, image, expectReuse } = await preloadedFacebook(app.context, '<div role="feed">Feed</div>')
  // Register before the extension. When the home filter hides the feed, the
  // page can invalidate styles in the same resize delivery as the extension.
  await page.addInitScript((url) => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.height !== 0) return
      observer.disconnect()
      document.querySelector('main')!.style.backgroundImage = 'url(' + url + ')'
    })
    document.addEventListener('DOMContentLoaded', () =>
      observer.observe(document.querySelector('[role=feed]')!),
    )
  }, image)
  await page.goto('https://web.facebook.com/messages/')
  await expect(page.locator('[role=feed]')).toBeVisible()
  await page.evaluate(() => {
    history.pushState(null, '', '/?_rdc=1&_rdr#')
    window.dispatchEvent(new Event('pageshow'))
  })
  await expectReuse()
})

test('Facebook can consume a preload while a new toolbar changes card clearance', async ({ app }) => {
  await protect(app)
  const { page, image, expectReuse } = await preloadedFacebook(app.context, '<div role="feed">Feed</div>')
  await page.goto('https://web.facebook.com/')
  await page.waitForFunction(() => document.querySelector('attention-feed') !== null)
  await page.evaluate((url) => {
    const bar = document.createElement('header')
    bar.style.cssText = 'position:fixed;inset:0 0 auto;height:88px'
    document.body.prepend(bar)
    // The page applies its stylesheet after the extension schedules the
    // toolbar check but before the browser has consumed the background.
    requestAnimationFrame(() => {
      document.querySelector('main')!.style.backgroundImage = 'url(' + url + ')'
    })
  }, image)
  await page.waitForFunction(() => !!document.querySelector<HTMLElement>('attention-feed')?.style.paddingTop)
  await expectReuse()
})

// Recreate the desktop home column without any account contents. Facebook
// can replace the provisional feed and then finish sizing the composer.
const facebookHome = `<!doctype html>
<style>
body{margin:0;background:#f0f2f5}
header{height:56px;background:white}
main{margin:16px auto;max-width:680px}
#column{width:88%}
#composer{height:0;background:white}
#column.final{width:100%}
.final #composer{height:62px}
</style>
<header></header>
<main role="main">
 <div id="column"><div role="feed">Preparing feed</div></div>
</main>
<script>
const samples = window.samples = []
const t0 = performance.now()
function sample(t) {
  const el = document.querySelector('attention-feed')
  const style = el && getComputedStyle(el)
  const r = el?.getBoundingClientRect()
  const visible = r?.height > 0 && style.visibility === 'visible' && Number(style.opacity) > 0
  const frame = visible ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(',') : null
  if (samples.at(-1)?.frame !== frame) samples.push({ms: Math.max(0,Math.round(t-t0)), frame})
  if (t-t0 < 3500) requestAnimationFrame(sample)
}
requestAnimationFrame(sample)
setTimeout(() => {
  document.querySelector('#column').outerHTML =
    '<div id="column"><div id="composer"></div><div class="x1hc1fzr x1unhpq9 x6o7n8i">Feed</div></div>'
}, 100)
setTimeout(() => {
  document.querySelector('#composer').style.height='34px'
}, 215)
setTimeout(() => {
  document.querySelector('#composer').removeAttribute('style')
  document.querySelector('#column').className='final'
}, 335)
</script>`

test('a staged Facebook home load paints one finished card without flashing or shifting', async ({ app }) => {
  await setGoal(app.tab, 'Write the project proposal')
  await protect(app)
  await app.context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: facebookHome }),
  )
  const page = await app.open('https://web.facebook.com/')
  const ui = await accessible(page)
  const card = page.locator('attention-feed')
  const feed = page.getByText('Feed', { exact: true })
  await expect(feed).toBeAttached()
  await expect(feed).toBeHidden()
  await expect(page.locator('#column.final')).toBeAttached()
  await expect(card).toBeVisible()
  await expect.poll(ui.names).toContain('Back to work')
  // Cover the next placement check as well as the initial appear frame.
  await page.waitForTimeout(460)
  const samples = await page.evaluate(
    () => (window as Window & { samples?: { ms: number; frame: string | null }[] }).samples!,
  )
  const first = samples.findIndex((s) => s.frame)
  console.log('Facebook card paint', JSON.stringify(samples))
  expect(first).toBeGreaterThanOrEqual(0)
  expect(samples.slice(first)).toHaveLength(1)
  expect(samples[first].ms).toBeLessThan(1800)
  await expect(card).toHaveCount(1)
  const bounds = await card.boundingBox()
  const composer = await page.locator('#composer').boundingBox()
  expect(bounds!.y).toBeGreaterThanOrEqual(composer!.y + composer!.height)
  expect(bounds!.width).toBe(680)
  await ui.session.detach()
  await page.evaluate(() => history.pushState(null, '', '/messages/'))
  await expect(card).toHaveCount(0)
  await expect(feed).toBeVisible()
})

test('a busy placeholder can stay still for longer than the initial layout check', async ({ app }) => {
  await setGoal(app.tab, 'Finish the first chapter')
  await protect(app)
  const delayed = facebookHome
    .replace('id="column"', 'id="column" aria-busy="true"')
    .replace('}, 100)', '}, 460)')
    .replace('}, 215)', '}, 545)')
    .replace('}, 335)', '}, 630)')
  await app.context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: delayed }),
  )
  const page = await app.open('https://web.facebook.com/')
  await expect(page.locator('#column.final')).toBeAttached()
  await expect(page.locator('attention-feed')).toBeVisible()
  const samples = await page.evaluate(async () => {
    await new Promise(requestAnimationFrame)
    return (window as Window & { samples?: { ms: number; frame: string | null }[] }).samples!
  })
  console.log('Delayed Facebook card paint', JSON.stringify(samples))
  expect(samples.filter((s) => s.frame)).toHaveLength(1)
  // Some sites forget to remove aria-busy. The work action must stay reachable.
  await page.locator('#column').evaluate((column) => {
    column.outerHTML = '<div aria-busy="true"><div role="feed">Loading</div></div>'
  })
  await expect(page.locator('attention-feed')).toBeVisible({ timeout: 2400 })
})

const youtubeHome = `<!doctype html>
<style>
body{margin:0}
ytd-app{display:block;--ytd-toolbar-height:56px}
#masthead-container,#frosted-glass{position:fixed;inset:0 0 auto;height:var(--ytd-toolbar-height);z-index:2020}
#frosted-glass{height:calc(2 * var(--ytd-toolbar-height));z-index:2018;background:#ffffffe6;backdrop-filter:blur(48px)}
#masthead-container{display:grid;place-items:center}
input{width:min(90%,600px);padding:10px 16px;border-radius:24px;border:1px solid #ccc;font:16px sans-serif}
ytd-page-manager{display:flex;margin:var(--ytd-toolbar-height) 0 0 240px}
@media (max-width:800px){ytd-page-manager{margin-left:0}ytd-app{--ytd-toolbar-height:64px}}
</style>
<ytd-app><div>
 <div id="frosted-glass" class="ytd-app"></div>
 <div id="masthead-container"><input type="search" placeholder="Search" aria-label="Search"></div>
 <ytd-page-manager><ytd-browse role="main">Home recommendations</ytd-browse></ytd-page-manager>
</div></ytd-app>`

test('YouTube clears just the glass over the feed card and restores it on navigation', async ({ app }) => {
  const { tab, context, open } = app
  await setGoal(tab, 'Mental Models')
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  const control = tab.getByRole('switch', { name: 'YouTube', exact: true })
  await permission(control)
  await expect(control).toBeChecked()
  await context.route('https://www.youtube.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: youtubeHome }),
  )
  const page = await open('https://www.youtube.com/')
  const ui = await accessible(page)
  const card = page.locator('attention-feed')
  await expect(card).toBeVisible()
  const layout = () =>
    page.evaluate(() => {
      const bar = document.getElementById('masthead-container')!.getBoundingClientRect()
      const glass = document.getElementById('frosted-glass')!.getBoundingClientRect()
      const host = document.querySelector('attention-feed')
      const rect = host?.getBoundingClientRect()
      return {
        toolbar: bar.bottom,
        glass: glass.bottom,
        cardTop: rect?.top,
        clear:
          !!rect &&
          document.elementFromPoint(document.documentElement.clientWidth / 2, bar.bottom + 32) === host,
      }
    })
  for (const width of [2159, 1440, 1024, 768, 375]) {
    const height = width === 2159 ? 1419 : 850
    await page.setViewportSize({ width, height })
    const h = width > 800 ? 56 : 64
    await expect
      .poll(async () => {
        const b = await feedBounds(ui.session)
        const middle = await page.evaluate(() => document.documentElement.clientWidth / 2)
        return Math.max(Math.abs(b.x - middle), Math.abs(b.top - (h + 16)))
      })
      .toBeLessThanOrEqual(1)
    const b = await feedBounds(ui.session)
    expect(b.left).toBeGreaterThanOrEqual(width > 800 ? 240 : 0)
    expect(b.right).toBeLessThanOrEqual(width)
    console.log('YouTube center X and top', width, b.x, b.top)
    const actual = await layout()
    console.log('YouTube header', width, JSON.stringify(actual))
    expect(actual).toEqual({ toolbar: h, glass: h, cardTop: h, clear: true })
    if (width === 1440) await capture(page, 'youtube')
    if (width === 2159) await capture(page, 'youtube-wide')
    if (width === 1440) {
      await expect(page.getByRole('searchbox')).toBeFocused()
      await page.keyboard.press('Alt+q')
      expect(await ui.names()).not.toContain('Next quote')
      await page.mouse.click(300, 320)
      await page.keyboard.press('Alt+q')
      await expect.poll(ui.names).toContain('Next quote')
      expect((await feedBounds(ui.session)).top).toBe(b.top)
      await capture(page, 'youtube-tools')
      await page.mouse.click(300, 320)
      await expect.poll(ui.names).not.toContain('Next quote')
    }
    await page.getByRole('searchbox').fill('study')
    await expect(page.getByRole('searchbox')).toHaveValue('study')
  }
  await ui.session.detach()
  await page.evaluate(() => history.pushState(null, '', '/watch?v=1'))
  await expect(card).toHaveCount(0)
  expect((await layout()).glass).toBe(128)
  await page.evaluate(() => history.pushState(null, '', '/'))
  await expect(card).toBeVisible()
  expect((await layout()).clear).toBe(true)
  await tab.bringToFront()
  await control.click()
  await expect(card).toHaveCount(0)
  expect((await layout()).glass).toBe(128)
})

test('late stacked toolbars, natural margins and scrolling do not hide or push down the card', async ({
  app,
}) => {
  await protect(app)
  await app.context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
      <style>
        body{margin:0;min-height:2000px;padding-top:56px}
        header,nav{position:fixed;inset:0 0 auto;height:56px;background:white;z-index:3}
        nav{top:90px;height:34px}
        main{width:min(100%,680px);margin:auto}
      </style>
      <header>Search</header>
      <main><div role="feed">Original</div></main>`,
    }),
  )
  const page = await app.open('https://web.facebook.com/')
  const card = page.locator('attention-feed')
  await expect(card).toBeVisible()
  const padding = () => card.evaluate((el) => parseFloat(getComputedStyle(el).paddingTop))
  expect(await padding()).toBe(0)
  // The tray can appear before the header grows to meet it.
  await page.evaluate(() => document.body.prepend(document.createElement('nav')))
  await expect.poll(padding).toBe(68)
  await page.locator('nav').evaluate((el) => el.remove())
  await expect.poll(padding).toBe(0)
  await page.locator('header').evaluate((el) => (el.style.height = '90px'))
  await expect.poll(padding).toBe(34)
  await page.evaluate(() => document.body.prepend(document.createElement('nav')))
  await expect.poll(padding).toBe(68)
  await page.evaluate(() => window.scrollTo(0, 260))
  await page.setViewportSize({ width: 720, height: 850 })
  await page.waitForTimeout(140)
  expect(await padding()).toBe(68)
  await page.evaluate(() => {
    scrollTo(0, 0)
    document.querySelector('nav')!.remove()
    document.querySelector('header')!.remove()
    const dialog = document.createElement('div')
    dialog.style.cssText = 'position:fixed;inset:0;background:white;z-index:5'
    document.body.prepend(dialog)
  })
  await expect.poll(padding).toBe(0)
  await expect(card).toHaveCount(1)
})

test('the Hacker News card stays centered when its desktop table overflows the viewport', async ({ app }) => {
  const { tab, context, open } = app
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  const control = tab.getByRole('switch', { name: 'Hacker News', exact: true })
  await permission(control)
  await expect(control).toBeChecked()
  await context.route('https://news.ycombinator.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html>
      <style>
        body{margin:8px}
        #hnmain{width:85%;min-width:796px;border-spacing:0}
        td{padding:0}
        @media(max-width:750px){body{margin:0}#hnmain{width:100%;min-width:0}}
      </style>
      <center><table id="hnmain">
        <tr><td>Header</td></tr>
        <tr><td id="bigbox"><table class="itemlist" id="news"><tr><td>Feed</td></tr></table></td></tr>
      </table></center>`,
    }),
  )
  const page = await open('https://news.ycombinator.com/news')
  const card = page.locator('attention-feed')
  await expect(card).toBeVisible()
  const ui = await accessible(page)
  await expect.poll(ui.names).toContain('Open Attention')
  for (const width of [1440, 820, 800, 768, 751, 750, 375]) {
    await page.setViewportSize({ width, height: 760 })
    const bounds = await card.evaluate((el) => {
      const { x, width, right } = el.getBoundingClientRect()
      return { fits: x >= 0 && right <= innerWidth, center: x + width / 2 }
    })
    expect(bounds.fits, String(width)).toBe(true)
    expect(Math.abs(bounds.center - width / 2)).toBeLessThanOrEqual(1)
    await expect
      .poll(async () => Math.abs((await feedBounds(ui.session)).x - width / 2))
      .toBeLessThanOrEqual(1)
    if (width === 768) expect((await page.locator('#hnmain').boundingBox())?.width).toBe(796)
  }
  await expect(page.locator('#news')).toBeHidden()
  await ui.session.detach()
})
