import type { Page } from '@playwright/test'
import { accessible, expect, protect, test } from './browser'
import { expectLocked, facebook, facebookPages } from './facebook'

// A worker owns the MediaSource. As on desktop Reels, neither src nor currentSrc
// identifies the video, even when it has decoded frames ready for playback.
async function attachVideo(page: Page) {
  await page.evaluate(async () => {
    const video = document.querySelector('video')!
    const bytes = await (await fetch('/fixture-media')).arrayBuffer()
    const script = `
      self.onmessage = ({ data }) => {
        const source = new MediaSource()
        source.addEventListener('sourceopen', () => {
          const buffer = source.addSourceBuffer('video/webm; codecs="vp8,opus"')
          buffer.addEventListener('update', () => source.endOfStream(), { once: true })
          buffer.appendBuffer(data)
        }, { once: true })
        self.postMessage(source.handle, [source.handle])
      }
    `
    const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
    const worker = new Worker(url)
    URL.revokeObjectURL(url)
    await new Promise<void>((resolve, reject) => {
      worker.onerror = (event) => reject(Error(event.message))
      video.onerror = () => reject(Error(video.error?.message))
      worker.onmessage = ({ data }) => {
        video.addEventListener('loadeddata', () => resolve(), { once: true })
        video.srcObject = data
      }
      worker.postMessage(bytes, [bytes])
    })
  })
  expect(
    await page
      .locator('video')
      .evaluate((v: HTMLVideoElement) => [
        v.getAttribute('src'),
        v.currentSrc,
        v.srcObject?.constructor.name,
        v.readyState >= v.HAVE_CURRENT_DATA,
      ]),
  ).toEqual([null, '', 'MediaSourceHandle', true])
}

test('a real worker-owned Reel needs its own full wait and click even on a reused player', async ({
  app,
}) => {
  test.setTimeout(255_000)
  await facebookPages(app.context)
  await app.context.route(facebook + '/reel/worker/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<video width="640" height="360" loop></video>',
    }),
  )
  await protect(app)
  const page = await app.open(facebook + '/reel/worker/')
  const ui = await accessible(page)
  await expectLocked(page)
  await attachVideo(page)
  await expectLocked(page)
  await expect.poll(ui.seconds).toBeLessThanOrEqual(177)
  const start = Date.now()
  await attachVideo(page)
  await expectLocked(page)
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(179)
  await expect.poll(ui.seconds).toBeLessThanOrEqual(178)
  await expect.poll(ui.names, { timeout: 205000, intervals: [1000] }).toContain('Watch this video')
  const elapsed = Date.now() - start
  expect(elapsed).toBeGreaterThanOrEqual(180_000)
  console.log('New MediaSourceHandle required', elapsed, 'ms before the manual unlock')
  await expectLocked(page)
  await ui.click('Watch this video')
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await expect
    .poll(() =>
      page
        .locator('video')
        .evaluate(
          (v: HTMLVideoElement) =>
            !v.paused && !v.muted && v.currentTime > 0 && getComputedStyle(v).opacity === '1',
        ),
    )
    .toBe(true)
  await attachVideo(page)
  await expectLocked(page)
  await expect.poll(ui.seconds).toBeGreaterThanOrEqual(179)
  await page.evaluate(() => {
    document.querySelector('video')!.srcObject = new MediaStream()
  })
  await expect.poll(ui.seconds).toBe(180)
  await expect(page.locator('video')).toHaveCSS('opacity', '1')
})
