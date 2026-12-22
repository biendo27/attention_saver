// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { mountFeed } from '../../src/feeds'
import type { Attachment, FeedView } from '../../src/core/contracts'

let mounted: Attachment<FeedView>
function filter(markup: string) {
  document.body.innerHTML = markup
  mounted = mountFeed({
    language: 'en',
    siteId: 'facebook',
    preferences: { enabled: true, regions: {}, theme: 'system', snoozedUntil: 0 },
    goal: null,
    quote: null,
    changeQuote: vi.fn(),
    returnToWork: vi.fn(),
    snooze: vi.fn(),
  })
}
const hidden = (id: string) => getComputedStyle(document.getElementById(id)!).display === 'none'

afterEach(() => {
  mounted?.dispose()
  document.body.replaceChildren()
})

it('collapses the desktop wrapper, including an absolute shortcut in the side list', () => {
  filter(`<div role="banner"><div role="navigation"><ul>
    <li id="home"><a href="/">Home</a></li>
    <li id="reel"><span><div><a href="/reel/?source=nav">Reels</a></div></span></li>
    <li id="store"><a href="/marketplace/">Store</a></li>
    <li id="groups"><a href="/groups/">Groups</a></li>
    <li id="game"><a href="/gaming/play/">Gaming</a></li>
    </ul></div></div>
    <div role="complementary"><div role="listitem" id="side"><div><a href="https://www.facebook.com/games?ref=menu">Games</a></div></div></div>`)
  expect(['home', 'reel', 'store', 'groups', 'game', 'side'].map(hidden)).toEqual([
    false,
    true,
    true,
    false,
    true,
    true,
  ])
})

it('keeps sibling actions and links in chats, search, posts, notifications and destination pages', () => {
  filter(`<nav><ul>
    <li id="parent"><a href="/groups/" id="groups">Groups</a><ul>
      <li id="games"><a href="/games/">Games</a></li></ul></li>
    <li id="mixed"><a id="watch" href="/watch?v=22">Watch</a><a href="/" id="home">Home</a></li>
    <li id="search" role="search"><a id="result" href="/gaming/">Search</a></li>
    <li id="notification" role="dialog"><a id="message" href="/marketplace/">Notification</a></li>
    <li><a id="other" href="https://notfacebook.com/reel/1">External</a></li>
    <li><a id="item" href="/marketplace/item/147/">Item</a></li>
    <li><a id="similar" href="/games-night/">Similar</a></li>
  </ul></nav>
  <aside role="complementary"><div role="log"><a id="chat" href="/gaming/play/"></a></div>
  <article><a id="post" href="/marketplace/"></a></article></aside>`)
  expect([...document.querySelectorAll('[id]')].filter((n) => hidden(n.id)).map((n) => n.id)).toEqual([
    'games',
    'watch',
  ])
})
