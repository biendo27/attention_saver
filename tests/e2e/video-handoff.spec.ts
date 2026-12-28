import { test, expect, protect } from './browser'
import { attachVideo } from './facebook'
import { enable, ledger, site, save, status } from './insights-support'
import { openPlayer, sourcePlayer, expectPlaying, expectViewerLocked } from './facebook-player'

const allowed = [
  'same video',
  'linked preview',
  'reused player',
  'revoked rule',
  'late player',
  'background feed',
  'heading change',
  'worker video',
  'untitled worker video',
  'untitled delayed ID',
  'untitled slow dialog',
  'untitled slow policy',
  'untitled fading dialog',
  'untitled late posters',
  'untitled preloaded neighbor',
]
const blocked = [
  'different source',
  'different poster',
  'synthetic click',
  'different link',
  'exact block',
  'other clip ID',
  'wrong player ID',
  'untitled missing origin',
  'untitled missing target',
  'untitled other poster',
  'untitled next clip',
  'untitled wrong origin',
  'untitled shared ID',
  'untitled canceled dialog',
  'untitled expired dialog',
  'untitled late wrong origin',
  'untitled ID alone',
]

for (const variant of [...allowed, ...blocked]) {
  test('a Facebook player checks the ' + variant, async ({ app }) => {
    const { tab, context, open } = app
    await protect(app)
    const { settings } = await enable(tab)
    // Exercise the title carried by the click without a cached group name.
    if (variant === 'same video') await save(tab, { ...settings, rememberNames: false })
    if (variant === 'exact block')
      await save(tab, {
        ...settings,
        rules: [
          ...settings.rules,
          {
            kind: 'page',
            site: 'facebook.com',
            value: '/reel/42',
            id: 'refuse-42',
            category: null,
            feed: 'inherit',
            guard: 'on',
          },
        ],
      })
    let sourceId: string | undefined
    if (variant.startsWith('untitled') || variant === 'different source') sourceId = '42'
    if (variant === 'untitled wrong origin') sourceId = '232'
    if (variant === 'untitled missing origin') sourceId = undefined
    await sourcePlayer(context, sourceId)
    const page = await open(site + '/groups/team/')
    const guard = page.locator('attention-video-gate')
    await expect(page.locator('#surface')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            !document.documentElement.hasAttribute('data-attention-guard') &&
            document.querySelector('video')!.readyState >= 2,
        ),
      )
      .toBe(true)

    if (variant === 'untitled slow policy') {
      // Preserve Chrome's permission decision but delay its delivery, as on
      // a cold worker. A temporary fullscreen gate can steal the player's focus.
      await context.serviceWorkers()[0].evaluate(() => {
        const contains = chrome.permissions.contains
        const ready = Date.now() + 2100
        chrome.permissions.contains = (async (query: chrome.permissions.Permissions) => {
          const value = await contains(query)
          const wait = ready - Date.now()
          if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))
          chrome.permissions.contains = contains
          return value
        }) as typeof chrome.permissions.contains
      })
    }
    const opened = await openPlayer(page, variant)
    if (blocked.includes(variant)) return expectViewerLocked(page)
    await expectPlaying(page)
    await expect
      .poll(async () =>
        (await ledger(tab)).segments.some(
          (s) => s.page.page === '/reel/42' && s.decision.group === 'valuable',
        ),
      )
      .toBe(true)
    if (variant === 'same video' || variant === 'untitled worker video') {
      expect(
        (await ledger(tab)).segments
          .filter((s) => s.page.page === '/reel/42')
          .every((s) => s.decision.group === 'valuable'),
      ).toBe(true)
      await tab.evaluate(() => chrome.action.openPopup())
      await expect
        .poll(() =>
          tab.evaluate(() => {
            const doc = chrome.extension.getViews({ type: 'popup' })[0]?.document
            return [
              doc?.querySelector('.quick-rule .source-title')?.textContent,
              doc?.querySelector('[aria-label="Allow videos"]')?.getAttribute('aria-checked'),
            ]
          }),
        )
        .toEqual(['Design Lab', 'true'])
      if (variant === 'same video') expect((await status(tab)).sourceNames).toEqual({})
      await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0]?.close())
      await page.bringToFront()
      await opened.evaluate((v: HTMLVideoElement) => {
        v.pause()
        v.muted = false
        history.replaceState({}, '', '#comments')
      })
      await page.waitForTimeout(1100)
      expect(await opened.evaluate((v: HTMLVideoElement) => [v.paused, v.muted])).toEqual([true, false])
      await expect(guard).toHaveCount(0)
      expect(JSON.stringify(await ledger(tab))).not.toMatch(/Source|Design Lab/)
      if (variant === 'untitled worker video') {
        await opened.evaluate((v) => v.parentElement!.setAttribute('data-video-id', '43'))
        return expectViewerLocked(page)
      }
    }
    if (variant === 'worker video') {
      await attachVideo(page, '#opened')
      return expectViewerLocked(page)
    }
    if (variant === 'heading change') {
      await page
        .locator('h2 a')
        .first()
        .evaluate((a) => a.setAttribute('href', '/groups/other'))
      return expectViewerLocked(page)
    }
    if (variant === 'reused player') {
      await opened.evaluate((v: HTMLVideoElement) => {
        v.src = '/fixture-media?clip=replacement'
      })
      return expectViewerLocked(page)
    }
    if (variant === 'revoked rule') {
      const { settings } = await status(tab)
      await save(tab, { ...settings, rules: settings.rules.filter((r) => r.kind !== 'scope') })
      return expectViewerLocked(page)
    }
    await page.evaluate(() => history.pushState({}, '', '/reel/43/'))
    await expectViewerLocked(page)
    await page.goBack()
    await expect(guard.first()).toBeVisible()
    await page.goBack()
    await page.evaluate(() => {
      document.querySelector('[role=dialog]')?.remove()
      document.querySelector('main')!.hidden = false
    })
    await expect(guard).toHaveCount(0)
  })
}

