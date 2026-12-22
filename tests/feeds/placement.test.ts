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

it('eventually shows a card when a growing column never settles', async () => {
  vi.spyOn(document.querySelector('main')!, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, 640, performance.now()),
  )
  mounted = mountFeed(view)
  await vi.advanceTimersByTimeAsync(500)
  expect(card()).toBeNull()
  await vi.advanceTimersByTimeAsync(800)
  expect(card()).toBeTruthy()
})
