import type { SiteInfo } from '../core/contracts'

type Region = SiteInfo['regions'][number] & { path: RegExp; selector: string; replace: boolean }

function area(
  id: string,
  en: string,
  vi: string,
  path: RegExp,
  selector: string,
  replace = false,
  defaultOn = true,
): Region {
  return { id, label: { en, vi }, path, selector, replace, defaultOn }
}

// Paths have no trailing slash except at the root.
const home = /^\/$/
const all = /^\//
const fb = /^\/(home\.php)?$/
const github = /^\/(feed)?$/
const reddit = 'shreddit-feed, #siteTable'
const notes =
  '[aria-label="Notes feed"], main [data-testid="notes-feed"], main.reader-nav-page div[class^="feed-"]:has(> div[class^="mosaic-"])'
const abc = /^\/(news(\/[a-z-]+)?)?$/i
const article = /^\/news\/[^/]+\/.+/
const nav = ':is(nav, [role="navigation"], [role="banner"], [role="complementary"])'
const shortcut = nav + ' a:not(article a, [role="article"] a, [role="log"] a, [role="dialog"] a)'
const entries = ['reel/', 'reels', 'watch/', 'watch?']
  .flatMap((link) => [shortcut + '[href^="/' + link + '"]', shortcut + '[href*="facebook.com/' + link + '"]'])
  .concat(shortcut + '[href="/watch"]', shortcut + '[href$="facebook.com/watch"]')
  .join(', ')

