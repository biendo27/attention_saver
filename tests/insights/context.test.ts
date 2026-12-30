// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { allowed, domain, eligible, identify, reopen } from '../../src/insights/context'
import { pageProof, proofChanged } from '../../src/insights/proof'

function read(path: string, html: string, origin = 'https://web.facebook.com') {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const url = new URL(path, origin)
  return identify(url, pageProof(url, doc))
}
const group = (path: string) =>
  `<main role="main"><h1>Label</h1><div role="tablist"><a role="tab" aria-selected="true" href="${path}"></a></div><div role="feed"></div></main>`
const post = (from: string, page: string) =>
  `<div role="dialog"><div role="dialog" aria-modal="true"><h3><a href="${from}"></a></h3><a href="${page}"></a></div></div>`
it('verifies the selected group, profile or standalone post independently on each navigation', () => {
  const url = '/groups/team/posts/42'
  const dialog = post('/groups/team/', url)
  expect(read('/groups/team/', group('/groups/team/'))).toMatchObject({ verified: true, scope: 'group:team' })
  expect(read('/groups/team/', group('/groups/team/') + dialog).verified).toBe(false)
  expect(read(url + '?comment_id=123&token=secret#private', dialog)).toEqual({
    verified: true,
    area: 'post',
    site: 'facebook.com',
    scope: 'group:team',
    page: url,
  })
  expect(read('/groups/team/permalink/42', dialog).verified).toBe(true)
  expect(read('/person/posts/123', post('/person/', '/person/posts/123'))).toMatchObject({
    verified: true,
    scope: 'profile:person',
  })
  expect(read('/profile.php?id=42&token=secret', group('/profile.php?id=42')).page).toBe('/profile.php?id=42')
  expect(read('/profile.php?id=42&id=7', group('/profile.php?id=42')).verified).toBe(false)
  for (const [path, markup] of [
    ['/groups/team/', group('/groups/other/')],
    ['/groups/team/', '<h1>team</h1>'],
    ['/groups/team/user/7', group('/groups/team/')],
    [url, post('/groups/other', url)],
    [url, post('/groups/team', url + '0')],
    [url, post('/groups/team', url + '?comment_id=123')],
    [url, post('https://other.test/groups/team', url)],
    [url, group('/groups/team/')],
    [url, '<div role="main"><div role="feed">' + dialog.replaceAll('role="dialog"', '') + '</div></div>'],
    ['/reel/123', dialog],
    ['/messages/t/7', dialog],
    ['/search/top?q=hi', dialog],
    ['/', group('/groups/team/') + dialog],
  ])
    expect(read(path, markup).verified, path).toBe(false)
})
it('recognizes a Facebook Page with a name button and matching profile navigation, including on scroll', () => {
  const path = '/Studio.Lab?_rdc=1&_rdr#'
  const header = `<div><div><span><div role="button">Design Lab&nbsp;</div></span></div>
    <div><span><a href="/studio.lab/followers/">Followers</a>
      <a href="/studio.lab/following/">Following</a></span></div></div>`
  const tab = '<a role="tab" aria-selected="true" href="/studio.lab/">All</a>'
  const bar = '<div role="tablist">' + tab + '</div>'
  const sticky = `<div style="position:sticky"><div role="tablist">
    <a role="tab" aria-hidden="true" aria-selected="true">All</a>
    <div role="tab" aria-hidden="true" aria-selected="true">More</div></div>
    <a href="/studio.lab">Design Lab</a></div>`
  const url = new URL(path, 'https://web.facebook.com')
  const page = (body: string) => {
    document.body.innerHTML = '<main role="main">' + body + '</main>'
    const proof = pageProof(url, document)
    document.body.replaceChildren()
    return identify(url, proof)
  }
  for (const navigation of [bar, sticky]) {
    expect(page(header + navigation), navigation).toEqual({
      site: 'facebook.com',
      area: 'profile',
      scope: 'profile:studio.lab',
      page: '/studio.lab',
      verified: true,
    })
    for (const invalid of [
      navigation,
      header.replace('Design Lab', '') + navigation,
      header.replaceAll('/studio.lab/', '/other/') + navigation,
      header.replaceAll('/studio.lab/', 'https://other.test/studio.lab/') + navigation,
      '<article>' + header + '</article>' + navigation,
      '<div hidden>' + header + '</div>' + navigation,
      header + navigation.replace('/studio.lab', '/other'),
      header + navigation + '<div role="dialog">Photo</div>',
    ])
      expect(page(invalid).verified, invalid).toBe(false)
  }
  for (const invalid of [
    bar.replace('/studio.lab/', '#'),
    bar.replace(tab, tab + tab),
    sticky.replace('Design Lab', 'Another source'),
    sticky.replace('role="tablist"', 'role="tablist" hidden'),
    sticky.replace('role="tablist"', 'role="tablist" inert'),
    sticky.replace('role="tablist"', 'role="tablist" aria-hidden="true"'),
    sticky.replace('role="tablist"', 'role="tablist" style="display:none"'),
    sticky.replace('<a role="tab"', '<a hidden role="tab"'),
    sticky.replace('aria-selected="true"', 'aria-selected="false"'),
    sticky.replace('<div role="tab"', '<a role="tab"'),
    sticky.replace('sticky', 'relative'),
    '<article>First post</article>' + sticky,
    '<div role="feed"></div>' + sticky,
    '<h2><a href="/studio.lab">Design Lab</a></h2>',
    '<article>' + bar + '</article>',
  ])
    expect(page(header + invalid).verified, invalid).toBe(false)
})

