import { resolve } from 'node:path'
import { bundle, expect, protect, test } from './browser'
import { expectLocked } from './facebook'

test('inserting an inline player leaves Facebook’s preloaded background in the page world', async ({
  app,
}) => {
  await protect(app)
  const image = 'https://static.xx.fbcdn.net/player.webp'
  await app.context.route(image, (route) =>
    route.fulfill({ path: resolve(bundle, 'photos/lake.webp'), contentType: 'image/webp' }),
  )
  await app.context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><link rel="preload" as="image" href="${image}"><main></main>`,
    }),
  )
  const page = await app.context.newPage()
  const session = await app.context.newCDPSession(page)
  const warnings: string[] = []
  session.on('Log.entryAdded', ({ entry }) => {
    if (entry.text.includes('cross-world-for-csp'))
      warnings.push(JSON.stringify({ text: entry.text, frames: entry.stackTrace?.callFrames }))
  })
  await session.send('Log.enable')
  await page.goto('https://web.facebook.com/')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-attention-guard'))
  await page.evaluate((url) => {
    const main = document.querySelector('main')!
    main.style.backgroundImage = 'url(' + url + ')'
    main.insertAdjacentHTML('beforeend', '<video width="360" height="180"></video>')
  }, image)
  await page.waitForFunction(() => document.querySelector('attention-video-gate') !== null)
  const gate = page.locator('attention-video-gate')
  await expectLocked(page)
  expect(await gate.boundingBox()).toEqual(await page.locator('video').boundingBox())
  await expect(page.locator('main')).toHaveCSS('background-image', `url("${image}")`)
  expect(warnings).toEqual([])
})
