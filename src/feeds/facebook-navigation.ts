// Never hide shared destinations in posts, searches, chats or open dialogs.
const navigation = ':is(nav, [role="navigation"], [role="banner"], [role="complementary"])'
const content =
  ':is(article, [role="article"], [role="log"], [role="dialog"], [role="search"], [role="listbox"], [data-pagelet*="Chat"], [data-pagelet*="Messenger"]) a'
const item = ':is(li, [role="listitem"], [role="tab"])'
const origins =
  ':is([href^="https://www.facebook.com/"], [href^="https://web.facebook.com/"], [href^="https://facebook.com/"], [href^="https://m.facebook.com/"])'

// Match full path segments in both relative and absolute navigation links.
function shortcut(paths: string[], includeChildren = false) {
  const forms = paths.flatMap((path) =>
    includeChildren ? [path, path + '?', path + '/'] : [path, path + '?', path + '/', path + '/?'],
  )
  function links(absolute: boolean) {
    return forms
      .map((form) => {
        const prefix = form.endsWith('?') || (includeChildren && form.endsWith('/'))
        const operator = absolute ? (prefix ? '*=' : '$=') : prefix ? '^=' : '='
        return `[href${operator}"${absolute ? 'facebook.com' : ''}/${form}"]`
      })
      .join(', ')
  }
  return `a:is(${links(false)}, ${origins}:is(${links(true)})):not(${content})`
}

export const shortcuts = {
  reels: shortcut(['reel', 'reels', 'watch'], true),
  marketplace: shortcut(['marketplace']),
  gaming: shortcut(['gaming', 'gaming/play', 'games']),
}

export function hideShortcut(link: string) {
  // Hide the flex item too, without collapsing nested menus or an unrelated link.
  const slot = `${item}:has(${link}):not(:has(${item}, a[href]:not(${link})))`
  return `${navigation} ${link}, ${navigation} ${slot}`
}

export function centerShortcuts(active: { id: string }[]) {
  const selected = Object.entries(shortcuts)
    .filter(([id]) => active.some((region) => region.id === id))
    .map(([, link]) => link)
  if (!selected.length) return ''
  const list = `:is(header, [role="banner"]) :is(nav, [role="navigation"]) > ul:has(> li :is(${selected.join(', ')}))`
  return `
    ${list} { justify-content:center !important; column-gap:8px !important }
    ${list} > li { margin-inline:0 !important }
  `
}