test('Allow videos in the toolbar keeps just the clicked clip open with measurement off', async ({ app }) => {
  const { tab, context, open } = app
  await protect(app)
  await sourcePlayer(context, '42')
  const page = await open(site + '/groups/team/')
  await expect(page.locator('attention-video-gate')).toHaveCount(1)
  await tab.evaluate(() => chrome.action.openPopup())
  const toggle = () =>
    tab.evaluate(() => {
      const doc = chrome.extension.getViews({ type: 'popup' })[0]?.document
      return doc
        ?.querySelector('.quick-rule[aria-busy="false"] [aria-label="Allow videos"]')
        ?.getAttribute('aria-checked')
    })
  await expect.poll(toggle).toBe('false')
  await tab.evaluate(() => {
    const doc = chrome.extension.getViews({ type: 'popup' })[0].document
    doc.querySelector<HTMLButtonElement>('[aria-label="Allow videos"]')!.click()
  })
  await expect.poll(toggle).toBe('true')
  await expect(page.locator('attention-video-gate')).toHaveCount(0)
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await page.bringToFront()
  await openPlayer(page, 'untitled worker video')
  await expectPlaying(page)
  await tab.evaluate(() => chrome.action.openPopup())
  await expect.poll(toggle).toBe('true')
  await expect
    .poll(() =>
      tab.evaluate(
        () =>
          chrome.extension.getViews({ type: 'popup' })[0]?.document.querySelector('.quick-rule .source-title')
            ?.textContent,
      ),
    )
    .toBe('Design Lab')
  await tab.evaluate(() => chrome.extension.getViews({ type: 'popup' })[0].close())
  await page.bringToFront()
  await page.evaluate(() => history.pushState({}, '', '/reel/43/'))
  await expectViewerLocked(page)
  expect((await status(tab)).settings.enabled).toBe(false)
  expect((await ledger(tab)).segments).toHaveLength(0)
})
