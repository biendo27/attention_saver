import { resolve } from 'node:path'
import type { BrowserContext, Page } from '@playwright/test'
import { expect } from './browser'
import { attachVideo } from './facebook'
import { site } from './insights-support'

// Facebook renders a separate presentation layer above its inline video,
// then swaps to a numeric Reel in the same document while preloading the next one.
export async function sourcePlayer(context: BrowserContext, videoId?: string) {
  const body = `<style>
    .player {position:relative;width:640px;height:360px}
    video,[role=presentation]{position:absolute;inset:0;width:100%;height:100%}
    [role=dialog] {position:fixed;inset:0;background:white}
    [role=dialog] .player+div{margin-top:110vh}
  </style><title>Design Lab | Facebook</title>
  <main role="main"><h1>Design Lab</h1><a href="/groups/team/">Design Lab</a>
    <div role="feed"><div class="player" ${videoId ? 'data-video-id="' + videoId + '"' : ''}><video autoplay loop muted poster="/poster.png" src="/fixture-media?from=feed"></video>
      <div role="group" aria-label="Video player"><div role="presentation" id="surface"></div></div>
    </div></div>
  </main>`
  await context.route(site + '/**', (r) => {
    const path = new URL(r.request().url()).pathname
    if (path === '/fixture-media')
      return r.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
    if (path.endsWith('.png')) return r.fulfill({ contentType: 'image/png', body: '' })
    return r.fulfill({ contentType: 'text/html', body })
  })
}

export async function openPlayer(page: Page, variant = 'same video') {
  const worker = variant === 'worker video' || variant === 'untitled worker video'
  if (worker) {
    await page.locator('video').evaluate((v) => v.removeAttribute('src'))
    await attachVideo(page)
  }
  await page.evaluate(
    ({ variant, worker }) => {
      const surface = document.getElementById('surface')!
      if (variant === 'linked preview' || variant === 'different link') {
        const a = document.createElement('a')
        a.href = variant === 'linked preview' ? '/reel/42/' : '/reel/133/'
        const v = document.querySelector('video')!
        v.removeAttribute('poster')
        v.replaceWith(a)
        a.append(v)
      }
      surface.addEventListener('click', (event) => {
        event.preventDefault()
        const observeGate = new MutationObserver((records) => {
          if (
            records.some((r) =>
              Array.from(r.addedNodes).some((n) => n instanceof Element && n.matches('attention-video-gate')),
            )
          )
            document.body.dataset.flashed = 'true'
        })
        observeGate.observe(document.body.parentElement!, { childList: true, subtree: true })
        history.pushState({}, '', '/reel/42/')
        const main = document.querySelector('main')!
        if (variant === 'background feed')
          main.querySelector<HTMLElement>('.player')!.style.cssText = 'width:100vw;height:90vh'
        else main.hidden = true
        const origin = variant === 'different source' ? 'other' : 'team'
        const poster = variant === 'different poster' ? 'other' : 'poster'
        const clip = (id: string, source: string, image: string) =>
          '<div class="player"><video id="' +
          id +
          '" autoplay loop muted poster="/' +
          image +
          '.png" src="/fixture-media?clip=' +
          id +
          '"></video>' +
          '<h2><a href="/groups/' +
          source +
          '/">Source</a></h2></div>'
        const mount = () => {
          document.body.insertAdjacentHTML(
            'beforeend',
            '<div role="dialog"><div role="main">' +
              clip('opened', origin, poster) +
              clip('next', 'other', 'second') +
              '</div></div>',
          )
          const opened = document.getElementById('opened')!
          if (worker) opened.removeAttribute('src')
          if (variant.startsWith('untitled')) {
            // The modal can have no heading until playback starts. Each player
            // has a separate data-video-id, including the preloaded neighbor.
            document.querySelectorAll('[role=dialog] h2').forEach((h) => h.remove())
            document.getElementById('next')!.parentElement!.dataset.videoId = '43'
            if (variant === 'untitled shared ID')
              opened.closest<HTMLElement>('[role=main]')!.dataset.videoId = '42'
            else if (variant === 'untitled delayed ID')
              window.setTimeout(() => {
                opened.parentElement!.dataset.videoId = '42'
              }, 650)
            else if (variant !== 'untitled missing target')
              opened.parentElement!.dataset.videoId = variant === 'untitled next clip' ? '43' : '42'
            if (variant === 'untitled other poster') opened.setAttribute('poster', '/other.png')
          }
          if (variant === 'different source' || variant === 'wrong player ID')
            opened.parentElement!.dataset.videoId = variant === 'wrong player ID' ? '142' : '42'
          if (variant === 'other clip ID') document.getElementById('opened')!.dataset.reelId = '152'
        }
        if (variant === 'late player') window.setTimeout(mount, 650)
        else requestAnimationFrame(mount)
      })
      if (variant === 'synthetic click') surface.click()
    },
    { variant, worker },
  )
  if (variant !== 'synthetic click') await page.locator('#surface').click()
  await expect(page).toHaveURL(site + '/reel/42/')
  const opened = page.locator('#opened')
  await expect(opened).toBeAttached()
  if (worker) await attachVideo(page, '#opened')

  return opened
}
export async function expectPlaying(page: Page) {
  const opened = page.locator('#opened')
  const guard = page.locator('attention-video-gate')
  await expect(opened).toHaveCSS('opacity', '1')
  await expect(guard).toHaveCount(0)
  await expect.poll(() => opened.evaluate((v: HTMLVideoElement) => !v.paused)).toBe(true)
  await expect(page.locator('#next')).toHaveCSS('opacity', '0')
  await expect(page.locator('body')).not.toHaveAttribute('data-flashed', 'true', { timeout: 200 })
}
export async function expectViewerLocked(page: Page) {
  await expect(page.locator('attention-video-gate').first()).toBeVisible()
  await expect(page.locator('#opened')).toHaveCSS('opacity', '0')
  await expect
    .poll(() => page.locator('#opened').evaluate((v: HTMLVideoElement) => v.muted && v.paused))
    .toBe(true)
}
