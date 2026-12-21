---
phase: 4
title: facebook-video
status: pending
priority: P1
dependencies: [1]
---
# One wait for one Facebook video

- [x] Own src/video and tests/video. Match dedicated Reel, Reels, Watch and video URLs, direct links, single-page navigation and history. Support embedded native videos in groups and on profiles with a local mask so the rest stays usable. Exclude messaging, calls and search from broad masking.
- [x] Immediately block visuals and playback, including dynamically inserted media. Never rely on hiding navigation alone. Show only the approved terse challenge, actual goal, return action and remaining time. Provide empty and completed goal copy. Never disclose user input as HTML.
- [x] Count 180 seconds only with a visible, focused window and the chosen video. Allow one active wait, pause on tab change and blur, resume on focus. Require explicit playback, bind to one video identity, re-lock on the next item including node reuse. No bypass through a feed snooze. Dispose listeners, timers and masks on exit.

Test focus boundaries, direct links, route and source replacement, muted autoplay, multiple simultaneous players and unrelated Facebook surfaces. Test the actual production duration in Chromium. When identity is uncertain, keep an unknown next video locked.

Use document-local monotonic eligible intervals. Handle focus, visibility, pagehide and restored documents conservatively. Only the visible, focused window can accrue, and a single selected player on that page. Bind permission to the current item, route, source and generation, rechecking before and after asynchronous work. Reject any changed identity and never transfer a ready state to another clip. Verify simultaneous tabs and sleep, closed shadow rendering, removed or reused nodes, delayed callbacks and a background restart.
