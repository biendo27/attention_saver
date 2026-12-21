// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest'
import type { Attachment, FeedView } from '../../src/core/contracts'
import {sites} from '../../src/feeds/catalog'
import {mountFeed} from '../../src/feeds'

import {fixtures} from './fixtures'

let attached:Attachment<FeedView>
const view:FeedView = {
  language:'en',siteId:'facebook',quote:{text:'Private quote',author:'Private author'},
  preferences:{enabled:true,theme:'system',regions:{},snoozedUntil:0},
  goal:{text:'Private goal',done:false},snooze:vi.fn(),returnToWork:vi.fn(),
}
afterEach(()=>{
  attached?.dispose()
  document.body.replaceChildren()
  vi.useRealTimers()
})
const display = (id:string)=>getComputedStyle(document.getElementById(id)!).display
for (const site of sites) describe(site.name,()=>{
  for (const region of site.regions) it(region.id,()=>{
    const [path,html]=fixtures[site.id][region.id]
    history.replaceState(null,'',path)
    document.body.innerHTML=html
    const regions = Object.fromEntries(site.regions.map(r=>[r.id,r.id===region.id]))
    attached=mountFeed({...view,siteId:site.id,preferences:{...view.preferences,regions}})
    expect(display('hit')).toBe('none')
    expect(display('keep')).not.toBe('none')
    attached.dispose()
    expect(display('hit')).not.toBe('none')
    expect(region.label.vi).toBeTruthy()
    expect(region.label.en).toBeTruthy()
  })
})

it('keeps group reading, individual posts, search and messaging intact on route changes',()=>{
  vi.useFakeTimers()
  history.replaceState(null,'','/')
  document.body.innerHTML='<div id="hit" role="feed"></div><nav><a href="/watch/" id="watch"></a></nav>'
  attached=mountFeed(view)
  expect(display('hit')).toBe('none')
  expect(display('watch')).toBe('none')
  for (const path of ['/groups/books/','/groups/feed/','/someone/posts/1','/messages/t/1','/search/']) {
    history.pushState(null,'',path)
    vi.advanceTimersByTime(401)
    expect(display('hit')).not.toBe('none')
    expect(document.querySelector('attention-feed')).toBeNull()
  }
})

it('replaces lazy content exactly once, restores snoozed feeds and cleans up after disable',async()=>{
  vi.useFakeTimers()
  history.replaceState(null,'','/')
  attached=mountFeed(view)
  const html='<main><div role="feed" id="hit"></div></main>'
  for(let i=0;i<2;i++) {
    document.body.innerHTML=html
    await vi.advanceTimersByTimeAsync(200)
    expect(document.querySelectorAll('attention-feed')).toHaveLength(1)
    expect(document.querySelector('attention-feed')!.shadowRoot).toBeNull()
    expect(document.documentElement.outerHTML).not.toContain('Private')
  }
  attached.update({...view,preferences:{...view.preferences,snoozedUntil:Date.now()+5000}})
  expect(display('hit')).not.toBe('none')
  await vi.advanceTimersByTimeAsync(5001)
  expect(display('hit')).toBe('none')
  attached.update({...view,preferences:{...view.preferences,enabled:false}})
  expect(display('hit')).not.toBe('none')
  expect(document.querySelector('attention-feed')).toBeNull()
})

it('requires holding and does not activate return on snooze',()=>{
  vi.useFakeTimers()
  history.replaceState(null,'','/')
  document.body.innerHTML='<div role="feed"></div>'
  const spy=vi.spyOn(HTMLElement.prototype,'attachShadow')
  attached=mountFeed(view)
  const root:ShadowRoot=spy.mock.results[0].value
  const [back,hold]=root.querySelectorAll('button')
  const start=()=>hold.dispatchEvent(new KeyboardEvent('keydown',{key:' '}))
  start()
  vi.advanceTimersByTime(1100)
  hold.dispatchEvent(new KeyboardEvent('keyup',{key:' '}))
  vi.advanceTimersByTime(1000)
  expect(view.snooze).not.toHaveBeenCalled()
  start()
  vi.advanceTimersByTime(1200)
  expect(view.snooze).toHaveBeenCalledWith(5)
  expect(view.returnToWork).not.toHaveBeenCalled()
  attached.update({...view,language:'vi'})
  expect(root.textContent).toContain('Việc quan trọng nhất')
  back.click()
  expect(view.returnToWork).toHaveBeenCalledOnce()
})