export const rules: (Omit<SiteInfo, 'regions'> & { regions: Region[] })[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    hosts: ['facebook.com', 'www.facebook.com', 'web.facebook.com', 'm.facebook.com'],
    regions: [
      area(
        'main-feed',
        'Home feed',
        'Bảng tin trang chủ',
        fb,
        '[role="feed"], #stream_pagelet, [data-pagelet="MainFeed"], div:has(> [data-pagelet="FeedUnit_0"]), [role="main"] div[data-dcm-id]:has([data-pagelet^="FeedUnit_"]), [role="main"] .x1hc1fzr.x1unhpq9.x6o7n8i, [role="main"] div[data-dcm-id]:has(> div[role="article"])',
        true,
      ),
      area(
        'home-stories',
        'Stories',
        'Tin',
        fb,
        '[data-pagelet*="Stories"], [aria-label="Stories"], [aria-label="Tin"][role="region"], [role="main"] div.xgmub6v:has(a[href*="/stories/"])',
      ),
      area(
        'groups-feed',
        'Groups overview',
        'Bảng tin tổng hợp các nhóm',
        /^\/groups\/feed$/,
        '[role="feed"]',
        true,
        false,
      ),
      area('reels', 'Reels and Watch shortcuts', 'Lối tắt Reels và Watch', all, entries),
    ],
  },
  {
    id: 'instagram',
    name: 'Instagram',
    hosts: ['instagram.com', 'www.instagram.com'],
    regions: [
      area(
        'main-feed',
        'Home feed',
        'Bảng tin trang chủ',
        home,
        'main [role="feed"], main div:has(> article), main article',
        true,
      ),
      area(
        'home-stories',
        'Stories',
        'Tin',
        home,
        'main [aria-label="Stories"], main ul:has(a[href^="/stories/"]), main .xw7yly9 > .xmnaoh6',
      ),
      area(
        'suggested-for-you',
        'Suggested accounts',
        'Tài khoản gợi ý',
        home,
        'main aside:has(a[href^="/explore/people"]), main div:has(> div > a[href^="/explore/people"])',
      ),
      area(
        'explore-suggestions',
        'Explore recommendations',
        'Gợi ý trong Khám phá',
        /^\/explore$/,
        'main a[href^="/p/"], main a[href^="/reel/"], main [role="grid"]',
      ),
    ],
  },
  {
    id: 'youtube',
    name: 'YouTube',
    hosts: ['youtube.com', 'www.youtube.com', 'm.youtube.com'],
    regions: [
      area(
        'feed',
        'Home, gaming and podcasts',
        'Trang chủ, trò chơi và podcast',
        /^\/(gaming|podcasts)?$/,
        'ytd-browse:not([hidden]), ytm-browse:not([hidden])',
        true,
      ),
      area(
        'shorts-button',
        'Shorts shortcut',
        'Lối tắt Shorts',
        all,
        'ytd-guide-entry-renderer:has(a:is([href^="/shorts"],[title="Shorts"])), ytd-mini-guide-entry-renderer:has(a:is([href^="/shorts"],[title="Shorts"])), ytm-pivot-bar-item-renderer:has(a:is([href^="/shorts"],[title="Shorts"]))',
      ),
      area(
        'explore-nav',
        'Explore menu',
        'Trình đơn Khám phá',
        all,
        'ytd-guide-section-renderer:has(a[href^="/gaming"]), ytd-guide-section-renderer:has(a[href^="/feed/trending"])',
      ),
      area(
        'end-screen-suggested',
        'End screen videos',
        'Video gợi ý cuối màn hình',
        all,
        '.ytp-fullscreen-grid, .ytp-ce-video, .ytp-endscreen-content',
      ),
      area(
        'sidebar-suggested',
        'Suggested videos',
        'Video đề xuất',
        all,
        'ytd-watch-next-secondary-results-renderer, ytm-watch-next-secondary-results-renderer',
      ),
      area(
        'comments',
        'Comments',
        'Bình luận',
        all,
        'ytd-comments, ytm-comment-section-renderer',
        false,
        false,
      ),
      area(
        'live-chat',
        'Live chat',
        'Trò chuyện trực tiếp',
        all,
        'ytd-live-chat-frame, ytm-live-chat-frame',
        false,
        false,
      ),
      area(
        'notifications',
        'Notifications',
        'Thông báo',
        all,
        'ytd-notification-topbar-button-renderer, ytm-notification-topbar-button-renderer',
        false,
        false,
      ),
      area(
        'subscriptions',
        'Subscriptions menu',
        'Trình đơn Kênh đăng ký',
        all,
        'ytd-guide-section-renderer:has(a[href="/feed/subscriptions"]):has(a[href^="/@"]), ytd-guide-entry-renderer:has(a[href="/feed/subscriptions"]), ytd-mini-guide-entry-renderer:has(a[href="/feed/subscriptions"])',
        false,
        false,
      ),
    ],
  },
  {
    id: 'reddit',
    name: 'Reddit',
    hosts: ['reddit.com', 'www.reddit.com', 'old.reddit.com'],
    regions: [
      area('feed', 'Front page', 'Trang chủ', /^\/(new|hot|rising|controversial|top|news)?$/, reddit, true),
      area('subreddit-feed', 'Community feeds', 'Bảng tin cộng đồng', /^\/r\/[\w-]+(\/top)?$/, reddit, true),
      area(
        'nav',
        'Old Reddit navigation tabs',
        'Thẻ điều hướng Reddit cũ',
        all,
        '#header .tabmenu, #sr-header-area',
      ),
      area('carousel', 'Gallery carousel', 'Băng chuyền ảnh', all, 'shreddit-gallery-carousel'),
      area('nav-sidebar', 'Left sidebar', 'Thanh bên trái', all, 'reddit-sidebar-nav', false, false),
      area(
        'sidebar',
        'Right sidebar',
        'Thanh bên phải',
        all,
        'body > .side, #right-sidebar-contents',
        false,
        false,
      ),
      area(
        'recently-viewed-links',
        'Recently viewed',
        'Vừa xem',
        all,
        'recent-posts, .side #recent-clicks, .side .spacer:has(.sidecontentbox .click-gadget)',
      ),
      area(
        'games-on-reddit',
        'Games',
        'Trò chơi',
        all,
        'faceplate-tracker[noun="games_drawer"], faceplate-tracker[noun="games_drawer"] + hr',
      ),
    ],
  },
  {
    id: 'twitter',
    name: 'X (Twitter)',
    hosts: ['x.com', 'www.x.com', 'twitter.com'],
    regions: [
      area(
        'home-timeline',
        'Home timeline',
        'Dòng thời gian trang chủ',
        /^\/(home)?$/,
        '[data-testid="primaryColumn"] section[role="region"], main section:has(li[data-index]), [aria-label="Home timeline"] section',
        true,
      ),
      area(
        'explore-posts',
        'Explore posts',
        'Bài viết trong Khám phá',
        /^\/explore$/,
        'main li[data-index]:has(article), [data-testid="primaryColumn"] [data-testid="cellInnerDiv"]:has(article)',
      ),
      area(
        'todays-news',
        'Today’s news',
        'Tin hôm nay',
        all,
        'aside section:has(a[href^="/i/trending/"]), [data-testid^="news_sidebar"]',
      ),
      area(
        'trending',
        'Trending topics',
        'Chủ đề thịnh hành',
        all,
        'aside section:has([data-testid="trend"]), aside section:has(a[href^="/search"]), [aria-label="Timeline: Trending now"]',
      ),
    ],
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    hosts: ['linkedin.com', 'www.linkedin.com'],
    regions: [
      area(
        'main-feed',
        'Home feed',
        'Bảng tin trang chủ',
        /^\/(feed(\/(foryou|network))?)?$/,
        'main .scaffold-finite-scroll, [componentkey^="container-update-list_mainFeed"], [componentkey^="container-update-list_NetworkFeed"]',
        true,
      ),
      area(
        'news-sidebar',
        'News sidebar',
        'Thanh tin tức',
        all,
        '#feed-news-module, [data-view-name="news-module"]',
      ),
    ],
  },
  {
    id: 'threads',
    name: 'Threads',
    hosts: ['threads.com', 'www.threads.com', 'www.threads.net'],
    regions: [
      area(
        'main',
        'Single column',
        'Một cột',
        home,
        '#barcelona-page-layout > div > div:not(.xedcshv):not(:has(.xedcshv)):has(article, a[href*="/post/"]), main > [role="feed"]:only-of-type, div:has(> [data-pagelet^="threads_logged_out_feed_"])',
        true,
      ),
      area(
        'multi-column-view',
        'Multiple columns',
        'Nhiều cột',
        home,
        '.xedcshv.xw2csxc.x10wlt62, main > [role="feed"]:not(:only-of-type)',
        true,
      ),
    ],
  },
  {
    id: 'bluesky',
    name: 'Bluesky',
    hosts: ['bsky.app'],
    regions: [
      area(
        'main',
        'Home feed',
        'Bảng tin trang chủ',
        home,
        '[data-testid="customFeedPage-feed"] > div > div:nth-of-type(2), [data-testid="homeScreen"] [role="feed"]',
        true,
      ),
    ],
  },
  {
    id: 'substack',
    name: 'Substack',
    hosts: ['substack.com'],
    regions: [
      area('main', 'Home feed', 'Bảng tin trang chủ', /^\/(home)?$/, notes, true),
      area('explore', 'Explore feed', 'Bảng tin Khám phá', /^\/explore(\/.+)?$/, notes, true),
    ],
  },
  {
    id: 'github',
    name: 'GitHub',
    hosts: ['github.com'],
    regions: [
      area(
        'dashboard',
        'Dashboard activity',
        'Hoạt động trên trang chủ',
        github,
        '#feed, #dashboard:not(:has(#feed)), dashboard-feed',
        true,
      ),
      area(
        'sidebar',
        'Dashboard sidebar',
        'Thanh bên trang chủ',
        github,
        '.feed-right-column, aside[aria-label="Explore repositories"]',
      ),
    ],
  },
  {
    id: 'hackernews',
    name: 'Hacker News',
    hosts: ['news.ycombinator.com'],
    regions: [
      area(
        'main',
        'Story and comment listings',
        'Danh sách bài và bình luận',
        /^\/(news|front|newest|newcomments|ask|show)?$/,
        '#bigbox table, table.itemlist',
        true,
      ),
    ],
  },
  {
    id: 'abc-news-au',
    name: 'ABC News Australia',
    hosts: ['abc.net.au', 'www.abc.net.au'],
    regions: [
      area(
        'news-home-feed',
        'Top stories',
        'Tin chính',
        abc,
        '#topStories, [data-component="Section"], [class*="HomeLocalIntegrated_headerTopStories__"]',
        true,
      ),
      area(
        'news-home-extra',
        'Additional home stories',
        'Tin khác trên trang chủ',
        abc,
        '[class*="HomeLocalIntegrated_spotlight__"], [class*="HomeLocalIntegrated_section5__"], #stateTopStories, #moreNews, #nationalAndWorld, #theBigPicture, #videoShorts, #aroundAustralia, #politics, #world, #business, #sport, #lifestyle, #entertainment, #editors-choice, [data-component="Recommendations"], [data-component$="Collection"], [data-component="NewsSummary"], [class*="Home_yourSayForYouGrid"], [class*="IndexPage_iviewRail"]',
      ),
      area(
        'home-sidebars',
        'Home sidebars',
        'Thanh bên trang chủ',
        abc,
        '[class*="Home_aside"], [class*="HomeLocalIntegrated_aside"], [data-component="Sidebar"]',
      ),
      area(
        'article-sidebars',
        'Article sidebars',
        'Thanh bên bài viết',
        article,
        '[class*="Article_aside"], article aside',
      ),
      area(
        'article-footer-stories',
        'Related stories',
        'Tin liên quan',
        article,
        '[data-component="TopStories"], [data-component="LatestStories"]',
      ),
    ],
  },
]

export const sites: SiteInfo[] = rules.map(({ regions, ...site }) => ({
  ...site,
  regions: regions.map(({ id, label, defaultOn }) => ({ id, label, defaultOn })),
}))
