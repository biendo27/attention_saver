// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Attachment, FeedView } from '../../src/core/contracts'
import { mountFeed } from '../../src/feeds'

let mounted: Attachment<FeedView>
const view: FeedView = {
  language: 'en',
  siteId: 'facebook',
  quote: null,
  goal: null,
  preferences: { enabled: true, regions: {}, theme: 'system', snoozedUntil: 0 },
  changeQuote: vi.fn(),
  returnToWork: vi.fn(),
}
const card = () => document.querySelector('attention-feed')
const feed = '<div role="feed"></div>'
beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  document.body.innerHTML = '<main>' + feed + '</main>'
})
afterEach(() => {
  mounted.dispose()
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('keeps the feed hidden but never paints an empty card while the first quote is in flight', async () => {
  const request = vi.fn()
  mounted = mountFeed(view, request)
  window.dispatchEvent(new Event('pageshow'))
  await vi.advanceTimersByTimeAsync(1300)
  expect(getComputedStyle(document.querySelector('[role=feed]')!).display).toBe('none')
  expect(request).toHaveBeenCalledExactlyOnceWith(true)
  expect(card()).toBeNull()
  mounted.update({ ...view, quote: { text: 'An actual quote', author: '', enabled: true, hasNext: true } })
  await vi.advanceTimersByTimeAsync(500)
  expect(card()).toBeTruthy()
  const original = card()
  mounted.update({ ...view, language: 'vi' })
  window.dispatchEvent(new Event('pageshow'))
  await vi.advanceTimersByTimeAsync(500)
  expect(card()).toBe(original)
  expect(request).toHaveBeenCalledTimes(1)
})

it('cancels pending insertion on navigation and detaches permanently on disposal', async () => {
  mounted = mountFeed(view)
  await vi.advanceTimersByTimeAsync(65)
  expect(card()).toBeNull()
  history.pushState(null, '', '/messages/')
  await vi.advanceTimersByTimeAsync(350)
  expect(card()).toBeNull()
  expect(getComputedStyle(document.querySelector('[role=feed]')!).display).not.toBe('none')
  history.pushState(null, '', '/')
  window.dispatchEvent(new Event('popstate'))
  mounted.dispose()
  await vi.advanceTimersByTimeAsync(1500)
  expect(card()).toBeNull()
  expect(vi.getTimerCount()).toEqual(0)
})

it('accepts an empty quote, reuses a replaced column and reacts to navigation immediately', async () => {
  const navigation = new EventTarget()
  vi.stubGlobal('navigation', navigation)
  const request = vi.fn()
  mounted = mountFeed(view, request)
  await vi.advanceTimersByTimeAsync(600)
  expect(request.mock.calls).toEqual([[true]])
  expect(card()).toBeNull()
  mounted.update(view)
  await vi.advanceTimersByTimeAsync(500)
  const original = card()
  expect(original).toBeTruthy()
  document.querySelector('main')!.outerHTML = '<main>' + feed + '</main>'
  await vi.advanceTimersByTimeAsync(700)
  expect(card()).toBe(original)
  expect(request.mock.calls).toEqual([[true]])
  history.pushState(null, '', '/messages/')
  navigation.dispatchEvent(new Event('currententrychange'))
  expect(card()).toBeNull()
  expect(request.mock.calls).toEqual([[true], [false]])
  mounted.dispose()
  history.pushState(null, '', '/')
  navigation.dispatchEvent(new Event('currententrychange'))
  await vi.advanceTimersByTimeAsync(1000)
  expect(vi.getTimerCount()).toBe(0)
})

it('eventually shows a card when a growing column never settles', async () => {
  const column = document.querySelector('main')!
  const synchronousRead = vi.spyOn(column, 'getBoundingClientRect')
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private deliver: (entries: Partial<IntersectionObserverEntry>[]) => void) {}
      observe(target: Element) {
        this.deliver([{ target, boundingClientRect: new DOMRect(0, 0, 640, performance.now()) }])
      }
      disconnect() {}
      takeRecords() {
        return []
      }
    },
  )
  mounted = mountFeed(view)
  await vi.advanceTimersByTimeAsync(500)
  expect(card()).toBeNull()
  await vi.advanceTimersByTimeAsync(800)
  expect(card()).toBeTruthy()
  expect(synchronousRead).not.toHaveBeenCalled()
})

it('treats two YouTube feeds sharing a column as distinct visits but ignores query and slash changes', async () => {
  const changes = vi.fn()
  const video = { ...view, siteId: 'youtube' }
  document.body.innerHTML = '<main><ytd-browse></ytd-browse></main>'
  mounted = mountFeed(video, changes)
  await vi.advanceTimersByTimeAsync(650)
  mounted.update(video)
  expect(changes.mock.calls).toEqual([[true]])
  for (const path of ['/gaming', '/gaming/', '/gaming/?view=grid', '/podcasts']) {
    history.pushState(null, '', path)
    window.dispatchEvent(new Event('popstate'))
    await vi.advanceTimersByTimeAsync(650)
    mounted.update(video)
  }
  expect(changes.mock.calls).toEqual([[true], [false], [true], [false], [true]])
  expect(document.querySelectorAll('attention-feed')).toHaveLength(1)
})
