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
