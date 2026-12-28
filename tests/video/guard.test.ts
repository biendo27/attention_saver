// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mountVideoGuard } from '../../src/video'

const roots = new WeakMap<Element, ShadowRoot>()
const gates = () => Array.from(document.querySelectorAll('attention-video-gate'))
const shadow = (index = 0) => roots.get(gates()[index])!
const timer = (index = 0) => shadow(index).querySelectorAll('button')[1]
const view = { language: 'en', goal: null, returnToWork: vi.fn() } as const
let guard: ReturnType<typeof mountVideoGuard>
let focused = true
let visibility: DocumentVisibilityState = 'visible'

function video(src = '/first.mp4') {
  const el = document.createElement('video')
  if (src) el.src = src
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 10, 300, 250))
  document.body.append(el)
  return el
}

beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/reel/1')
  focused = true
  visibility = 'visible'
  vi.spyOn(document, 'hasFocus').mockImplementation(() => focused)
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  const attach = Element.prototype.attachShadow
  vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, options) {
    const root = attach.call(this, options)
    roots.set(this, root)
    return root
  })
})
afterEach(() => {
  guard.dispose()
  document.body.replaceChildren()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('covers a direct link before a player exists, mutes autoplay and rejects an untrusted click', async () => {
  guard = mountVideoGuard(view)
  expect(timer().textContent).toBe('03:00')
  expect(gates()[0].shadowRoot).toBeNull()
  vi.advanceTimersByTime(1500)
  const el = video()
  const pause = vi.spyOn(el, 'pause').mockImplementation(() => {})
  vi.spyOn(el, 'paused', 'get').mockReturnValue(false)
  const play = vi.spyOn(el, 'play')
  el.dispatchEvent(new Event('play'))
  expect(el.muted).toBe(true)
  expect(pause).toHaveBeenCalled()
  vi.advanceTimersByTime(179999)
  expect(timer().textContent).toBe('00:01')
  vi.advanceTimersByTime(1)
  expect(timer().textContent).toBe('Watch this video')
  timer().click()
  expect(play).not.toHaveBeenCalled()
  expect(el.hasAttribute('data-attention-visible')).toBe(false)
  el.muted = false
  el.dispatchEvent(new Event('volumechange'))
  expect(el.muted).toBe(true)
  guard.dispose()
  expect(el.muted).toBe(false)
  expect(gates()).toHaveLength(0)
  expect(document.documentElement.hasAttribute('data-attention-guard')).toBe(false)
})

it('challenges the actual decision before, during and after a goal in both languages', () => {
  video()
  guard = mountVideoGuard(view)
  const copy = () => ['strong', 'p', 'h2'].map((tag) => shadow().querySelector(tag)!.textContent)
  expect(shadow().querySelector('strong.mark > svg circle')?.getAttribute('fill')).toBe('#ffc450')
  expect(copy()).toEqual([
    'Worth 3 minutes of your life?',
    'Trade 3 minutes of your life for a video before you’ve even picked a goal? Pick one damn task. Start it.',
    'Choose today’s goal',
  ])
  const text = 'Finish section one'
  guard.update({ ...view, goal: { text, done: false } })
  expect(copy()[1]).toBe(
    'You’ll wait 3 minutes for a video. Can’t spare 3 damn minutes for this goal? Get back to it now.',
  )
  guard.update({ ...view, goal: { text, done: true } })
  expect(copy().slice(1)).toEqual([
    'Task done. Need a break or a 3-minute wait for another video? Close the damn thing. Take a real break.',
    '✓ ' + text,
  ])
  guard.update({ ...view, language: 'vi' })
  expect(copy()).toEqual([
    'Đáng 3 phút đời mày không?',
    'Định đem 3 phút cuộc đời đổi lấy quyền xem video khi còn chưa chọn mục tiêu à? Chọn mẹ một việc. Làm ngay.',
    'Chọn mục tiêu hôm nay',
  ])
  guard.update({ ...view, language: 'vi', goal: { text, done: true } })
  expect(copy().slice(1)).toEqual([
    'Việc xong rồi. Mày cần nghỉ hay cần ngồi chờ 3 phút để xem tiếp? Tắt mẹ video. Đứng dậy nghỉ.',
    '✓ ' + text,
  ])
  expect(timer().textContent).toBe('03:00')
})

it('counts focused intervals only, preserves time across translations and keeps text private', () => {
  video()
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(40000)
  focused = false
  window.dispatchEvent(new Event('blur'))
  vi.advanceTimersByTime(180000)
  visibility = 'hidden'
  document.dispatchEvent(new Event('visibilitychange'))
  focused = true
  window.dispatchEvent(new Event('focus'))
  vi.advanceTimersByTime(2000)
  window.dispatchEvent(new Event('pagehide'))
  visibility = 'visible'
  document.dispatchEvent(new Event('visibilitychange'))
  vi.advanceTimersByTime(2000)
  window.dispatchEvent(new Event('pageshow'))
  expect(timer().textContent).toBe('02:20')
  guard.update({ ...view, language: 'vi', goal: { text: '<b>private</b>', done: false } })
  expect(shadow().querySelector('h2')!.textContent).toBe('<b>private</b>')
  expect(shadow().querySelector('b')).toBeNull()
  expect(document.documentElement.outerHTML).not.toContain('private')
  vi.advanceTimersByTime(140000)
  expect(timer().textContent).toBe('Vẫn muốn xem')
})

it('resets on route, identity, source and generation changes even on the same node', async () => {
  const el = video()
  guard = mountVideoGuard(view)
  for (const mutate of [
    () => history.pushState({}, '', '/watch/?v=2'),
    () => (el.dataset.videoId = '42'),
    () => (el.src = '/second.mp4'),
    () => {
      el.src = '/third.mp4'
      el.src = '/second.mp4'
    },
    () => document.body.append(el),
    () => el.dispatchEvent(new Event('emptied')),
    () => {
      el.remove()
      video('/second.mp4')
    },
  ]) {
    vi.advanceTimersByTime(3000)
    expect(timer().textContent).toBe('02:57')
    mutate()
    await Promise.resolve()
    vi.advanceTimersByTime(250)
    expect(timer().textContent).toBe('03:00')
  }
})

it('uses local covers and one wait in groups and leaves unrelated surfaces alone', async () => {
  history.pushState({}, '', '/groups/test')
  const first = video('/group.mp4')
  first.poster = '/poster.jpg'
  const second = video()
  const chat = document.createElement('div')
  chat.dataset.pagelet = 'ChatTab'
  document.body.append(chat)
  const call = video()
  chat.append(call)
  guard = mountVideoGuard(view)
  expect(gates()).toHaveLength(2)
  expect(call.muted).toBe(false)
  vi.advanceTimersByTime(2000)
  expect(timer().textContent).toBe('02:58')
  expect(timer(1).textContent).toBe('03:00')
  first.hidden = true
  await Promise.resolve()
  vi.advanceTimersByTime(4000)
  expect(timer(1).textContent).toBe('02:56')
  for (const path of ['/messages/t/1', '/search/videos', '/calls']) {
    history.pushState({}, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(gates()).toHaveLength(0)
    expect(second.muted).toBe(false)
  }
})

it('discards sleep gaps and never unlocks an unidentified placeholder', () => {
  const el = video('')
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(180000)
  expect(timer().textContent).toBe('03:00')
  el.poster = '/a.webp'
  const previous = vi.spyOn(el, 'currentSrc', 'get').mockReturnValue('/previous.mp4')
  el.dispatchEvent(new Event('loadstart'))
  vi.advanceTimersByTime(181000)
  expect(timer().textContent).toBe('03:00')
  previous.mockRestore()
  el.src = '/resolved.mp4'
  el.dispatchEvent(new Event('loadedmetadata'))
  expect(timer().textContent).toBe('03:00')
  vi.advanceTimersByTime(3000)
  expect(timer().textContent).toBe('02:57')
  const now = performance.now()
  vi.spyOn(performance, 'now').mockReturnValue(now + 3600000)
  el.dispatchEvent(new Event('playing'))
  expect(timer().textContent).toBe('02:57')
  el.src = '/different.mp4'
  el.dispatchEvent(new Event('play'))
  expect(timer().textContent).toBe('03:00')
})

it('pins a known URL when loading and restarts on fallback selection', () => {
  const el = video('/primary.mp4')
  const current = vi.spyOn(el, 'currentSrc', 'get').mockReturnValue('')
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(180000)
  current.mockReturnValue(el.src)
  el.dispatchEvent(new Event('loadedmetadata'))
  expect(timer().textContent).toBe('Watch this video')
  current.mockReturnValue('/fallback.mp4')
  el.dispatchEvent(new Event('loadedmetadata'))
  expect(timer().textContent).toBe('03:00')
})

it('requires metadata and binds an earned wait to the exact worker handle even before an emptied event', () => {
  class WorkerHandle {}
  vi.stubGlobal('MediaSourceHandle', WorkerHandle)
  const el = video('')
  let handle: WorkerHandle | null = new WorkerHandle()
  Object.defineProperty(el, 'srcObject', { get: () => handle })
  const ready = vi.spyOn(el, 'readyState', 'get').mockReturnValue(el.HAVE_NOTHING)
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(3000)
  expect(timer().textContent).toBe('03:00')
  ready.mockReturnValue(el.HAVE_METADATA)
  el.dispatchEvent(new Event('loadedmetadata'))
  vi.advanceTimersByTime(180000)
  expect(timer().textContent).toBe('Watch this video')
  handle = new WorkerHandle()
  vi.advanceTimersByTime(250)
  expect(timer().textContent).toBe('03:00')
  vi.advanceTimersByTime(2000)
  expect(timer().textContent).toBe('02:58')
  handle = null
  vi.advanceTimersByTime(3000)
  expect(timer().textContent).toBe('03:00')
})

it('does not transfer a ready state to another visible Reel on scroll', () => {
  const first = video()
  video('/another.mp4')
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(180000)
  expect(timer().textContent).toBe('Watch this video')
  expect(gates()).toHaveLength(1)
  vi.mocked(first.getBoundingClientRect).mockReturnValue(new DOMRect(0, -240, 300, 250))
  timer().click()
  vi.advanceTimersByTime(250)
  expect(timer().textContent).toBe('03:00')
})

it('keeps only the comments panel on an identified Reel out of the clip key', () => {
  const el = video()
  guard = mountVideoGuard(view)
  const navigate = (path: string) => {
    history.replaceState(null, '', path)
    window.dispatchEvent(new Event('hashchange'))
  }
  vi.advanceTimersByTime(5000)
  navigate('#comments')
  expect(timer().textContent).toBe('02:55')
  navigate('/reel/1')
  expect(timer().textContent).toBe('02:55')
  for (const path of ['/reel/1?v=2#comments', '/reel/1?v=2#other', '/reel/', '/reel/#comments']) {
    vi.advanceTimersByTime(5000)
    navigate(path)
    expect(timer().textContent).toBe('03:00')
  }
  navigate('/reel/1')
  vi.advanceTimersByTime(5000)
  el.src = '/second.mp4'
  el.src = '/first.mp4'
  navigate('#comments')
  expect(timer().textContent).toBe('03:00')
})

it('discovers nested players once and reclassifies moved players and dynamic composers', async () => {
  const scan = vi.spyOn(document, 'querySelectorAll')
  guard = mountVideoGuard(view)
  const column = document.createElement('section')
  column.innerHTML =
    '<div role="dialog"><div role="textbox" contenteditable="true"></div><video></video></div>'
  const el = column.querySelector('video')!
  document.body.append(column)
  await Promise.resolve()
  expect(el.muted).toBe(true)
  const upload = document.createElement('input')
  upload.type = 'file'
  el.after(upload)
  await Promise.resolve()
  expect(el.muted).toBe(false)
  upload.remove()
  await Promise.resolve()
  expect(el.muted).toBe(true)
  column.dataset.pagelet = 'ChatTab'
  await Promise.resolve()
  expect(el.muted).toBe(false)
  document.body.append(el)
  await Promise.resolve()
  expect(el.muted).toBe(true)
  el.remove()
  await Promise.resolve()
  expect(el.muted).toBe(false)
  for (let i = 0; i < 20; i++) document.dispatchEvent(new Event('scroll'))
  vi.advanceTimersByTime(3000)
  expect(scan.mock.calls.filter(([selector]) => selector === 'video')).toHaveLength(1)
})

it('locks before paint and waits for a fresh visible sample after hiding', async () => {
  let deliver: () => void
  let scheduled = false
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: () => void) {
        deliver = callback
      }
      observe() {
        scheduled = true
      }
      disconnect() {
        scheduled = false
      }
    },
  )
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(1000)
  expect(scheduled).toBe(false)
  const el = video()
  await Promise.resolve()
  expect(el.muted).toBe(true)
  for (let i = 0; i < 10; i++) {
    document.dispatchEvent(new Event('scroll'))
    window.dispatchEvent(new Event('resize'))
  }
  expect(el.getBoundingClientRect).not.toHaveBeenCalled()
  expect(scheduled).toBe(true)
  deliver!()
  expect(el.getBoundingClientRect).toHaveBeenCalledTimes(1)
  visibility = 'hidden'
  document.dispatchEvent(new Event('visibilitychange'))
  el.src = '/changed.mp4'
  el.muted = false
  await Promise.resolve()
  expect(el.muted).toBe(true)
  vi.advanceTimersByTime(5000)
  expect(scheduled).toBe(false)
  expect(el.getBoundingClientRect).toHaveBeenCalledTimes(1)
  visibility = 'visible'
  document.dispatchEvent(new Event('visibilitychange'))
  vi.advanceTimersByTime(750)
  expect(timer().textContent).toBe('03:00')
  deliver!()
  vi.advanceTimersByTime(500)
  deliver!()
  expect(timer().textContent).toBe('03:00')
  guard.dispose()
  expect(scheduled).toBe(false)
  await vi.advanceTimersByTimeAsync(1000)
  expect(vi.getTimerCount()).toBe(0)
})

