---
phase: 6
title: facebook-playback
status: completed
priority: P1
dependencies: [5]
---
# Signed-in Facebook and stronger reminders

- [x] Locate both home page shortcuts, the posts region and the video player on the tab the user supplied. Keep personal content out of tests and the repository.
- [x] Diagnose the 03:00 stall on a focused Reel. A loaded MediaSourceHandle had no URL. The previous eligibility check rejected it.
- [x] Update the brief bilingual challenge and Facebook defaults. Recognize a loaded handle as an individual video and preserve call exemptions.
- [x] Prove the repair with a worker-backed media test, a real foreground wait, an isolated trial on signed-in Facebook and regression checks for ordinary sources, navigation and staged media.
- [x] Review the diff and test evidence. Verify that a new handle or Reel cannot reuse a previous wait.
- [x] Update the local installation and instructions, check the archive and clean temporary test resources.

The local 1.0.0 ZIP remains available for rollback. Do not install extensions, change browser settings, collect account data or publish anything.
