---
phase: 5
title: delivery
status: pending
priority: P1
dependencies: [2, 3, 4]
---
# Integrated acceptance

- [ ] The controller inspects each worktree diff before integration and runs focused checks after merging. Own tests/e2e, docs, plans, deliverables and final integration. Use pnpm typecheck, pnpm test, pnpm build, pnpm e2e and pnpm zip under the host gate.
- [ ] Verify the production build with Chromium using a fresh profile, site-shaped integration fixtures, actual media and accessible public pages. Separate fixture results from live checks. Test for accidental access without grant, lost grants, delayed insertion, history, fail-closed video, visibility and focus, clock rollover, popup language switching, routes and preserved data.
- [ ] Inspect screenshots, exercise real controls, obtain fresh independent review, address blockers and re-check affected behavior. Confirm compiled files contain no private data or development endpoints.
- [ ] Verify archive extraction and load. Provide setup, permissions, source credits, risk notes and a short manual signed-in checklist. Clean only temporary assets and processes created by this run. Keep reproducible source and final install artifacts.

No public releases, logins, personal profile modifications or external issue actions. Document site-specific limits and a rollback path through Chrome's extension page.
