---
title: "Attention for Chrome"
description: "Put the chosen daily goal one click away and interrupt unplanned Facebook video sessions."
status: completed
priority: P1
effort: 8h
branch: main
tags: [feature, frontend]
created: 2026-12-21
---
# Attention for Chrome

## Delivery

The [1.0.1 Facebook follow-up](./phase-06-facebook-playback.md) covers the stronger bilingual prompts and signed-in Reels playback. See the [1.0.1 test report](../reports/facebook-1.0.1.md), [installation guide](../../docs/huong-dan.md) and [original 1.0.0 verification](../reports/attention-verification.md). The phase files and `ak plan status` track completion. The initial scaffolding table is a snapshot from plan creation.

## Objective

Build a personal Chrome extension whose new tab, feed replacements and Facebook pause screen return to the same priority in one click. Follow the [approved preview](https://github.com/biendo27/attention_saver/blob/1ca5dc9c3adb2dda0b7ef81540d1c8c0a4cec604/plans/visuals/explain-attention.html). Use the [setup](./phase-01-start.md), [dashboard](./phase-02-dashboard.md), [filters](./phase-03-site-filters.md), [video](./phase-04-facebook-video.md) and [delivery](./phase-05-delivery.md) checklists as the live work list.

## Phases

| # | Phase | Status |
|---|-------|--------|
| 1 | [Phase 1: Start](./phase-01-start.md) | Pending |

## Acceptance

- One visible daily goal can be added, edited, checked, cleared or replaced. It expires at 04:00 local, even unfinished. One action opens an optional work URL and starts or continues a single focus interval.
- Retain the selected new tab features, optional host access for twelve site filters, regional choices, custom quote lists with CSV, light/dark themes and timed feed snoozing.
- Protect each Facebook video separately, with a blunt question and the actual priority. Only after 180 focused seconds may a user choose playback. Keep other Facebook functions accessible.
- English is the default. Switch to Vietnamese exclusively through the toolbar popup. User-entered data survives language changes and versioned storage upgrades.
- Deliver a locally installable folder, archive, test evidence and limitations. Local Git only. Do not publish, transfer existing data, change personal browser settings or use private accounts.

## Validation log

Confirmed after the interactive mockup and revisions. No pre-existing extension code or remote, no GitHub or account-based sync. Existing AgentKit files stay separate. Five work areas isolate independent owners and let them share one small typed contract. The controller owns integration and verification. The whole-application review runs in a new, isolated session.

## Red Team Review

The three plan reviewers identified fourteen observations including overlapping ones. The two critical video timing and identity risks are addressed in the Facebook checklist. Accepted the remaining concerns about privacy, authorization, coverage, rollover, worker restarts, persistence and control ownership in the foundation and feed checklists. Use a closed shadow tree instead of an externally reachable extension page to isolate visible text from ordinary site DOM access. No claim of protection from the browser owner or privileged extensions.

The approved preview, scope, five phase files and integration owners were cross-checked. Runtime assertions remain acceptance tests because this project starts without code. No scope conflicts remain. The user explicitly waived external GitHub work.