it('checks both the numeric profile and the friends link before accepting a name button', () => {
  const path = '/profile.php?id=42'
  const markup = group(path).replace(
    '<h1>Label</h1>',
    '<div role="button">A reader</div><a href="/profile.php?id=42&sk=friends">Friends</a>',
  )
  expect(read(path, markup).scope).toBe('profile:42')
  expect(read(path, markup.replace('42&sk', '43&sk')).verified).toBe(false)
  expect(read(path, markup.replace('42&sk', '42&id=43&sk')).verified).toBe(false)
  expect(read(path, markup.replace('42&sk', '42&other')).verified).toBe(false)
})

it('does not propagate a channel through unrelated videos, recommendations, Home, Shorts or search', () => {
  const host = 'https://www.youtube.com'
  const owner =
    '<ytd-watch-flexy video-id="abcdef12345"><ytd-watch-metadata><div id="owner"><a href="/@builder"></a></div></ytd-watch-metadata></ytd-watch-flexy>'
  const page = read('/watch?v=abcdef12345&list=secret', owner, host)
  expect(page.scope).toBe('channel:@builder')
  expect(reopen(page)).toBe(host + '/watch?v=abcdef12345')
  expect(
    read(
      '/@builder',
      '<ytd-browse page-subtype="channels"><a aria-selected="true" role="tab" href="/@builder"></a></ytd-browse>',
      host,
    ).verified,
  ).toBe(true)
  for (const path of [
    '/',
    '/shorts/abcdef12345',
    '/results?search_query=test',
    '/watch?v=00000000000',
    '/@builder',
  ])
    expect(read(path, owner, host).verified).toBe(false)
})
it('stores no arbitrary paths, titles, fragments, query tokens or unsupported origins', () => {
  for (const raw of [
    'chrome://newtab',
    'file:///secret',
    'chrome-extension://abc/newtab',
    'https://user:password@test.com',
    'https://chromewebstore.google.com/test',
  ])
    expect(eligible(new URL(raw))).toBe(false)
  const generic = identify(new URL('https://www.test.com/path-secret?token=secret#secret'))
  expect(generic).toEqual({ site: 'test.com', area: 'page', verified: false })
  expect(reopen({ ...generic, page: '/secret' })).toBeUndefined()
  expect(reopen({ ...generic, page: '@private.com/' })).toBeUndefined()
  expect(identify(new URL('https://facebook.com.evil.test/groups/team'), 'group:team').scope).toBeUndefined()
  expect(identify(new URL('https://web.facebook.com/messages/t/secret'))).toEqual({
    area: 'messages',
    verified: false,
    site: 'facebook.com',
  })
})
it('checks exclusions before a tracking grant and respects label boundaries', () => {
  const cfg = {
    enabled: true,
    mode: 'selected' as const,
    include: ['example.org'],
    exclude: ['private.example.org'],
  }
  expect(domain('EXAMPLE.ORG.')).toBe('example.org')
  expect(domain('example.org/private')).toBe('')
  expect(allowed('www.example.org', cfg)).toBe(true)
  for (const host of ['private.example.org', 'a.private.example.org', 'notexample.org', 'example.org.local'])
    expect(allowed(host, cfg)).toBe(false)
  expect(allowed('example.org', { ...cfg, enabled: false })).toBe(false)
})

