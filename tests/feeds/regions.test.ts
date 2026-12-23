// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Attachment, FeedView } from '../../src/core/contracts'
import { createCard } from '../../src/feeds/card'
import { sites } from '../../src/feeds/catalog'
import { mountFeed } from '../../src/feeds'

import { fixtures } from './fixtures'

let attached: Attachment<FeedView>
const view: FeedView = {
  language: 'en',
  siteId: 'facebook',
  quote: { text: 'Private quote', author: 'Private author', enabled: true, hasNext: true },
  changeQuote: vi.fn(),
  preferences: { enabled: true, theme: 'system', regions: {}, snoozedUntil: 0 },
  goal: { text: 'Private goal', done: false },
  returnToWork: vi.fn(),
}
afterEach(() => {
  attached?.dispose()
  document.body.replaceChildren()
  vi.useRealTimers()
})
const display = (id: string) => getComputedStyle(document.getElementById(id)!).display
for (const site of sites)
  describe(site.name, () => {
    for (const region of site.regions)
      it(region.id, () => {
        const [path, html] = fixtures[site.id][region.id]
        history.replaceState(null, '', path)
        document.body.innerHTML = html
        const regions = Object.fromEntries(site.regions.map((r) => [r.id, r.id === region.id]))
        attached = mountFeed({ ...view, siteId: site.id, preferences: { ...view.preferences, regions } })
        expect(display('hit')).toBe('none')
        expect(display('keep')).not.toBe('none')
        attached.dispose()
        expect(display('hit')).not.toBe('none')
        expect(region.label.vi).toBeTruthy()
        expect(region.label.en).toBeTruthy()
      })
  })

it.each([
  ['abc-news-au', 'news-home-feed'],
  ['threads', 'main'],
  ['substack', 'main'],
])('hides %s right away but waits for the page to finish replacing its server markup', (siteId, region) => {
  vi.useFakeTimers()
  const ready = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive')
  try {
    const [path, html] = fixtures[siteId][region]
    history.replaceState(null, '', path)
    document.body.innerHTML = html
    const cardVisible = vi.fn()
    const page = { ...view, siteId }
    attached = mountFeed(page, cardVisible)
    expect(display('hit')).toBe('none')
    vi.advanceTimersByTime(1300)
    expect(cardVisible).not.toHaveBeenCalled()
    expect(document.querySelector('attention-feed')).toBeNull()
    ready.mockReturnValue('complete')
    window.dispatchEvent(new Event('pageshow'))
    if (siteId === 'threads') {
      vi.advanceTimersByTime(275)
      expect(cardVisible).not.toHaveBeenCalled()
      document.body.innerHTML = html
    }
    vi.advanceTimersByTime(650)
    expect(cardVisible).toHaveBeenCalledExactlyOnceWith(true)
    attached.update(page)
    expect(document.querySelectorAll('attention-feed')).toHaveLength(1)
    expect(display('hit')).toBe('none')
  } finally {
    ready.mockRestore()
  }
})

it('keeps group reading, individual posts, search and messaging intact on route changes', () => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  document.body.innerHTML = '<div id="hit" role="feed"></div><nav><a href="/watch/" id="watch"></a></nav>'
  attached = mountFeed(view)
  expect(display('hit')).toBe('none')
  expect(display('watch')).toBe('none')
  for (const path of ['/groups/books/', '/groups/feed/', '/someone/posts/1', '/messages/t/1', '/search/']) {
    history.pushState(null, '', path)
    vi.advanceTimersByTime(401)
    expect(display('hit')).not.toBe('none')
    expect(document.querySelector('attention-feed')).toBeNull()
  }
})

it('replaces lazy content exactly once, restores snoozed feeds and cleans up after disable', async () => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  attached = mountFeed(view)
  const html = '<main><div role="feed" id="hit"></div></main>'
  for (let i = 0; i < 2; i++) {
    document.body.innerHTML = html
    await vi.advanceTimersByTimeAsync(450)
    expect(document.querySelectorAll('attention-feed')).toHaveLength(1)
    expect(document.querySelector('attention-feed')!.shadowRoot).toBeNull()
    expect(document.documentElement.outerHTML).not.toContain('Private')
  }
  attached.update({ ...view, preferences: { ...view.preferences, snoozedUntil: Date.now() + 5000 } })
  expect(display('hit')).not.toBe('none')
  await vi.advanceTimersByTimeAsync(5001)
  expect(display('hit')).toBe('none')
  attached.update({ ...view, preferences: { ...view.preferences, enabled: false } })
  expect(display('hit')).not.toBe('none')
  expect(document.querySelector('attention-feed')).toBeNull()
})

