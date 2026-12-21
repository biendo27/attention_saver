// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest'
import type { Attachment, FeedView } from '../../src/core/contracts'
import {sites} from '../../src/feeds/catalog'
import {mountFeed} from '../../src/feeds'

// Each scenario contains a target and a neighboring function that must survive.
const fixtures: Record<string,Record<string,[string,string]>> = {
  facebook:{
    'main-feed':['/', '<div role="feed" id="hit"></div><div data-dcm-id="chat" id="keep"></div>'],
    'home-stories':['/home.php','<section aria-label="Stories" id="hit"></section><section aria-label="Composer" id="keep"></section>'],
    'groups-feed':['/groups/feed/', '<div role="feed" id="hit"></div><nav id="keep"></nav>'],
    reels:['/messages/','<nav><a href="/reels/" id="hit"></a></nav><aside role="complementary"><div role="log"><a href="/reels/" id="keep"></a></div></aside>'],
  },
  instagram:{
    'main-feed':['/', '<main><article id="hit"></article></main><nav id="keep"></nav>'],
    'home-stories':['/','<main><div aria-label="Stories" id="hit"></div><article id="keep"></article></main>'],
    'suggested-for-you':['/','<main><aside id="hit"><a href="/explore/people/"></a></aside><aside id="keep"></aside></main>'],
    'explore-suggestions':['/explore/','<main><a href="/p/2/" id="hit"></a><a href="/messages/" id="keep"></a></main>'],
  },
  youtube:{
    feed:['/gaming','<ytd-browse id="hit"></ytd-browse><header id="keep"></header>'],
    'shorts-button':['/watch','<ytd-guide-entry-renderer id="hit"><a href="/shorts/"></a></ytd-guide-entry-renderer><a href="/shorts/" id="keep"></a>'],
    'explore-nav':['/','<ytd-guide-section-renderer id="hit"><a href="/gaming"></a></ytd-guide-section-renderer><ytd-guide-section-renderer id="keep"></ytd-guide-section-renderer>'],
    'end-screen-suggested':['/watch','<div class="ytp-ce-video" id="hit"></div><video id="keep"></video>'],
    'sidebar-suggested':['/watch','<ytd-watch-next-secondary-results-renderer id="hit"></ytd-watch-next-secondary-results-renderer><video id="keep"></video>'],
    comments:['/watch','<ytd-comments id="hit"></ytd-comments><ytd-live-chat-frame id="keep"></ytd-live-chat-frame>'],
    'live-chat':['/watch','<ytd-live-chat-frame id="hit"></ytd-live-chat-frame><ytd-comments id="keep"></ytd-comments>'],
    notifications:['/','<ytd-notification-topbar-button-renderer id="hit"></ytd-notification-topbar-button-renderer><button id="keep"></button>'],
    subscriptions:['/','<ytd-guide-entry-renderer id="hit"><a href="/feed/subscriptions"></a></ytd-guide-entry-renderer><a id="keep" href="/feed/history"></a>'],
  },
  reddit:{
    feed:['/hot/','<shreddit-feed id="hit"></shreddit-feed><nav id="keep"></nav>'],
    'subreddit-feed':['/r/books/top/','<shreddit-feed id="hit"></shreddit-feed><nav id="keep"></nav>'],
    nav:['/','<div id="header"><ul class="tabmenu" id="hit"></ul><input id="keep"></div>'],
    carousel:['/','<shreddit-gallery-carousel id="hit"></shreddit-gallery-carousel><img id="keep">'],
    'nav-sidebar':['/','<reddit-sidebar-nav id="hit"></reddit-sidebar-nav><nav id="keep"></nav>'],
    sidebar:['/','<div class="side" id="hit"></div><div class="content" id="keep"></div>'],
    'recently-viewed-links':['/','<recent-posts id="hit"></recent-posts><article id="keep"></article>'],
    'games-on-reddit':['/','<faceplate-tracker noun="games_drawer" id="hit"></faceplate-tracker><faceplate-tracker noun="search" id="keep"></faceplate-tracker>'],
  },
  twitter:{
    'home-timeline':['/home','<main data-testid="primaryColumn"><section role="region" id="hit"></section><form id="keep"></form></main>'],
    'explore-posts':['/explore','<main><ul><li data-index="0" id="hit"><article></article></li><li data-index="1" id="keep"></li></ul></main>'],
    'todays-news':['/home','<aside data-testid="news_sidebar" id="hit"></aside><aside id="keep"></aside>'],
    trending:['/home','<aside><section id="hit"><a href="/search?q=test"></a></section><section id="keep"></section></aside>'],
  },
  linkedin:{
    'main-feed':['/feed/network/','<main><div class="scaffold-finite-scroll" id="hit"></div><button id="keep"></button></main>'],
    'news-sidebar':['/feed/','<div data-view-name="news-module" id="hit"></div><aside id="keep"></aside>'],
  },
  threads:{
    main:['/','<main><div role="feed" id="hit"></div><nav id="keep"></nav></main>'],
    'multi-column-view':['/','<main><div role="feed" id="hit"></div><div role="feed"></div><nav id="keep"></nav></main>'],
  },
  bluesky:{main:['/','<main data-testid="homeScreen"><div role="feed" id="hit"></div><form id="keep"></form></main>']},
  substack:{
    main:['/home','<div id="hit" aria-label="Notes feed"></div><form id="keep"></form>'],
    explore:['/explore/books','<div id="hit" aria-label="Notes feed"></div><aside id="keep"></aside>'],
  },
  github:{
    dashboard:['/','<dashboard-feed id="hit"></dashboard-feed><aside id="keep"></aside>'],
    sidebar:['/feed','<aside class="feed-right-column" id="hit"></aside><aside id="keep"></aside>'],
  },
  hackernews:{main:['/news','<table class="itemlist" id="hit"></table><table id="keep"></table>']},
  'abc-news-au':{
    'news-home-feed':['/news','<div data-component="Section" id="hit"></div><header id="keep"></header>'],
    'news-home-extra':['/news/nsw','<div data-component="Recommendations" id="hit"></div><nav id="keep"></nav>'],
    'home-sidebars':['/news','<aside data-component="Sidebar" id="hit"></aside><main id="keep"></main>'],
    'article-sidebars':['/news/2026-02-01/title/123','<article><aside id="hit"></aside><p id="keep"></p></article>'],
    'article-footer-stories':['/news/2026-02-01/title/123','<div data-component="LatestStories" id="hit"></div><footer id="keep"></footer>'],
  },
}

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
