import { test, expect, protect } from './browser'
import { attachVideo } from './facebook'
import { enable, ledger, site, save, status } from './insights-support'
import { openPlayer, sourcePlayer, expectPlaying, expectViewerLocked } from './facebook-player'

for (const variant of [
  'same video',
  'different source',
  'different poster',
  'synthetic click',
  'linked preview',
  'different link',
  'reused player',
  'revoked rule',
  'exact block',
  'other clip ID',
  'late player',
  'background feed',
  'heading change',
  'worker video',
]) {
  test('a Facebook player checks the ' + variant, async ({ app }) => {
    const { tab, context, open } = app
    await protect(app)
    const { settings } = await enable(tab)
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
    await sourcePlayer(context)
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

    const opened = await openPlayer(page, variant)
    if (
      [
        'synthetic click',
        'different poster',
        'different source',
        'different link',
        'exact block',
        'other clip ID',
      ].includes(variant)
    ) {
      return expectViewerLocked(page)
    }
    await expectPlaying(page)
    await expect
      .poll(async () =>
        (await ledger(tab)).segments.some(
          (s) => s.page.page === '/reel/42' && s.decision.group === 'valuable',
        ),
      )
      .toBe(true)
    if (variant === 'same video') {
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
        .toEqual(['Source', 'true'])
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
      expect(JSON.stringify(await ledger(tab))).not.toContain('"Source"')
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
