// Each scenario contains a target and a neighboring function that must survive.
export const fixtures: Record<string, Record<string, [string, string]>> = {
  facebook: {
    'main-feed': ['/', '<div role="feed" id="hit"></div><div data-dcm-id="chat" id="keep"></div>'],
    'home-stories': [
      '/home.php',
      '<section aria-label="Stories" id="hit"></section><section aria-label="Composer" id="keep"></section>',
    ],
    'groups-feed': ['/groups/feed/', '<div role="feed" id="hit"></div><nav id="keep"></nav>'],
    marketplace: [
      '/',
      '<nav><a href="/marketplace/?ref=nav" id="hit"></a><a href="/groups/" id="keep"></a></nav>',
    ],
    gaming: [
      '/groups/books/',
      '<div role="banner"><a href="https://web.facebook.com/gaming/play/" id="hit"></a><a href="/" id="keep"></a></div>',
    ],
    reels: [
      '/messages/',
      '<nav><a href="/reels/" id="hit"></a></nav><aside role="complementary"><div role="log"><a href="/reels/" id="keep"></a></div></aside>',
    ],
  },
  instagram: {
    'main-feed': ['/', '<main><article id="hit"></article></main><nav id="keep"></nav>'],
    'home-stories': [
      '/',
      '<main><div aria-label="Stories" id="hit"></div><article id="keep"></article></main>',
    ],
    'suggested-for-you': [
      '/',
      '<main><aside id="hit"><a href="/explore/people/"></a></aside><aside id="keep"></aside></main>',
    ],
    'explore-suggestions': [
      '/explore/',
      '<main><a href="/p/2/" id="hit"></a><a href="/messages/" id="keep"></a></main>',
    ],
  },
  youtube: {
    feed: ['/gaming', '<ytd-browse id="hit"></ytd-browse><header id="keep"></header>'],
    'shorts-button': [
      '/watch',
      '<ytd-guide-entry-renderer id="hit"><a href="/shorts/"></a></ytd-guide-entry-renderer><a href="/shorts/" id="keep"></a>',
    ],
    'explore-nav': [
      '/',
      '<ytd-guide-section-renderer id="hit"><a href="/gaming"></a></ytd-guide-section-renderer><ytd-guide-section-renderer id="keep"></ytd-guide-section-renderer>',
    ],
    'end-screen-suggested': ['/watch', '<div class="ytp-ce-video" id="hit"></div><video id="keep"></video>'],
    'sidebar-suggested': [
      '/watch',
      '<ytd-watch-next-secondary-results-renderer id="hit"></ytd-watch-next-secondary-results-renderer><video id="keep"></video>',
    ],
    comments: [
      '/watch',
      '<ytd-comments id="hit"></ytd-comments><ytd-live-chat-frame id="keep"></ytd-live-chat-frame>',
    ],
    'live-chat': [
      '/watch',
      '<ytd-live-chat-frame id="hit"></ytd-live-chat-frame><ytd-comments id="keep"></ytd-comments>',
    ],
    notifications: [
      '/',
      '<ytd-notification-topbar-button-renderer id="hit"></ytd-notification-topbar-button-renderer><button id="keep"></button>',
    ],
    subscriptions: [
      '/',
      '<ytd-guide-entry-renderer id="hit"><a href="/feed/subscriptions"></a></ytd-guide-entry-renderer><a id="keep" href="/feed/history"></a>',
    ],
  },
  reddit: {
    feed: ['/hot/', '<shreddit-feed id="hit"></shreddit-feed><nav id="keep"></nav>'],
    'subreddit-feed': ['/r/books/top/', '<shreddit-feed id="hit"></shreddit-feed><nav id="keep"></nav>'],
    nav: ['/', '<div id="header"><ul class="tabmenu" id="hit"></ul><input id="keep"></div>'],
    carousel: ['/', '<shreddit-gallery-carousel id="hit"></shreddit-gallery-carousel><img id="keep">'],
    'nav-sidebar': ['/', '<reddit-sidebar-nav id="hit"></reddit-sidebar-nav><nav id="keep"></nav>'],
    sidebar: ['/', '<div class="side" id="hit"></div><div class="content" id="keep"></div>'],
    'recently-viewed-links': ['/', '<recent-posts id="hit"></recent-posts><article id="keep"></article>'],
    'games-on-reddit': [
      '/',
      '<faceplate-tracker noun="games_drawer" id="hit"></faceplate-tracker><faceplate-tracker noun="search" id="keep"></faceplate-tracker>',
    ],
  },
  twitter: {
    'home-timeline': [
      '/home',
      '<main data-testid="primaryColumn"><section role="region" id="hit"></section><form id="keep"></form></main>',
    ],
    'explore-posts': [
      '/explore',
      '<main><ul><li data-index="0" id="hit"><article></article></li><li data-index="1" id="keep"></li></ul></main>',
    ],
    'todays-news': ['/home', '<aside data-testid="news_sidebar" id="hit"></aside><aside id="keep"></aside>'],
    trending: [
      '/home',
      '<aside><section id="hit"><a href="/search?q=test"></a></section><section id="keep"></section></aside>',
    ],
  },
  linkedin: {
    'main-feed': [
      '/feed/network/',
      '<main><div class="scaffold-finite-scroll" id="hit"></div><button id="keep"></button></main>',
    ],
    'news-sidebar': ['/feed/', '<div data-view-name="news-module" id="hit"></div><aside id="keep"></aside>'],
  },
  threads: {
    main: ['/', '<main><div role="feed" id="hit"></div><nav id="keep"></nav></main>'],
    'multi-column-view': [
      '/',
      '<main><div role="feed" id="hit"></div><div role="feed"></div><nav id="keep"></nav></main>',
    ],
  },
  bluesky: {
    main: [
      '/',
      '<main data-testid="homeScreen"><div role="feed" id="hit"></div><form id="keep"></form></main>',
    ],
  },
  substack: {
    main: ['/home', '<div id="hit" aria-label="Notes feed"></div><form id="keep"></form>'],
    explore: ['/explore/books', '<div id="hit" aria-label="Notes feed"></div><aside id="keep"></aside>'],
  },
  github: {
    dashboard: ['/', '<dashboard-feed id="hit"></dashboard-feed><aside id="keep"></aside>'],
    sidebar: ['/feed', '<aside class="feed-right-column" id="hit"></aside><aside id="keep"></aside>'],
  },
  hackernews: { main: ['/news', '<table class="itemlist" id="hit"></table><table id="keep"></table>'] },
  'abc-news-au': {
    'news-home-feed': ['/news', '<div data-component="Section" id="hit"></div><header id="keep"></header>'],
    'news-home-extra': [
      '/news/nsw',
      '<div data-component="Recommendations" id="hit"></div><nav id="keep"></nav>',
    ],
    'home-sidebars': ['/news', '<aside data-component="Sidebar" id="hit"></aside><main id="keep"></main>'],
    'article-sidebars': [
      '/news/2026-02-01/title/123',
      '<article><aside id="hit"></aside><p id="keep"></p></article>',
    ],
    'article-footer-stories': [
      '/news/2026-02-01/title/123',
      '<div data-component="LatestStories" id="hit"></div><footer id="keep"></footer>',
    ],
  },
}