it('shows the priority before the quote, with a single work action above the landscape', () => {
  const spy = vi.spyOn(HTMLElement.prototype, 'attachShadow')
  const card = createCard()
  const root: ShadowRoot = spy.mock.results[0].value
  spy.mockRestore()
  try {
    card.render(view)
    expect(root.querySelector('.mark, small')).toBeNull()
    expect(root.querySelector('.horizon')?.getAttribute('aria-hidden')).toBe('true')
    const heading = root.querySelector('h2')!
    expect(heading.textContent).toBe('Private goal')
    expect(root.querySelector('h2 ~ .widget blockquote')?.textContent).toBe('“Private quote”')
    expect(root.querySelector('figcaption')?.textContent).toBe('Private author')
    expect(root.querySelector('footer ~ .horizon svg')).toBeTruthy()
    const buttons = root.querySelectorAll<HTMLButtonElement>('footer button')
    expect(buttons).toHaveLength(1)
    const back = buttons[0]
    expect(back.textContent).toBe('Back to work')
    const goalText = heading.lastChild!.firstChild
    const backText = back.firstChild
    card.render({ ...view })
    expect(heading.lastChild!.firstChild).toBe(goalText)
    expect(back.firstChild).toBe(backText)
    card.render({ ...view, language: 'vi' })
    expect(back.textContent).toBe('Quay lại làm việc')
    card.render({ ...view, goal: { text: 'Private goal', done: true } })
    expect(heading.textContent).toBe('Completed · Private goal')
    card.render({ ...view, goal: { text: 'كتابة التقرير', done: true } })
    expect(heading.querySelector('bdi[dir="auto"]')?.textContent).toBe('كتابة التقرير')
    expect(back.textContent).toBe('Open Attention')
    card.render({ ...view, goal: null })
    expect(heading.hidden).toBe(false)
    expect(heading.textContent).toBe('Choose your priority for today')
    expect(back.textContent).toBe('Open Attention')
    back.click()
    expect(view.returnToWork).toHaveBeenCalledOnce()
  } finally {
    card.dispose()
  }
})

it.each([
  ['threads', '<div id="hit"><div data-pagelet="threads_logged_out_feed_0">Post</div></div>'],
  [
    'substack',
    '<main class="reader-nav-page"><div id="hit" class="feed-new"><div class="mosaic-new"></div></div></main>',
  ],
  [
    'bluesky',
    '<div data-testid="customFeedPage-feed"><div><div>Tabs</div><div id="hit">List</div></div></div>',
  ],
  [
    'abc-news-au',
    '<div id="hit" class="HomeLocalIntegrated_aside1__new">Sidebar</div><div id="topStories">News</div>',
  ],
])('does not move the hidden target when inserting the %s card', (siteId, markup) => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  document.body.innerHTML = '<nav id="stay">Menu</nav>' + markup
  attached = mountFeed({ ...view, siteId })
  for (let i = 0; i < 4; i++) {
    vi.advanceTimersByTime(450)
    expect(display('hit')).toBe('none')
    expect(display('stay')).not.toBe('none')
    const card = document.querySelector('attention-feed')!
    expect(card).toBeTruthy()
    expect(getComputedStyle(card).display).not.toBe('none')
  }
  attached.dispose()
  expect(display('hit')).not.toBe('none')
})

it('keeps legacy YouTube guide sections separate and matches only full navigation paths', () => {
  history.replaceState(null, '', '/watch')
  document.body.innerHTML = `
    <ytd-guide-section-renderer id="mixed">
      <ytd-guide-entry-renderer id="home"><a href="/"></a></ytd-guide-entry-renderer>
      <ytd-guide-entry-renderer id="sub"><a href="/feed/subscriptions?view=1"></a></ytd-guide-entry-renderer>
      <ytd-guide-entry-renderer id="game"><a href="/gaming/"></a></ytd-guide-entry-renderer>
    </ytd-guide-section-renderer>
    <ytd-guide-section-renderer id="channels">
      <a href="/feed/subscriptions"></a><a href="/@example"></a>
    </ytd-guide-section-renderer>
    <ytd-guide-section-renderer id="explore"><a href="/feed/trending?tab=0"></a></ytd-guide-section-renderer>
    <ytd-guide-section-renderer id="lookalikes">
      <a href="/gamingwithfriends"></a>
      <ytd-guide-entry-renderer id="name"><a title="Shorts" href="/@shorts"></a></ytd-guide-entry-renderer>
    </ytd-guide-section-renderer>`
  const youtube = { ...view, siteId: 'youtube' }
  attached = mountFeed(youtube)
  const hidden = () =>
    ['mixed', 'home', 'sub', 'game', 'channels', 'explore', 'lookalikes', 'name'].filter(
      (id) => display(id) === 'none',
    )
  expect(hidden()).toEqual(['game', 'explore'])
  attached.update({
    ...youtube,
    preferences: { ...view.preferences, regions: { subscriptions: true, 'explore-nav': false } },
  })
  expect(hidden()).toEqual(['sub', 'channels'])
})

it('changes scenery at local boundaries without replacing the quote or leaving a timer behind', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 23, 4, 59))
  const spy = vi.spyOn(HTMLElement.prototype, 'attachShadow')
  const card = createCard()
  const root: ShadowRoot = spy.mock.results[0].value
  spy.mockRestore()
  const anchor = document.createElement('div')
  document.body.append(anchor)
  const text = 'Một câu nhắc rất dài để thử xuống dòng. '.repeat(8)
  card.render({ ...view, quote: { ...view.quote!, text } })
  const quote = root.querySelector('blockquote')!
  const section = root.querySelector('section')!
  const timers = vi.getTimerCount()
  try {
    card.mount(anchor)
    expect(section.dataset.period).toBe('night')
    for (const [minutes, period] of [
      [1, 'morning'],
      [360, 'afternoon'],
      [360, 'sunset'],
      [180, 'night'],
      [540, 'morning'],
    ] as const) {
      vi.advanceTimersByTime(minutes * 60000)
      expect(section.dataset.period).toBe(period)
      expect(root.querySelector('blockquote')).toBe(quote)
      expect(quote.textContent).toBe('“' + text + '”')
    }
    card.remove()
    expect(vi.getTimerCount()).toBe(timers)
  } finally {
    card.dispose()
  }
})
