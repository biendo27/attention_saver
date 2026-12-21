---
phase: 3
title: site-filters
status: pending
priority: P1
dependencies: [1]
---
# Feed controls

- [x] Own src/feeds and tests/feeds. Implement an independent catalog for Facebook, Instagram, YouTube, Reddit, X, LinkedIn, Threads, Bluesky, Substack, GitHub, Hacker News and ABC News Australia. Follow the feature coverage in the public News Feed Eradicator lists using original rules and code.
- [x] Handle changing routes, DOM reinsertion, toggles, revocation and reversible masking. Keep unselected areas, search, individual posts, group reading, chat and site navigation intact. Hide Facebook home feed, home stories and Reels navigation. No shared selector can disable the video gate.
- [x] Add English and Vietnamese regional settings, timed hold-to-snooze per site, theme selection, built-in and custom lists, CSV import/export, local quotes and a minimal feed replacement with the current goal and return button. Content scripts use native DOM only.

Verify positive and negative paths for each site, CSV round-trips and snoozing. Test both language entries. For a new region change its site catalog, labels and fixtures, leaving registration, video and settings logic untouched. Treat upstream UI changes as expected maintenance. Never fetch remote rules at runtime.

Use one positive and one neighboring negative check for the region types in the following [public reference inventory](https://github.com/jordwest/news-feed-eradicator-lists/tree/8a8a5ed898cae2402633cfa757392fe02cdd49e2). Keep implementation independent. Expose the regional settings component to the extension dashboard, with host-access handling supplied by the coordinator. Live permission changes reapply to open tabs and undo prior masking on disable.

| Site | Required region coverage |
|---|---|
| Facebook | Home, Stories, aggregate Groups feed, Reels entry points |
| Instagram | Home, Stories, suggestions, Explore recommendations |
| YouTube | Home, Shorts shortcut, Explore menu, end suggestions, sidebar suggestions, comments, live chat, notifications, subscriptions |
| Reddit | Front page, community listing, legacy navigation, gallery, left/right sidebars, recent activity, games |
| X | Home, Explore recommendations, news, trends |
| LinkedIn | Main feed, news |
| Threads | Single column and multiple columns |
| Bluesky | Home |
| Substack | Home, Explore |
| GitHub | Dashboard activity, sidebar |
| Hacker News | Front page |
| ABC News Australia | Main and secondary home lists, home sidebar, article sidebar and related stories |
