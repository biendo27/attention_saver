const collapsible = 'ytd-guide-collapsible-section-entry-renderer'
const entry = 'ytd-guide-entry-renderer, ytd-mini-guide-entry-renderer'

// Match route boundaries so that channel names like /gamingwithfriends stay visible.
function route(path: string) {
  return `[href="${path}"], [href^="${path}/"], [href^="${path}?"], [href^="${path}#"]`
}

const explore = `a:is(${route('/gaming')}, ${route('/feed/trending')})`
const subscriptions = `a:is(${route('/feed/subscriptions')})`
const shorts = `a:is(${route('/shorts')}, [title="Shorts"]:not([href]), [title="Shorts"][href=""])`

// YouTube can put Home, You, Subscriptions and Explore in one outer section.
// Hide only a dedicated leaf group. In a mixed guide, hide the matching row.
function menu(link: string, other: string) {
  const shared = `${collapsible}, a[href="/"], a[href^="/feed/you"], a[href^="/feed/history"], ${shorts}, ${other}`
  const group = `:is(ytd-guide-section-renderer, ${collapsible}):has(${link}):not(:has(${shared}))`
  return `${group}, :is(${entry}):has(> ${link})`
}

export const youtubeNavigation = {
  shorts: `:is(${entry}, ytm-pivot-bar-item-renderer):has(${shorts})`,
  explore: menu(explore, `${subscriptions}, a[href^="/@"]`),
  subscriptions: menu(subscriptions, explore),
}
