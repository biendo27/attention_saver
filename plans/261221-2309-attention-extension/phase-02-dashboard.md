---
phase: 2
title: dashboard
status: pending
priority: P1
dependencies: [1]
---
# The daily goal first

- [x] Own only src/dashboard and tests/dashboard in a dedicated worktree. Use the common contract with the authorized UI actions. Match the attached bilingual preview. Use real landscape photos, restrained type, a large goal and a single primary action.
- [x] Include simple goal entry with an optional URL, completion, editing and creating another. Expose the clock, named greeting, weather, daily image, daily quote, quick links, search, tasks, notes, customizable visibility, focus mode, Pomodoro and time statistics. Secondary panels stay closed by default.
- [x] Provide keyboard navigation, feedback and responsive layout including long Vietnamese input. Offline operation except requested network features. Editing survives expected save/refresh cycles.

Verify with Vitest for logic and integrated Playwright for navigation, empty, error and saved states. Compare screenshots to the approved direction. A new label must be supplied in both dictionaries without changing the storage model.
