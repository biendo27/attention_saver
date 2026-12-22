import { feedBounds, openSettings, test, expect, permission, button, state } from '../e2e/browser'
import { sites, rules } from '../../src/feeds/catalog'

// Explicit opt-in only. No credentials, interaction with external pages, or page text in reports.
test.use({ publicInternet: true })

const addresses: Record<string, string> = {
  facebook: 'www.facebook.com/',
  instagram: 'www.instagram.com/',
  youtube: 'www.youtube.com/',
  reddit: 'www.reddit.com/',
  twitter: 'x.com/home',
  linkedin: 'www.linkedin.com/feed/',
  threads: 'www.threads.com/',
  bluesky: 'bsky.app/',
  substack: 'substack.com/home',
  github: 'github.com/',
  hackernews: 'news.ycombinator.com/news',
  'abc-news-au': 'www.abc.net.au/news',
}

test('observe the real signed-out pages in a new throwaway profile', async ({ app }) => {
  const { tab, context } = app
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  for (const site of sites) {
    const control = tab.getByRole('switch', { name: site.name, exact: true })
    await permission(control)
    await expect(control).toBeChecked()
  }
  for (const [id, address] of [...Object.entries(addresses), ['facebook', 'www.facebook.com/watch/']]) {
    const probe = await context.newPage()
    await probe.addInitScript(() => {
      if (window !== window.top) return
      const sample = { paints: 0, moves: 0 }
      Object.assign(window, { attentionProbe: sample })
      let previous = ''
      function frame() {
        const card = document.querySelector('attention-feed')
        const rect = card?.getBoundingClientRect()
        const geometry =
          rect?.height && card
            ? [rect.x, rect.y + parseFloat(getComputedStyle(card).paddingTop), rect.width, rect.height]
                .map(Math.round)
                .join(',')
            : ''
        if (geometry && !previous) sample.paints++
        if (geometry && previous && previous !== geometry) sample.moves++
        previous = geometry
        if (performance.now() < 9000) requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    try {
      const response = await probe.goto('https://' + address, { waitUntil: 'commit', timeout: 10_000 })
      await probe.waitForTimeout(4100)
      if (['abc-news-au', 'substack', 'threads'].includes(id)) {
        // These server-rendered feeds stay hidden without a card until pageshow.
        await probe.waitForLoadState('load', { timeout: 6500 }).catch(() => {})
        await probe.waitForTimeout(1300)
      }
      const path = new URL(probe.url()).pathname.replace(/\/+$/, '') || '/'
      const rule = rules.find((s) => s.id === id)!
      const regions = rule.regions.filter((region) => region.defaultOn && region.path.test(path))
      const session = await context.newCDPSession(probe)
      const section = await feedBounds(session).catch(() => null)
      await session.detach()
      const result = await probe.evaluate(
        ({ entries, section }) => {
          const hidden: Record<string, number> = {}
          for (const { id, selector } of entries) {
            const nodes = Array.from(document.querySelectorAll(selector))
            if (nodes.length)
              hidden[id] = nodes.filter((node) => getComputedStyle(node).display === 'none').length
          }
          const card = document.querySelector('attention-feed')
          const bounds = card?.getBoundingClientRect()
          const presentation = (window as Window & { attentionProbe?: { paints: number; moves: number } })
            .attentionProbe
          const probeY = section ? section.top + 18 : -1
          const hit =
            section && probeY >= 0 && probeY < innerHeight
              ? document.elementFromPoint(section.x, probeY)
              : null
          let cover = hit
          let modal = false
          while (cover && cover !== card) {
            const box = cover.getBoundingClientRect()
            if (
              cover.matches('dialog,[role=dialog]') ||
              (getComputedStyle(cover).position === 'fixed' &&
                box.height >= innerHeight * 0.9 &&
                box.width >= innerWidth * 0.9)
            ) {
              modal = true
              break
            }
            cover = cover.parentElement
          }
          const layout =
            bounds?.height && card
              ? {
                  ...presentation,
                  top: section ? Math.round(section.top) : undefined,
                  width: Math.round(section ? section.right - section.left : bounds.width),
                  centerOffset: section
                    ? Math.round(section.x - document.documentElement.clientWidth / 2)
                    : undefined,
                  topClear: hit === null ? null : hit === card,
                  modal,
                  fits: bounds.left >= 0 && bounds.right <= innerWidth,
                }
              : undefined
          return {
            layout,
            redirectToLogin: /login|signin|accounts|authwall|checkpoint/.test(location.pathname),
            signInForm: !!document.querySelector('input[type=password]'),
            hidden,
            cards: Array.from(document.querySelectorAll('attention-feed')).filter(
              (n) => n.getBoundingClientRect().height > 1,
            ).length,
            visibleArticles: document.querySelectorAll('article').length
              ? Array.from(document.querySelectorAll('article')).filter(
                  (n) => n.getBoundingClientRect().height > 1,
                ).length
              : undefined,
            guards: document.querySelectorAll('attention-video-gate').length,
            players: document.querySelectorAll('video').length,
            content: document.body?.innerText.length > 150,
          }
        },
        { entries: regions.map(({ id, selector }) => ({ id, selector })), section },
      )
      console.log('Public', address, response?.status(), JSON.stringify(result))
    } catch (error) {
      console.log('Public', address, String(error).split('\n')[0].split(' at ')[0].slice(0, 100))
    } finally {
      await probe.close()
    }
  }
})

test('look up a sample city through the optional live weather provider', async ({ app: { tab } }) => {
  await openSettings(tab)
  await tab.getByRole('checkbox', { name: 'Weather' }).click()
  await tab.getByRole('textbox', { name: 'Choose city' }).fill('Hanoi')
  await permission(button(tab, 'Find'))
  const city = tab.getByRole('button', { name: /Hanoi/i }).first()
  await expect(city).toBeVisible({ timeout: 10_000 })
  await permission(city)
  await expect.poll(async () => (await state(tab)).prefs.city).toBeTruthy()
  await tab.keyboard.press('Escape')
  await expect(tab.locator('.ad-weather button strong')).toHaveText(/\d+°/, { timeout: 10_000 })
  await expect(tab.locator('.ad-city')).toContainText(/Hanoi/i)
  await expect(tab.getByRole('link', { name: 'Open-Meteo' })).toHaveAttribute(
    'href',
    'https://open-meteo.com/',
  )
  await expect(tab.getByRole('link', { name: 'CC BY 4.0' })).toBeVisible()
})