it('ignores unrelated links but resets on a transient change of the identifying clip link', async () => {
  const post = document.createElement('article')
  const author = document.createElement('a')
  const clip = document.createElement('a')
  author.href = '/author'
  clip.href = '/reel/1'
  post.append(author, clip, video())
  document.body.append(post)
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(5000)
  author.href = '/author?tracking=1'
  await Promise.resolve()
  expect(timer().textContent).toBe('02:55')
  clip.href = '/reel/2'
  clip.href = '/reel/1'
  await Promise.resolve()
  expect(timer().textContent).toBe('03:00')
})

it('restores a detached full-screen dialog without resetting the current video wait', async () => {
  const el = video()
  guard = mountVideoGuard(view)
  vi.advanceTimersByTime(40000)
  const original = gates()[0]
  const remaining = timer().textContent
  original.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(gates()).toHaveLength(1)
  expect(timer().textContent).toBe(remaining)
  expect(el.muted).toBe(true)
})

it('keeps a standalone post locked when the dialog has comment forms with file uploads', async () => {
  history.replaceState(null, '', '/groups/other/posts/23/')
  const dialog = document.createElement('div')
  dialog.setAttribute('role', 'dialog')
  dialog.innerHTML =
    '<h2><a href="/groups/other/">Another source</a></h2><video src="/media"></video><form><div role="textbox" contenteditable="true"></div><input type="file"><video src="/upload"></video></form>'
  document.body.append(dialog)
  guard = mountVideoGuard(view)
  const [post, preview] = dialog.querySelectorAll('video')
  expect(post.muted).toBe(true)
  expect(preview.muted).toBe(false)
})