it('requires a unique visible source and discards cached owners during video navigation', () => {
  const url = new URL('https://web.facebook.com/groups/team')
  document.body.innerHTML = group('/groups/team')
  const title = document.querySelector('h1')!
  for (const style of ['display:none', 'visibility:hidden', 'opacity:0']) {
    title.setAttribute('style', style)
    expect(pageProof(url, document), style).toBeUndefined()
  }
  title.removeAttribute('style')
  expect(pageProof(url, document)).toBe('group:team')
  document.body.insertAdjacentHTML('afterbegin', group('/groups/other'))
  expect(pageProof(url, document)).toBeUndefined()
  document.querySelector('main')!.style.display = 'none'
  expect(pageProof(url, document)).toBe('group:team')
  document.body.innerHTML =
    '<ytd-watch-flexy video-id="abcdef12345"><ytd-watch-metadata><div id="owner"><a href="/@builder"></a></div></ytd-watch-metadata></ytd-watch-flexy>'
  const watch = new URL('https://www.youtube.com/watch?v=abcdef12345')
  expect(pageProof(watch, document)).toBe('channel:@builder')
  watch.search = '?v=00000000000'
  expect(pageProof(watch, document)).toBeUndefined()
  document.querySelector('ytd-watch-flexy')!.setAttribute('video-id', '00000000000')
  expect(pageProof(watch, document)).toBeUndefined()
  document.querySelector('a')!.setAttribute('href', '/@other')
  expect(pageProof(watch, document)).toBe('channel:@other')
  document.body.innerHTML = ''
})

it('only reopens a generic home page when its exact origin can be recovered', () => {
  for (const value of [
    'http://example.com/',
    'https://example.com:8080/',
    'https://www.example.com/',
    'https://example.com//',
  ]) {
    expect(reopen(identify(new URL(value))), value).toBeUndefined()
  }
  expect(reopen(identify(new URL('https://example.com/')))).toBe('https://example.com/')
})

it('canonicalizes verified handles without folding case-sensitive channel and video IDs', () => {
  const host = 'https://www.youtube.com'
  const nav = (href: string) =>
    '<ytd-browse page-subtype="channels"><a aria-selected="true" role="tab" href="' +
    href +
    '"></a></ytd-browse>'
  const handle = read('/@Maker', nav('/@MAKER'), host)
  expect(handle).toMatchObject({ scope: 'channel:@maker', page: '/@maker' })
  expect(read('/@BếpViệt', nav('/@bếpviệt'), host).scope).toBe('channel:@bếpviệt')
  expect(read('/@maker%2Fprivate', nav('/@maker%2Fprivate'), host).scope).toBeUndefined()
  const uc = 'UCaabbccddeeFFgghhiijjkk'
  expect(read('/channel/' + uc, nav('/channel/' + uc), host).scope).toBe('channel:' + uc)
  expect(read('/channel/' + uc, nav('/channel/' + uc.toUpperCase()), host).scope).toBeUndefined()
})

it('allows a reused owner only when independent metadata confirms the new video and channel', () => {
  const url = new URL('https://www.youtube.com/watch?v=abcdef12345')
  document.body.innerHTML =
    '<ytd-watch-flexy video-id="abcdef12345"><ytd-watch-metadata><div id="owner"><a href="/@builder"></a></div></ytd-watch-metadata></ytd-watch-flexy>'
  expect(pageProof(url, document)).toBe('channel:@builder')
  document.querySelector('ytd-watch-flexy')!.setAttribute('video-id', '00000000000')
  url.search = '?v=00000000000'
  expect(pageProof(url, document)).toBeUndefined()
  document.body.insertAdjacentHTML(
    'beforeend',
    '<div itemscope itemtype="http://schema.org/VideoObject"><meta itemprop="videoId" content="00000000000"><span itemprop="author"><link itemprop="url" href="/@other"></span></div>',
  )
  expect(pageProof(url, document)).toBeUndefined()
  document.querySelector('link')!.setAttribute('href', '/@builder')
  expect(pageProof(url, document)).toBe('channel:@builder')
  document.body.innerHTML = ''
})

