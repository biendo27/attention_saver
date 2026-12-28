import type { BrowserContext, Page } from '@playwright/test'
import { resolve } from 'node:path'
import { expect } from './browser'

export const facebook = 'https://www.facebook.com'
export const player =
  '<div style="position:relative;width:640px"><video width="640" height="360" autoplay loop src="/fixture-media?id=1"></video></div>'

export function facebookPages(context: BrowserContext) {
  return context.route(facebook + '/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/fixture-media') {
      return route.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
    }
    const feed = '<div role="feed">Feed</div><div data-pagelet="Stories">Stories</div>'
    const shell = '<nav><a href="/reels/">Reels</a><a href="/messages/">Messenger</a></nav><main>Post</main>'
    return route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><html><title>Test player</title><body>' +
        shell +
        (path === '/' ? feed : player) +
        '</body></html>',
    })
  })
}

export async function expectLocked(page: Page) {
  await expect(page.locator('attention-video-gate').first()).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('video')
        .first()
        .evaluate((v: HTMLVideoElement) => [v.paused, v.muted, getComputedStyle(v).opacity]),
    )
    .toEqual([true, true, '0'])
}

// A worker owns the MediaSource. As on desktop Reels, neither src nor currentSrc
// identifies the video, even when it has decoded frames ready for playback.
export async function attachVideo(page: Page, selector = 'video') {
  await page.evaluate(async (selector) => {
    const video = document.querySelector<HTMLVideoElement>(selector)!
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
  }, selector)
  expect(
    await page
      .locator(selector)
      .evaluate((v: HTMLVideoElement) => [
        v.getAttribute('src'),
        v.currentSrc,
        v.srcObject?.constructor.name,
        v.readyState >= v.HAVE_CURRENT_DATA,
      ]),
  ).toEqual([null, '', 'MediaSourceHandle', true])
}
