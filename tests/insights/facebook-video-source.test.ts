// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { videoSource } from '../../src/insights/facebook-video-source'

const studio = '<h3><a href="/Design.Lab/?ref=feed">Design Lab</a></h3>'
const member = '<a href="/profile.php?id=1234">Member</a>'
const group = '<a href="/groups/team/">Team</a>'
const timestamp = '<a href="/Design.Lab/videos/42/?ref=feed">Today</a>'
const player = '<div data-video-id="42"><video></video></div>'

function read(body: string, path = '/') {
  document.body.innerHTML = body
  return videoSource(document.querySelector('video')!, new URL(path, 'https://www.facebook.com'))
}

it('identifies only the selected article and returns the local root for revalidation', () => {
  const result = read(
    '<main><h1>' +
      group +
      '</h1><article>' +
      studio +
      timestamp +
      player +
      '</article><article><h3>' +
      member +
      '</h3><video></video></article></main>',
  )
  expect(result).toEqual({
    scope: 'profile:design.lab',
    clip: '42',
    sourceName: 'Design Lab',
    ownerBound: true,
    author: document.querySelector('article h3 a'),
    root: document.querySelector('article'),
  })
})

it.each(['/reel/42/', '/watch/?v=42', '/Design.Lab/videos/42'])(
  'matches a dedicated URL with its own player at %s',
  (path) => {
    const current = '<div>' + player + studio + '</div>'
    const next = '<div data-video-id="43"><h2>' + group + '</h2><video></video></div>'
    expect(read('<div role="dialog">' + current + next + '</div>', path)).toMatchObject({
      scope: 'profile:design.lab',
      clip: '42',
    })
    expect(read('<div role="dialog">' + player + next + '</div>', path)).toBeUndefined()
    expect(read('<div>' + studio + '<video></video></div>', path)).toBeUndefined()
  },
)

it('chooses the group in the author row and keeps numeric profile IDs separate from labels', () => {
  const post = (row: string) =>
    '<div role="article"><div role="heading">' +
    row +
    '</div><a href="/watch/?v=42">Today</a>' +
    player +
    '</div>'
  expect(read(post(group + member))).toMatchObject({ scope: 'group:team', sourceName: 'Team' })
  expect(read(post(member))).toMatchObject({ scope: 'profile:1234', sourceName: 'Member' })
  expect(read(post(member.replace('Member', '123456789')))?.sourceName).toBeUndefined()
  expect(read(post(group + '<a href="/groups/other">Other</a>'))).toBeUndefined()
  expect(read(post(group + member + '<a href="/other">Other</a>'))).toBeUndefined()
})

it('accepts a link enclosing the player without a separate ID on the wrapper', () => {
  expect(read('<article>' + studio + '<a href="/reel/42/"><video></video></a></article>')).toMatchObject({
    clip: '42',
    scope: 'profile:design.lab',
  })
})

it.each([
  studio + player,
  studio + timestamp + player + '<video></video>',
  studio + timestamp + player + '<a href="/watch?v=43">Other</a>',
  studio + timestamp + player.replace('42', '43'),
  studio + timestamp + player.replace('<video', '<video data-reel-id="41"'),
  studio + timestamp.replace('Design.Lab', 'other') + player,
  studio + timestamp.replace('ref=feed', 'comment_id=123') + player,
  studio + '<a href="/watch?v=42&v=43">Today</a>' + player,
  studio + '<div data-ad-preview="message">' + timestamp + '</div>' + player,
  studio + '<blockquote>' + timestamp + '</blockquote>' + player,
  studio + '<article>' + timestamp + '</article>' + player,
  studio + '<a href="/watch?v=42">Today</a><video></video>',
  studio + '<h3>' + group + '</h3>' + timestamp + player,
  '<p>' + group + '</p>' + timestamp + player,
  '<article>' + studio + timestamp + player + '</article>',
  '<blockquote>' + studio + timestamp + player + '</blockquote>',
  '<div aria-hidden="true">' + studio + '</div>' + timestamp + player,
  '<div style="opacity:0">' + studio + '</div>' + timestamp + player,
  studio + '<div hidden>' + timestamp + '</div>' + player,
  studio.replace('/Design.Lab', 'https://web.facebook.com/Design.Lab') + timestamp + player,
  studio.replace('/Design.Lab', 'https://user@www.facebook.com/Design.Lab') + timestamp + player,
  studio.replace('/Design.Lab', '/settings') + timestamp + player,
])('rejects incomplete or ambiguous feed evidence %#', (body) => {
  expect(read('<article>' + body + '</article>')).toBeUndefined()
})

it.each(['/reel/43', '/watch?v=43', '/watch?v=42&v=43', '/other/videos/42'])(
  'rejects route conflicts at %s',
  (path) => {
    expect(read('<article>' + studio + timestamp + player + '</article>', path)).toBeUndefined()
  },
)

it('does not borrow a heading before the neighboring player mounts', () => {
  expect(
    read('<div role="dialog">' + player + '<div data-video-id="43">' + studio + '</div></div>', '/reel/42'),
  ).toBeUndefined()
})

it.each(['/watch/', '/videos/', '/reels/'])(
  'requires a corroborating permalink on the %s listing',
  (path) => {
    expect(read('<div>' + studio + player + '</div>', path)).toBeUndefined()
    expect(read('<div>' + studio + timestamp + player + '</div>', path)).toMatchObject({
      clip: '42',
      scope: 'profile:design.lab',
    })
  },
)
