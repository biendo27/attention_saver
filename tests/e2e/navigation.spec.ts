import { openSettings, test, expect, protect, button } from './browser'

// Only the structure and geometry of the signed-in desktop navigation are relevant.
const destinations = [
  ['Home', '/'],
  ['Reels', '/reel/?source=nav'],
  ['Marketplace', '/marketplace/'],
  ['Groups', '/groups/'],
  ['Gaming', '/gaming/play/'],
]
const row = (absolute = false) =>
  destinations
    .map(([name, path]) => {
      const href = absolute ? 'https://web.facebook.com' + path : path
      return `<li><span><div><a href="${href}">${name}</a></div></span></li>`
    })
    .join('')
const home = `<!DOCTYPE html><style>
  body { margin:0 }
  ul { margin:0; list-style:none; padding:0 }
  li { height:56px }
  header ul { display:flex; justify-content:center }
  header li { flex:1 1 auto; max-width:129.6px }
  header li + li { margin-inline-start:8px }
  header span, header div, a { display:flex; flex:1; align-items:center; justify-content:center; height:100% }
  aside { width:260px }
  aside li { height:48px }
  @media(max-width:900px) { header ul { justify-content:space-between } }
</style><header role="banner"><nav role="navigation"><ul>${row()}</ul></nav></header>
<aside role="complementary"><ul>${row(true)}</ul>
  <div role="log"><a href="/marketplace/">Chat</a></div>
  <div role="dialog"><a href="/gaming/play/">Dialog</a></div>
  <div role="search"><a href="/reels/">Search</a></div>
  <article><a href="/gaming/">Shared game</a></article>
</aside>
<main><article><a href="/marketplace/">Post</a></article></main>`

test('Facebook collapses full shortcut slots, centers the survivors and restores native layout', async ({
  app,
}) => {
  const { tab, context, open } = app
  await context.route('https://web.facebook.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: home }),
  )
  const page = await open('https://web.facebook.com/')
  const top = page.locator('header ul')
  const side = page.locator('aside ul')
  const boxes = () =>
    top.locator('li').evaluateAll((nodes) =>
      nodes.map((n) => {
        const { x, width } = n.getBoundingClientRect()
        return { x, width }
      }),
    )
  const initial = await boxes()
  expect(initial).toHaveLength(5)
  await protect(app)
  await page.bringToFront()
  async function check(visible: string[]) {
    for (const list of [top, side]) {
      await expect(list.locator('li:visible')).toHaveText(visible, { timeout: 3000 })
    }
    const slots = (await boxes()).filter((b) => b.width)
    const bounds = await top.boundingBox()
    const last = slots.at(-1)!
    expect(Math.abs((slots[0].x + last.x + last.width) / 2 - bounds!.x - bounds!.width / 2)).toBeLessThan(1)
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].x - slots[i - 1].x - slots[i - 1].width).toBeCloseTo(8, 0)
    }
  }
  for (const width of [2210, 1440, 768, 375]) {
    await page.setViewportSize({ width, height: 900 })
    await check(['Home', 'Groups'])
  }
  const rows = await side
    .locator('li:visible')
    .evaluateAll((items) => items.map((i) => i.getBoundingClientRect().top))
  expect(rows[1] - rows[0]).toBe(48)
  for (const name of ['Chat', 'Dialog', 'Search', 'Shared game', 'Post']) {
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible()
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.evaluate(() => {
    history.pushState({}, '', '/groups/books/')
    for (const menu of document.querySelectorAll('ul')) menu.replaceWith(menu.cloneNode(true))
  })
  await check(['Home', 'Groups'])
  await tab.bringToFront()
  await openSettings(tab)
  await button(tab, 'Feed filters & quotes').click()
  await expect(button(tab, 'Facebook')).toHaveAttribute('aria-pressed', 'true')
  const toggle = (name: string) => tab.getByRole('checkbox', { name }).click()
  await toggle('Marketplace')
  await check(['Home', 'Marketplace', 'Groups'])
  await toggle('Gaming')
  await check(['Home', 'Marketplace', 'Groups', 'Gaming'])
  await toggle('Reels and Watch')
  await check(destinations.map(([n]) => n))
  expect(await boxes()).toEqual(initial)
  await toggle('Gaming')
  await check(['Home', 'Reels', 'Marketplace', 'Groups'])
  await button(tab, 'Pause filters').click()
  await check(destinations.map(([n]) => n))
  expect(await boxes()).toEqual(initial)
  const popup = await open('popup.html')
  await expect(popup.getByRole('status')).toContainText('1 site paused')
  await popup.getByRole('button', { name: '1 site paused' }).click()
  await expect(popup.getByText('Feeds paused until', { exact: false })).toBeVisible()
  await expect(popup.getByText('Videos still locked')).toBeVisible()
  await popup.close()
  await tab.bringToFront()
  await button(tab, 'Resume now').click()
  await check(['Home', 'Reels', 'Marketplace', 'Groups'])
  await tab.getByRole('switch', { name: 'Facebook' }).click()
  await check(destinations.map(([n]) => n))
  expect(await boxes()).toEqual(initial)
})