it('ignores counter text churn but rechecks structural, visibility and mixed changes', () => {
  const root = document.createElement('div')
  root.innerHTML = '<span>1</span><style>h1 { opacity: 1 }</style><h1>A</h1>'
  const count = root.querySelector('span')!
  const watch = new MutationObserver(() => {})
  watch.observe(root, { childList: true, attributes: true, subtree: true })
  count.textContent = '2'
  expect(proofChanged(watch.takeRecords())).toBe(false)
  count.textContent = '3'
  root.querySelector('h1')!.hidden = true
  expect(proofChanged(watch.takeRecords())).toBe(true)
  root.querySelector('style')!.textContent = 'h1 { opacity: 0 }'
  expect(proofChanged(watch.takeRecords())).toBe(true)
  count.textContent = ''
  expect(proofChanged(watch.takeRecords())).toBe(true)
  count.textContent = '4'
  expect(proofChanged(watch.takeRecords())).toBe(true)
  count.replaceChildren(document.createElement('a'))
  expect(proofChanged(watch.takeRecords())).toBe(true)
  watch.disconnect()
})

it('matches the compact Facebook heading when selected tabs lose their links, never feed links or stale headers', () => {
  for (const path of ['/groups/team', '/person', '/profile.php?id=42']) {
    const title = '<h1>Design Lab</h1>'
    const hidden = '<div role="tablist" hidden><a role="tab" aria-selected="true"></a></div>'
    const link = '<a href="' + path + '">Design Lab</a>'
    const markup = (header: string) => '<main role="main">' + title + hidden + header + '</main>'
    expect(read(path, markup(link)).verified).toBe(true)
    for (const invalid of [
      link.replace('Design', 'Other'),
      link.replace(path, '/groups/other'),
      link.replace(path, 'https://other.example' + path),
      '<div role="feed">' + link + '</div>',
      '<article>' + link + '</article>',
      '<div role="tablist"><a role="tab" aria-selected="true" href="/groups/other">Other</a></div>' + link,
      '<h1>Other</h1>' + link,
      '<div hidden>' + link + '</div>',
    ])
      expect(read(path, markup(invalid)).verified, invalid).toBe(false)
    expect(read(path, markup(link) + '<div role="dialog">Other</div>').verified).toBe(false)
  }
})

it('requires a matching live group header when the alternate navigation panel fades away', () => {
  const url = new URL('https://web.facebook.com/groups/team')
  const markup =
    '<main role="main"><h1>Design Lab</h1><header>' +
    '<div role="tablist"><a role="tab" aria-selected="true">Discussion</a></div>' +
    '<div style="position:absolute;opacity:0"><a href="/groups/team/">Design Lab</a></div></header>' +
    '<div role="feed">Posts</div></main>'
  document.title = '(3) Design Lab | Facebook'
  document.body.innerHTML = markup
  expect(pageProof(url, document)).toBe('group:team')
  for (const change of [
    markup.replace('position:absolute;', ''),
    markup.replace('opacity:0', 'opacity:0;display:none'),
    markup.replace('opacity:0', 'visibility:hidden'),
    markup.replace('<header>', '<header hidden>'),
    markup.replace('<header>', '<header aria-hidden="true">'),
    markup.replace('<header>', '<header inert>'),
    markup.replace('role="tablist"', 'role="tablist" hidden'),
    markup.replace('aria-selected="true"', 'aria-selected="false"'),
    markup.replace('aria-selected="true"', 'aria-selected="true" href="/groups/other"'),
    markup.replace('team/', 'other/'),
    markup.replace('Design Lab</a>', 'Another</a>'),
    markup.replace('<header>', '<header role="article">'),
    markup.replace('</header>', '</header><div role="dialog">Other</div>'),
    markup.replace('role="tablist"', 'role="group"'),
  ]) {
    document.body.innerHTML = change
    expect(pageProof(url, document), change).toBeUndefined()
  }
  document.body.innerHTML = markup
  expect(pageProof(new URL('/groups/other', url), document)).toBeUndefined()
  document.title = 'Other | Facebook'
  expect(pageProof(url, document)).toBeUndefined()
  document.body.replaceChildren()
  document.title = ''
})

