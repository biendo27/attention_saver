import type { BrowserContext, Page } from '@playwright/test'
import { resolve } from 'node:path'
import { expect, protect, test } from './browser'
import { expectPlaying, expectViewerLocked, sourcePlayer, openPlayer } from './facebook-player'
import { enable, ledger, rule, save, site } from './insights-support'

function player(id: number) {
  return `<div style="position:relative" data-video-id="${id}">
    <video id="${id === 42 ? 'opened' : 'next'}" width="640" height="360" autoplay muted loop
      poster="/${id}.png" src="/fixture-media?id=${id}"></video>
  </div>`
}

async function clips(context: BrowserContext, content: string) {
  await context.route(site + '/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/fixture-media')
      return route.fulfill({ path: resolve('tests/e2e/assets/player.webm'), contentType: 'video/webm' })
    if (path.endsWith('.png')) return route.fulfill({ contentType: 'image/png', body: '' })
    return route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><title>Facebook</title><main role="main">${content}</main>`,
    })
  })
}

async function expectNeighborLocked(page: Page) {
  await expect(page.locator('#next')).toHaveCSS('opacity', '0')
  await expect
    .poll(() => page.locator('#next').evaluate((v: HTMLVideoElement) => v.paused && v.muted))
    .toBe(true)
}

for (const [path, source, scope] of [
  ['/reel/42/', '/studio/', 'profile:studio'],
  ['/watch/?v=42', '/profile.php?id=1234', 'profile:1234'],
]) {
  test('a direct Facebook ' + path + ' allows only the verified player', async ({ app }) => {
    const { tab, context, open } = app
    await protect(app)
    const { settings } = await enable(tab)
    await save(tab, { ...settings, rules: [...settings.rules, { ...rule, id: 'studio', value: scope }] })
    await clips(
      context,
      `
      <article><h2><a href="${source}">Design Lab</a></h2>${player(42)}</article>
      <article style="margin-top:110vh"><h2><a href="/other/">Other</a></h2>${player(43)}</article>`,
    )
    const page = await open(site + path)
    await expectPlaying(page)
    await expectNeighborLocked(page)
    await expect
      .poll(async () =>
        (await ledger(tab)).segments.some((s) => s.page.scope === scope && s.decision.group === 'valuable'),
      )
      .toBe(true)

    if (path.startsWith('/reel')) {
      await tab.evaluate(() => chrome.action.openPopup())
      await expect
        .poll(() =>
          tab.evaluate(
            () =>
              chrome.extension
                .getViews({ type: 'popup' })[0]
                ?.document.querySelector('.quick-rule .source-title')?.textContent,
          ),
        )
        .toBe('Design Lab')
      await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
      await page.bringToFront()
      await page.evaluate(() => {
        history.pushState({}, '', '/reel/43/')
        document.querySelector('#next')!.scrollIntoView()
      })
    } else {
      // A recycled player can change its file or artwork before Facebook updates the ID or heading.
      await page.locator('#opened').evaluate((v: HTMLVideoElement) => {
        v.src = '/fixture-media?id=99'
      })
      await expectViewerLocked(page)
      await page.reload()
      await expectPlaying(page)
      await page.locator('#opened').evaluate((v: HTMLVideoElement) => {
        v.poster = '/replacement.png'
      })
    }
    await expectViewerLocked(page)
    await expectNeighborLocked(page)
  })
}

test('a Valuable group permits only its matching Feed clip and loses access on conflicting evidence', async ({
  app,
}) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  await save(tab, {
    ...settings,
    rules: settings.rules.map((r) => (r.id === 'facebook.com' ? { ...r, feed: 'off' } : r)),
  })
  await clips(
    context,
    `<div role="dialog" hidden><video></video></div><div role="feed" style="display:flex;gap:24px">
    <article><h3><a href="/groups/team/">Design Lab</a></h3><a href="/watch/?v=42">2 h</a>${player(42)}</article>
    <article><h3><a href="/other/">Other</a></h3><a href="/other/videos/43/">3 h</a>${player(43)}</article>
  </div>`,
  )
  const page = await open(site + '/')
  const post = page.getByRole('article').first()
  const video = post.locator('video')
  // Equal visible areas are deliberately ambiguous. Resizing one player
  // makes the other dominant without removing its neighbor.
  await expectNeighborLocked(page)
  await expect(post.locator('attention-video-gate')).toBeVisible()
  await page.locator('#next').evaluate((v) => {
    v.style.width = '320px'
  })
  await expect(video).toHaveCSS('opacity', '1')
  await expect(post.locator('attention-video-gate')).toHaveCount(0)
  await video.evaluate((v: HTMLVideoElement) => v.play())
  await expect(video).toHaveJSProperty('paused', false)
  await expect
    .poll(
      async () =>
        (await ledger(tab)).segments.some((s) => s.page.scope === 'group:team' && s.media === 'playing'),
      { timeout: 15000 },
    )
    .toBe(true)
  await expectNeighborLocked(page)
  await post.getByRole('link', { name: '2 h' }).evaluate((a) => a.setAttribute('href', '/watch/?v=43'))
  await expect(post.locator('attention-video-gate')).toBeVisible()
  await expect(video).toHaveCSS('opacity', '0')
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused && v.muted)).toBe(true)
  await expectNeighborLocked(page)
})

test('a reused heading needs a fresh owner permalink when the Reel changes', async ({ app }) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  await save(tab, {
    ...settings,
    rules: [...settings.rules, { ...rule, id: 'studio', value: 'profile:studio' }],
  })
  await clips(
    context,
    `<article><h2><a href="/studio">Studio</a></h2>${player(42)}</article>
    <article hidden>${player(43)}</article>`,
  )
  const page = await open(site + '/reel/42')
  await expectPlaying(page)
  await page.locator('#opened').evaluate((v: HTMLVideoElement) => {
    history.pushState({}, '', '/reel/44')
    v.parentElement!.setAttribute('data-video-id', '44')
    v.src = '/fixture-media?id=44'
  })
  await expectViewerLocked(page)
  await page
    .locator('article')
    .first()
    .evaluate((post) => {
      const link = document.createElement('a')
      link.href = '/studio/videos/44/'
      link.textContent = 'Today'
      post.append(link)
    })
  await expectPlaying(page)
  await expect
    .poll(async () =>
      (await ledger(tab)).segments.some((s) => s.page.clip === '44' && s.decision.group === 'valuable'),
    )
    .toBe(true)
})

test('a new verified Reel uses its own rule after an earlier in-page handoff', async ({ app }) => {
  const { tab, context, open } = app
  await protect(app)
  const { settings } = await enable(tab)
  await save(tab, {
    ...settings,
    rules: [...settings.rules, { ...rule, id: 'studio', value: 'profile:studio' }],
  })
  await sourcePlayer(context, '42')
  const page = await open(site + '/groups/team/')
  await expect(page.locator('#surface')).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-attention-guard', '')
  await openPlayer(page)
  await expectPlaying(page)
  await page.evaluate(() => {
    const next = document.querySelector<HTMLElement>('#next')!
    next.parentElement!.setAttribute('data-video-id', '43')
    next.parentElement!.querySelector('a')!.setAttribute('href', '/studio')
    document.getElementById('opened')!.parentElement!.hidden = true
    next.parentElement!.style.marginTop = '0'
    history.pushState({}, '', '/reel/43/')
  })
  await expect(page.locator('#next')).toHaveCSS('opacity', '1')
  await expect
    .poll(async () =>
      (await ledger(tab)).segments.some((s) => s.page.clip === '43' && s.page.scope === 'profile:studio'),
    )
    .toBe(true)
})
