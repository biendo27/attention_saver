---
phase: 1
title: Start
status: in-progress
priority: P1
dependencies: []
---
# Foundation and integration contracts

- [ ] Configure pnpm, WXT, React, TypeScript, Vitest and Playwright. Create extension icons and licensed offline images. Keep static assets in public and the shared code in src/core.
- [ ] Define versioned local data, typed messages, and language support. Only trusted extension contexts access full data. Content receives a minimal view, with private notes, task lists and destination URL excluded. Only accept supported origins, actions and HTTP(S) work links.
- [ ] Own src/entrypoints, src/core, tests/core, manifest, packages and build/test configuration. Register scripts per optional site grant at document start, reconcile grants and revocation on changes and restart. Weather queries are opt-in by city. No tracking, remote code or personal profile access.
- [ ] Serialize changes in the background. Handle day boundaries, idle worker restarts, pause, resume, breaks, real focus statistics and work links without duplicated timers. Detect stale/incompatible state and avoid destructive overwrites.

Test the clock, migrations and concurrent actions in Vitest. Inspect the generated manifest and background on Chromium. Separate optional browser grants from saved toggle states. A failed install is reversible by disabling the extension in the separate test profile.

The background coordinator owns the popup and site permission plumbing initiated by explicit UI gestures. Only twelve catalog host groups and optional Open-Meteo hosts are eligible. Denied or withdrawn grants stop registration, live masking, timers and site messages. Never disclose search or weather data before the user submits. Set TRUSTED_CONTEXTS before any data access and validate caller role, top frame and grant. Send no links or private lists to hosts. Use isolated, closed roots with plain text, no goal in attributes or events and test host-visible DOM.

On each read, startup and alarm, derive the local calendar date at 04:00, reject stale goal edits and reconcile alarms and registrations. Record focus before opening a tab. One active timer and a request identity prevent duplicate sends. Errors must be visible and recoverable. User mutations trigger state updates across open tabs, while stats store only elapsed focus.