it('recognizes only the paired sticky panels when Facebook hides the entire group tab strip', () => {
  const url = new URL('https://web.facebook.com/groups/12345')
  const markup =
    '<main role="main"><h1>Design Lab</h1><div style="position:sticky"><header>' +
    '<div style="opacity:0"><nav role="tablist">' +
    '<a role="tab" aria-hidden="true" aria-selected="false">About</a>' +
    '<a role="tab" aria-hidden="true" aria-selected="true">Discussion</a></nav></div>' +
    '<div style="position:absolute;opacity:0"><a href="/groups/12345/">Design Lab</a></div>' +
    '</header></div><div role="feed"></div></main>'
  document.title = '(4) Design Lab | Facebook'
  try {
    document.body.innerHTML = markup
    expect(pageProof(url, document)).toBe('group:12345')
    document.title = '(4) Design\u00a0Lab | Facebook'
    expect(pageProof(url, document)).toBe('group:12345')
    expect(pageProof(new URL('/groups/other', url), document)).toBeUndefined()
    for (const change of [
      markup.replace('position:sticky', 'position:relative'),
      markup.replace('<header>', '<header hidden>'),
      markup.replace('<header>', '<header inert>'),
      markup.replace('<header>', '<header style="opacity:0">'),
      markup.replace('<header>', '<header role="article">'),
      markup.replace('role="tablist"', 'role="tablist" aria-hidden="true"'),
      markup.replace('role="tablist"', 'role="tablist" style="display:none"'),
      markup.replace('opacity:0', 'visibility:hidden'),
      markup.replace('aria-selected="true"', 'aria-selected="false"'),
      markup.replace('aria-selected="false"', 'aria-selected="true"'),
      markup.replace('aria-hidden="true"', 'aria-hidden="false"'),
      markup.replace('role="tab"', 'role="tab" href="/groups/other/"'),
      markup.replace('12345/', 'other/'),
      markup.replace('/groups/12345/', '?ref=feed'),
      markup.replace('/groups/12345/', 'https://other.example/groups/12345/'),
      markup.replace('Design Lab</a>', 'Another</a>'),
      markup.replace('</header>', '<a href="/groups/other/">Design Lab</a></header>'),
      markup.replace('</header>', '<nav role="tablist"></nav></header>'),
      markup.replace('</main>', '<h1>Another</h1></main>'),
      markup + '<div role="dialog">Other</div>',
    ]) {
      document.body.innerHTML = change
      expect(pageProof(url, document), change).toBeUndefined()
    }
    document.body.innerHTML = markup.replaceAll('Design Lab', '(2) Design Lab')
    document.title = '(2) Design Lab | Facebook'
    expect(pageProof(url, document)).toBe('group:12345')
    document.title = '(7) (2) Design Lab | Facebook'
    expect(pageProof(url, document)).toBe('group:12345')
    document.title = 'Other | Facebook'
    expect(pageProof(url, document)).toBeUndefined()
  } finally {
    document.body.replaceChildren()
    document.title = ''
  }
})

it('corroborates a query-only Facebook post link only inside a matching source dialog', () => {
  const path = '/groups/team/posts/42'
  const heading = '<h2><a href="/groups/team/">Team</a></h2>'
  const time = '<a href="?ref=feed">2h</a>'
  const comment = '<div role="article"><a href="' + path + '?comment_id=123">1h</a></div>'
  const dialog = (html: string) => '<div role="dialog"><div role="dialog">' + html + '</div></div>'
  expect(read(path, dialog(heading + time + comment)).verified).toBe(true)
  for (const value of [
    heading + time,
    heading + comment,
    time + comment,
    heading + time + comment.replace('/42', '/43'),
    heading + time + comment + comment.replace('/42', '/43'),
    heading + time + '<blockquote>' + comment + '</blockquote>',
    heading + time.replace('ref=feed', 'comment_id=7') + comment,
  ])
    expect(read(path, dialog(value)).verified, value).toBe(false)
})

it('limits an opened player to a canonical Facebook source and a single numeric Reel', () => {
  const clip = new URL('https://web.facebook.com/reel/42/?ref=redacted#comments')
  const scope = 'group:team'
  const expected = { site: 'facebook.com', area: 'reels', verified: false, page: '/reel/42' }
  for (const via of [
    undefined,
    '',
    '/groups/team?utm=private',
    '/groups/team/',
    '/groups/other',
    '/groups/team/user/12',
    '/groups/team/posts/42#secret',
    '/reel/123',
    '//host/groups/team',
    '/groups/TEAM',
  ]) {
    expect(identify(clip, scope, via)).toEqual(expected)
  }
  for (const via of ['/groups/team', '/groups/team/posts/12']) {
    const page = identify(clip, scope, via)
    expect(page).toEqual({ ...expected, verified: true, scope, via })
    expect(identify(new URL(reopen(page)!))).toEqual(expected)
    for (const path of ['/reel', '/reel/42/next', '/reel/abc', '/videos/42']) {
      expect(identify(new URL(path, clip), scope, via).verified).toBe(false)
    }
  }
  expect(identify(clip, 'profile:7', '/profile.php?id=7').verified).toBe(true)
})
