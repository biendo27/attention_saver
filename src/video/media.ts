export const dedicated = () =>
  /^\/(?:reels?|watch|videos?|video\.php|share\/[rv]|[^/]+\/videos)(?:\/|$)/i.test(location.pathname)

export const excludedRoute = () =>
  /^\/(?:messages|messenger|calls?|videochat|videocall|rooms|search)(?:\/|$)/i.test(location.pathname)

export function exempt(video: HTMLVideoElement) {
  if (excludedRoute() || (typeof MediaStream !== 'undefined' && video.srcObject instanceof MediaStream))
    return true
  if (
    video.closest(
      '[contenteditable="true"],form,[data-pagelet*="Chat"],[data-pagelet*="Messenger"],[data-pagelet*="Composer"],[data-pagelet*="Call"]',
    )
  )
    return true
  // Facebook post dialogs include one or more reply forms. File pickers in
  // those forms belong to comments and cannot exempt the post's player.
  const dialog = video.closest('[role="dialog"]')
  if (!dialog) return false
  const composerContains = (selector: string) =>
    Array.from(dialog.querySelectorAll(selector)).some(
      (field) => field.closest('form,[role="form"],[role="dialog"]') === dialog,
    )
  return composerContains('[contenteditable="true"][role="textbox"]') && composerContains('input[type=file]')
}

export const itemAttributes = [
  'data-video-id',
  'data-reel-id',
  'data-item-id',
  'data-post-id',
  'data-ft',
  'data-videoid',
]

// Only the comments panel on a permalink with an explicit Reel ID is UI.
// Keep the query, other fragments and ambiguous routes in the clip key.
function clipUrl() {
  return location.hash === '#comments' && /^\/reels?\/\d+\/?$/.test(location.pathname)
    ? location.href.slice(0, -location.hash.length)
    : location.href
}

function clipLink(video: HTMLVideoElement) {
  return (
    video.closest('a[href]') ??
    video
      .closest('[role=article],article')
      ?.querySelector('a[href*="/reel/"],a[href*="/videos/"],a[href*="/watch?"]')
  )
}

export function identity(video: HTMLVideoElement) {
  const sources = Array.from(video.querySelectorAll('source'), (s) =>
    s.getAttribute('src')?.trim() ? s.src : '',
  )
  const declared = video.getAttribute('src')?.trim() ? video.src : sources.find(Boolean) || ''
  const provider = video.srcObject
  const loaded = video.readyState >= HTMLMediaElement.HAVE_METADATA
  const link = clipLink(video)
  const key = JSON.stringify([
    clipUrl(),
    video.poster,
    sources,
    link?.getAttribute('href'),
    ...itemAttributes.map((key) => video.closest(`[${key}]`)?.getAttribute(key)),
  ])
  return {
    key,
    // Worker-backed Reels have no URL. Compare the handle by reference, outside
    // the JSON key, so two different videos cannot both serialize to {}.
    provider,
    declared,
    current: video.currentSrc,
    // Chromium can retain the previous currentSrc after load() empties a player.
    // Neither that stale URL nor a shared thumbnail identifies the next clip.
    eligible: provider
      ? loaded && typeof MediaSourceHandle !== 'undefined' && provider instanceof MediaSourceHandle
      : !!(declared || (video.currentSrc && loaded)),
  }
}

// The poster and play controls can be in a sibling stacking context above
// the video. Lift the cover only to their shared, player-sized frame.
export function inlineFrame(video: HTMLVideoElement) {
  const owner = video.closest('[data-video-id]')
  const controls = owner?.querySelector('[role=group] > [role=presentation]')
  if (!owner || !controls || owner.querySelectorAll('video').length !== 1) return
  let frame = controls.parentElement
  while (frame && frame !== owner && !frame.contains(video)) frame = frame.parentElement
  if (!frame || frame === video.parentElement || getComputedStyle(frame).position === 'static') return
  const box = video.getBoundingClientRect()
  const target = frame.getBoundingClientRect()
  if (
    Math.abs(box.left - target.left) < 2 &&
    Math.abs(box.top - target.top) < 2 &&
    Math.abs(box.width - target.width) < 2 &&
    Math.abs(box.height - target.height) < 2
  )
    return frame
}

export function area(video: HTMLVideoElement) {
  const box = video.getBoundingClientRect()
  const w = Math.min(innerWidth, box.right) - Math.max(0, box.left)
  const h = Math.min(innerHeight, box.bottom) - Math.max(0, box.top)
  if (
    w <= 0 ||
    h <= 0 ||
    video.closest('[hidden],[aria-hidden=true]') ||
    getComputedStyle(video).visibility === 'hidden' ||
    video.parentElement?.checkVisibility?.({ opacityProperty: true }) === false
  )
    return 0
  return w * h >= 0.25 * Math.min(innerWidth, box.width) * Math.min(innerHeight, box.height) ? w * h : 0
}

// A DOM move or an A → B → A mutation must revoke the old generation even
// when both endpoints have identical values by the time the observer runs.
export function replaced(video: HTMLVideoElement, records: MutationRecord[]) {
  return records.some((record) => {
    if (record.type === 'childList')
      return Array.from(record.removedNodes).some(
        (node) =>
          node.contains(video) || (video.contains(record.target) && node instanceof HTMLSourceElement),
      )
    const attr = record.attributeName
    const target = record.target
    if (!attr || !(target instanceof Element) || record.oldValue === null) return false
    if (target.getAttribute(attr) === record.oldValue) return false
    if (attr === 'src' || attr === 'poster') return video.contains(target)
    if (attr === 'href')
      return (
        target === clipLink(video) ||
        (target instanceof HTMLAnchorElement &&
          /\/(?:reel\/|videos\/|watch\?)/.test(record.oldValue) &&
          !video.closest('a[href]') &&
          !!video.closest('[role=article],article')?.contains(target) &&
          !clipLink(video))
      )
    return itemAttributes.includes(attr) && target.contains(video)
  })
}
