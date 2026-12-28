# Developing Attention

[User guide](./README.md) · [Privacy policy](./privacy.md) · [Credits and licenses](./credits.md)

Attention connects the goal on a new tab to the reminder on a filtered feed. The two views share the same task and timer. A site should only receive the information needed to show its reminder.

## Set up and build

Use the pnpm version in [package.json](../package.json). Use the [Node.js version tested in CI](../.node-version) on Linux. The [WXT configuration](../wxt.config.ts) defines Chrome compatibility, Manifest V3 permissions and the extension page security policy.

Run `make help` from the repository root for the [development and delivery commands](../Makefile). Use GNU Make, unzip and the [Linux browser dependencies](#test-the-right-build). In an AgentKit workspace, prefix heavy commands with `ak host gate --`.

```sh
make setup browser
make dev
```

Stop the development server before running `make ci`. Use `make candidate` to include Store screenshots. Both commands leave your installed `release/attention` untouched.

Use `pnpm dev` for interactive changes. Use the production output in `.output/chrome-mv3` for acceptance checks. Keep `pnpm-lock.yaml` in sync with dependency changes.

## Branches and releases

Attention follows [Gitflow](https://nvie.com/posts/a-successful-git-branching-model/). The default branch is `develop`. Keep `main` for production, `gh-pages` for the [public site](#publish-the-privacy-policy), and private plans, profile data and credentials outside commits.

| Work              | Start at       | Branch                                                                                  | PR base                           |
| ----------------- | -------------- | --------------------------------------------------------------------------------------- | --------------------------------- |
| Feature           | Latest develop | `feature/short-name`                                                                    | develop                           |
| Maintenance       | Latest develop | `fix/`, `docs/`, `test/`, `chore/`, `perf/`, `refactor/`, `ci/`, `build/` or Dependabot | develop                           |
| Release           | Tested develop | `release/X.Y.Z`                                                                         | main                              |
| Stabilization     | Active release | `fix/`, `docs/` or `test/`                                                              | That release                      |
| Production repair | Latest main    | `hotfix/X.Y.Z`                                                                          | main                              |
| Back-merge        | Released main  | `main` or `sync/...` containing main                                                    | develop and newer active releases |

Start from a clean working tree. Use lowercase slugs. This example starts a focus shortcut.

```sh
git fetch origin
git switch --no-track -c feature/focus-shortcut origin/develop
# Implement, test and commit.
git push -u origin HEAD
gh pr create --draft --base develop
```

Use a Conventional Commit title. Include the checks run and any permission, storage or sharing changes. Review the diff, resolve conversations, mark ready, and wait for **Gitflow / <target>** and **Verify extension** on the latest revision. Merge with a merge commit to preserve ancestry. Never squash, rebase a shared branch, or push directly to protected branches. Delete the short-lived branch after merge. Preserve both long-lived branches. The [Branch policy workflow](../.github/workflows/gitflow.yml) checks PRs sharing a head when CI is requested. Target pushes, daily reconciliation and manual dispatch refresh all open PRs. The trusted script comes from main, so the head filter takes effect after its production release. If two PRs share a commit and one blocks the other, close the invalid PR and run `gh workflow run gitflow.yml --ref develop` to refresh. Run `bash tests/release/gitflow.sh` to check branch policy offline.

### Choose CI coverage

The [CI workflow](../.github/workflows/ci.yml) runs a separate **Draft verification** check. Mark the PR ready to request **Verify extension** on the merge result. Editing a title or description leaves any running verification alone. Changing the target branch requests a fresh check.

- On develop, [scope selection](../scripts/ci-scope.sh) checks both sides of renames. Documentation and community changes get local link and configuration checks. Pages changes also render the privacy policy with Pandoc and check both pages at mobile and desktop widths in Chrome.
- Changes confined to PR titles, labels or dependency branch automation run workflow and policy checks. Other develop drafts run tooling checks, unit tests and ZIP verification. A ready PR or develop push also gets browser coverage. New test files, changes to the selector, mixed changes and unknown dependencies default to the full suite.
- A narrow [allowlist](../scripts/ci/impact.py) covers dashboard styles, video, quote data and [specific dependency updates](../scripts/ci/dependency.rb). CI builds the base in isolation and compares extracted file hashes. Only a tool update with an unchanged package can omit the browser suite. Unexpected outputs, lifecycle changes or new dependency edges restore full coverage. Dependabot groups low-risk minor and patch releases by purpose. A grouped change that cannot be classified runs the full suite.
- Each runner checks the same ZIP and verifies the exact Playwright IDs assigned to it. Skipped, missing, retried and duplicate tests fail verification. Apply `full-ci` to request all tests, the packages and Store previews. Remove it before the next push to restore automatic selection.
- A develop merge always rebuilds the ZIP for product changes. It can reuse [PR evidence](../scripts/ci/evidence.py) only for eligible same-repository merges with matching parents, tree, inventory, toolchain and selected tests. A first-attempt green ready check must be less than 24 hours old. Missing evidence triggers fresh tests. CI never executes a downloaded PR artifact with write permissions.
- Main, release targets, tags and manual runs retain full verification. Live checks remain opt-in. Retry the original run after transient failures on a version bump. A same-version push cannot publish a missed release. Code fixes require another authorized version.

### Run the checks locally

Run `make help` to see every target. Install Python 3.10+, Ruby, jq, ShellCheck and Bash alongside the build tools. Use actionlint 1.7.12 for `make ci-lint`. CI verifies the download checksum and ignores only the unsupported concurrency queue key. Use Chrome and Pandoc for `make pages`.

| Command | Purpose |
| --- | --- |
| `make community`, `make pages` | Check local links, issue forms and rendered pages |
| `make ci-lint ci-rules` | Lint workflows and test shell, Store and Gitflow behavior offline |
| `make setup ci-quick` | Include Playwright discovery, format, types, unit tests and ZIP checks |
| `make ci-scope BASE=origin/develop` | Preview the coverage tier for committed changes |
| `make package ci-plan BASE=origin/develop` | Generate a local browser plan from a clean checkout without remote evidence |
| `make ci-browser` | Install Chromium and any missing Xvfb tools on Ubuntu |
| `make ci-shard SHARD=1/2 PLAN=browser-plan.json` | Run one of two planned shards. Repeat with 2/2. Omit PLAN for all specs. |
| `make ci`, `make candidate` | Run the full suite serially, optionally including Store screenshots |

### Measure browser performance

Use `make ci-times RUNS="123 456"` for job and browser seconds, status and attempt. Omit RUNS for recent history. `make ci-health` summarizes failures, retries, median and p95 duration, queue time and runner seconds. These reports require an authenticated GitHub CLI. Scheduled CI also reports trends and runs the full inventory on a changed develop commit. A failed scheduled check disables selective coverage and reuse until the next successful audit.

Use `make benchmark` on a pushed branch or apply `benchmark-ci` to compare one through four runners on one ZIP. `make benchmark-history` or the `benchmark-history` PR label uses five first-parent revisions and 50 browser jobs. The [benchmark](../.github/workflows/benchmark.yml) cannot publish. Use `make benchmark-report RUN=123` for matched first-attempt results. Compare the longest job per revision against serial, and the sum of runner seconds for cost. Queue delays are separate.

Set repository variable `CI_SERIAL=true` to force full serial checks. Limit parallelism with `CI_MAX_SHARDS` from 1 to 4. Set `CI_SELECTIVE=off`, `CI_REUSE=off` or `CI_TIMINGS=off` to disable impact selection, post-merge reuse or adaptive timing weights independently. Remove overrides to restore defaults.

### Configure bot branches

The default back-merge uses the workflow token. Check the run summary for approvals. To trigger downstream runs automatically, install a GitHub App limited to this repository with Contents and Pull requests read/write. Set the Actions variable `CI_APP_CLIENT_ID` and secret `CI_APP_PRIVATE_KEY` for the installation token action. Keep ruleset bypass disabled. With the App configured, a develop version change can update stale Dependabot branches at their observed head SHA. The [refresh script](../scripts/ci/refresh-dependencies.sh) skips forks, drafts, unsigned commits and branches edited by people. Without the App it only warns. Review the resulting PR and its checks as usual.

### Merge low-risk Dependabot updates

Set the Actions repository variable `DEPENDABOT_AUTO_MERGE=true` to enable [automatic dependency merges](../.github/workflows/dependabot-merge.yml). Set it to `false` or remove it to stop new operations. Cancel an already running job separately. Add the label `hold` or `do-not-merge` to keep a PR open for review.

After successful Dependabot PR CI, and every six hours for missed events, the trusted develop workflow inspects signed bot commits and the actual diff without executing PR code. It handles one eligible PR per run. Stale branches receive an update at the inspected SHA and must pass CI again. Only clean PRs with resolved discussions, green checks and the expected head are merged by the App using a merge commit. Existing branch rules still apply. Check the develop CI run after merging.

- Eligible npm changes are stable minor or patch upgrades within one [allowed family](../scripts/ci/dependency.rb). The [policy](../scripts/ci/upgrades.py) compares the complete remaining lock graph and verifies registry integrity and install hooks.
- Eligible Actions changes only replace full SHA pins with matching stable releases of known upstream actions in the same major. Unverifiable tags, major versions, core framework changes, mixed diffs, manual commits and conflicts require review. If GitHub refuses a workflow change, review it manually without bypassing protection.
- Use `make dependabot-check` from a current develop checkout for read-only inspection. The Actions dispatch defaults to a dry run. Use `make dependabot-scan` to request one live operation when enabled. Append `PR_NUMBER=28` to either command to inspect only that PR.

### Cut a release or hotfix

1. Wait for production back-merges and green develop CI. Cut `release/X.Y.Z` from that develop commit. On this branch set the matching, higher stable version in `package.json`, commit and push together. Freeze features. Use separate stabilization PRs for corrections. For an urgent production patch, instead branch `hotfix/X.Y.Z` from main, keep the major and minor version and include only the fix and patch bump.
2. Target main explicitly. The [base branch policy](../scripts/gitflow.sh) checks names, ancestry and version. Update from main if required. The [CI workflow](../.github/workflows/ci.yml) tests the extracted ZIP, then publishes only for a version increase on a main push. It checks ancestry, current production version, source archive, manifest and checksums. The [release job](../scripts/publish-release.sh) tags the merge, publishes the ZIP and source and downloads all four assets for byte comparison. Store submission uses the same release when `CWS_AUTO_SUBMIT` is `true`. Develop, PRs and manual verification runs cannot publish. To check external sites, dispatch CI with the live option and inspect the results.
3. The [sync job](../scripts/sync-release.sh) opens a main-to-develop PR and queues auto-merge. For a newer release branch it also opens a sync PR preserving that branch’s version. GitHub may require a writer to approve [workflow runs opened by the workflow token](https://docs.github.com/en/actions/concepts/security/github_token). Check the job summary and approve the runs after review. On conflict, branch `sync/resolve-X.Y.Z` from the target, merge main locally, preserve the target release version or use main’s version on develop, and send a replacement PR. Close the superseded PR. Verify `git merge-base --is-ancestor origin/main origin/develop` before continuing development.
4. Verify GitHub assets and the Store decision. Google reviews each submission. To pause automatic submission, set `CWS_AUTO_SUBMIT` to `false` before merging. See [Store automation](#chrome-web-store-automation) for retries. A manually pushed tag creates a draft only. Never move a published tag.

Keep the GitHub rulesets on main, develop and release branches. Require PRs, resolved threads, merge commits and both checks. Main must be up to date. Develop accepts a tested back-merge even when new development has diverged. Allow GitHub Actions to create pull requests, keep its default token read-only and restrict the Store environment to main.

If verification fails, fix it before publishing. Rerun failed jobs on the same commit after checking existing releases and Store status. A mismatched tag or asset stops publication. For a code defect, fix or revert through a PR and release a higher version. Never move a published tag or downgrade a profile with a newer storage schema.

## Package a local installation

Install `unzip` first. The [release script](../scripts/package-release.mjs) compares the extracted archive with the production files, checks the manifest and creates the ignored `release/attention` directory, a ZIP and its checksum. This command only creates local files. Use the following commands on Linux to package and verify the current version.

```sh
pnpm release
v=$(node -p "require('./package.json').version")
(cd release && sha256sum -c "attention-$v.sha256")
```

Use `pnpm zip` if you only need a WXT archive under `.output`. Running `pnpm release` replaces the local install tree at its existing path. If you use that path in a personal profile, build experimental candidates in another checkout. If the script detects outside edits, preserve them before resolving the mismatch. Never discard a user's local changes to force a successful build.

For a local update, follow [Update an unpacked installation](./README.md#update-an-unpacked-installation). When switching extension IDs, use the [separate migration steps](./README.md#switch-to-a-different-extension-id). For a [Chrome Web Store update](https://developer.chrome.com/docs/webstore/update), use the existing item and a higher package version.

### Prepare a Chrome Web Store candidate

Use the separate Store output when a personal profile loads `release/attention`. Packaging verifies the same production files without replacing the local installation. Use the same build for all checks and only upload the ZIP. The screenshots contain sample data from a temporary English profile. Run the live checks on a network where access to the listed sites and weather provider is appropriate.

```sh
make candidate
make live
file release/store-assets/*.png
```

In the [Developer Dashboard](https://chrome.google.com/webstore/devconsole), check that Attention is free, **Public** and available in **All regions**. Keep the **Mature** rating while the reminders contain strong language. Complete the release checks before submitting and select automatic publication after approval. Once the dashboard shows **Published**, verify the listing and installation with an eligible account outside the publisher team before adding the Store link to the [user guide](./README.md#install-attention).

For builds with Insights, check the privacy disclosure and Store permission justifications before submission. Describe optional local browsing activity, page context, interactions, idle status and the reasons or notes a person can enter. Explain why a user can choose specific domains or all HTTP and HTTPS sites, how to stop and delete records, and how much history remains after 90 days. Explain the optional notifications grant and lock-screen language. Check the actual manifest and [policy](./privacy.md#optional-insights) against the Store form and publish the policy before releasing. Do not attach profile exports, private plans or account screenshots.

### Chrome Web Store automation

Create the initial listing and disclosures in the Developer Dashboard. Restrict the GitHub environment `chrome-web-store` to main and configure `CWS_PUBLISHER_ID` and `CWS_EXTENSION_ID` there. Use a dedicated Google Cloud project with IAM, IAM Credentials, STS and Chrome Web Store APIs enabled.

1. Link a dedicated [service account](https://developer.chrome.com/docs/webstore/service-accounts) to the publisher. This grants API access to all its items. Keep the account free of project roles and keys.
2. Configure [Workload Identity Federation](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) for GitHub Actions. Restrict the provider to the numeric owner and repository IDs, the main ref, the protected environment subject, and the main Store workflow for push or dispatch. Grant only that repository principal set `roles/iam.workloadIdentityUser` on the service account.
3. Set environment variables `CWS_PROVIDER` to the full provider resource name and `CWS_SERVICE_ACCOUNT` to the service account email. The [Store workflow](../.github/workflows/store.yml) requests a short-lived token for the Chrome Web Store scope. No key file is needed. Legacy setups without a provider use environment secrets `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` and `CWS_REFRESH_TOKEN`.
4. Verify `make store-status` and enable the **repository** variable `CWS_AUTO_SUBMIT=true` to submit future releases automatically. Run `bash tests/release/store.sh` to exercise the offline response checks.

With GitHub CLI authenticated for write access, run `make store-status` and check the **Chrome Web Store** run in Actions. Choose one operation for a published stable release, replacing the example tag.

- `make store-monitor TAG=v1.7.0` checks the exact published or pending version without uploading. When auto-submit is enabled, daily CI checks the latest release for seven days or until publication is confirmed. Monitoring starts once main supports this operation. Inspect the dashboard if the expected version is absent or still pending after a week.
- `make store-upload TAG=v1.7.0` replaces the Store draft. Review it and submit manually in the dashboard.
- `make store-submit TAG=v1.7.0` uploads the ZIP and requests review with automatic publication after approval. Avoid editing the draft during the run.

These commands queue work on GitHub. Verify the run and dashboard before retrying a timeout. The [API script](../scripts/chrome-store.sh) stops on warnings during submission. Google can omit the version for asynchronous uploads. The workflow checks the ZIP before upload and waits for successful processing of the same item. Avoid concurrent dashboard edits. A matching pending or published version is a no-op. Keep listing text and screenshots current manually. The CI preview artifact contains sample data.

### Maintain the optional photo collection

The `photos/` directory on `gh-pages` contains `index.json`, `credits.txt` and WebP files named after numeric Wikimedia Commons page IDs. Use only reviewed CC0 landscapes. Keep existing file IDs immutable. Each of the four arrays has 31 unique photos with a credit and English and Vietnamese captions. The local calendar day selects an array index, so avoid reordering or changing the array length during a rotation.

Check new entries against the [catalog validator](../src/browser/photo-cache.ts) and [image limits](../src/background/photo-downloads.ts). Upload images before referencing them in the index. Verify CORS, image decoding and the source links. An already cached week can take seven days to rotate out.

### Publish the privacy policy

The [public policy](https://biendo27.github.io/attention_saver/) is served over HTTPS from the root of the separate [gh-pages branch](https://github.com/biendo27/attention_saver/tree/gh-pages). Keep the root `index.html` and `.nojekyll` in place when updating the product page. Updating the [policy text](./privacy.md) on the main branch does not publish it automatically. Use Pandoc and the [HTML template](./privacy-page.html) to render the English page.

```sh
mkdir -p release/privacy-page
pandoc --from=gfm --to=html5 --wrap=none --metadata title="Attention privacy policy" \
  --template=docs/privacy-page.html docs/privacy.md -o release/privacy-page/index.html
touch release/privacy-page/.nojekyll
```

Review the effective date, version, links and disclosure text. In a separate checkout of `gh-pages`, copy just those two files into the root, review the diff and push a normal commit to that branch. Wait for **pages build and deployment** to succeed for the same commit. From a signed-out browser, check both narrow and wide layouts. Compare the live file with the rendered page.

```sh
curl -fsSL https://biendo27.github.io/attention_saver/ -o release/remote-privacy.html
cmp release/privacy-page/index.html release/remote-privacy.html
```

To restore a previous policy, revert the incorrect Pages commit in that checkout and push the revert. If this would remove the only policy, correct it with a new commit instead. Repeat the live comparison with the intended version. Keep the release ZIP and private records off Pages.

### Publish the extension homepage

The [product page](https://biendo27.github.io/attention_saver/focus/) lives under `focus/`. Use it for the repository homepage and the Store's Homepage URL. Keep the separate privacy URL at the site root. The [page source](./focus/index.html) uses static HTML, the extension icon and English screenshots with sample data. The [sitemap](./sitemap.xml) lists both canonical pages.

After the homepage PR merges, fetch origin. Use a clean checkout of the reviewed `origin/develop` commit and a separate worktree based on the latest `origin/gh-pages`. From the source checkout, set `pages` to the absolute path of the Pages worktree and run

```sh
mkdir -p "${pages:?Set the Pages worktree path}/focus"
cp -R docs/focus/. "$pages/focus/"
cp docs/sitemap.xml "$pages/sitemap.xml"
git -C "$pages" add -- focus/ sitemap.xml
git -C "$pages" diff --cached --check
git -C "$pages" diff --cached --stat
git -C "$pages" diff --exit-code HEAD -- index.html .nojekyll photos/
```

Review the staged diff. Keep existing public image URLs working. Stop if any other paths changed, especially the root policy, `.nojekyll` or the photo catalog. Commit only the reviewed files and push normally to `gh-pages`. If the remote advances, fetch and repeat the comparison against the new tip.

Wait for Pages deployment of that commit. Compare the live HTML, images and sitemap with the source. Check the root policy, `photos/index.json`, keyboard navigation, mobile and desktop layouts, privacy and support links. If verification fails, revert only the affected Pages commit and verify again.

Once an eligible account outside the publisher team can install the published item, add the verified public Store link to the homepage, [repository README](../README.md) and [user guide](./README.md#install-attention) together. Keep local installation and migration instructions available. Keep signed-in dashboard links out of public content. Compare Store impressions and installs over equal periods and record search results separately.

## Test the right build

- **State and time.** Run `pnpm test` for the unit and integration suite. Exercise local calendar boundaries in a timezone with daylight saving time using `TZ=America/New_York pnpm exec vitest run tests/core tests/dashboard/helpers.test.ts tests/feeds/quotes.test.ts`.
- **Browser.** On Linux, install Xvfb, xauth, xdotool and Chromium's system libraries. Use `PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --no-shell` to install Chromium while preserving other cached versions. Run `pnpm e2e` after a production build or `ATTENTION_BUNDLE=release/attention pnpm e2e` after packaging.
- **Public sites.** Opt in to network access with `pnpm test:live`. The [live suite](../tests/public/live.spec.ts) checks public pages and looks up a sample city. Inspect each `Public` line for HTTP failures, login walls, missing regions and misplaced cards even if the run succeeds. Follow the [manual checks](./README.md#check-filtering-on-your-own-account) for signed-in layouts.

The [browser harness](../tests/e2e/browser.ts) uses temporary profiles, real permission prompts and an [isolated display](../scripts/test-browser.sh). Install `dbus-run-session` to isolate Chrome's lock detection and notifications from your desktop during tests. The [Playwright configuration](../playwright.config.ts) runs one worker. Ordinary tests block DNS and supply local pages, so a passing fixture cannot establish the current layout of a live site. Allow the real-time video waits and Pomodoro checks to finish.

Set `CHROMIUM_PATH` for a compatible Chrome for Testing executable or `ATTENTION_SCREENSHOTS` for a private output directory. Review screenshots for sensitive data before sharing.

### Compare production builds

Run the [performance suite](../playwright.performance.config.ts) separately from CI on an idle machine. Keep a copy of the previous unpacked build outside the checkout. Use the same Chromium, viewport and hardware for both runs.

```sh
ak host gate -- pnpm build
ak host gate -- env ATTENTION_BUNDLE="$previous" pnpm e2e --config playwright.performance.config.ts tests/performance/views.spec.ts tests/performance/scroll.spec.ts
ak host gate -- env ATTENTION_BUNDLE="$candidate" ATTENTION_PREVIOUS="$previous" pnpm e2e --config playwright.performance.config.ts
```

Set `previous` and `candidate` to absolute unpacked directories. The optional upgrade test reopens a disposable profile after clearing its service worker cache to avoid the command-line loader reusing an obsolete worker. It keeps extension storage and grants. The other checks print JSON samples for startup, editing, saves and scrolling. The three idle and scroll measurements are document query count, script milliseconds and layout milliseconds. Compare medians and p95, keeping warm and cold starts separate.

To compare two builds that both include Insights, run [the report benchmarks](../tests/performance/insights.spec.ts) against each unpacked directory. The fixture holds 9,000 segments and 360 alert records across 90 local dates. `HISTORY` logs query, page, search and receipt counts. `REVIEW` times the first visit in each of 20 fresh tabs and a repeat visit in each tab with a 4× renderer slowdown. It counts two animation frames after layout and reports the longest observed main-thread task. The browser and worker can already be warm. These local samples do not measure a physical input event or a cold browser start.

## State, privacy and time

**Concurrent edits.** The [worker](../src/background/worker.ts) serializes application changes. Task and link patches include previous values for edited fields. Quote writes compare one original list by ID. Goal and notes writes compare the expected goal or original notes. A hidden dashboard catches up on activation. The popup receives version, language, resolved theme and site toggle and pause information. Its separate rule request can return a verified page context, active controls, category choices and the matching rule. It cannot read visit history or notes. Reordering needs only item and anchor IDs, which also keeps task text and URLs out of a drag payload. Exercise [state conflicts](../tests/core/state.test.ts), [notes](../tests/dashboard/notes.test.tsx) and [cross-tab edits](../tests/e2e/tools.spec.ts).

**Upgrades.** Preserve unknown newer data. Add migration fixtures for older state when changing the [storage contract](../src/core/contracts.ts). Check [validation](../src/core/state-validation.ts) and [restoration](../src/core/state-restore.ts) before bumping the schema. Version 1.7 moves schema 1 to schema 2 and requires fresh opt-in for filters and forecasts. The worker unregisters inactive scripts. A legacy registration containing only `attention.js` exits before inspecting the page. Current registrations first run [the marker](../public/site-opt-in.js) in the isolated world. The [client protocol](../src/core/protocol.ts) rejects old worker snapshots so an unpacked update cannot start weather before a reload. Verify updates in a disposable profile with existing goals, permissions and settings.

**Workspace storage.** Use [the profile store](../src/background/app-storage.ts) for workspace data and quote visibility. Restrict local storage to trusted contexts where supported. Chrome 120 needs a separate extension-origin IndexedDB database. A migration marker keeps that database authoritative across worker restarts and browser upgrades. Finish the initial write before deleting either original key. A missing record after migration must fail closed. A pre-1.8 build cannot read a migrated workspace. Preserve the database and its marker when fixing an update. Ship a higher patch with the migration reader and verify the same profile across a restart. Run [the migration test](../tests/e2e/private-profile.spec.ts) on both browser versions. Keep personal fields out of change signals and the Insights database.

**Site access.** Validate the sender in [background messages](../src/background/messages.ts) before returning a site-specific view. Keep full workspace data in trusted extension contexts. Filters request only the supported HTTPS origins. Insights requests optional site and idle access through onboarding. Keep their registrations independent and [remove scripts](../src/background/scripts.ts) when access ends. Cover [permission denial and revocation](../tests/e2e/protection.spec.ts), including a site already open when permissions change. Recheck the privacy policy if the payload or recipients change.

**Time boundaries.** The [four o’clock boundary](../src/core/state-clock.ts) uses device time. [Sunrise and sunset](../src/core/theme.ts) follow the selected city’s solar day because two sunsets can fall on one UTC date. Keep the polar-day fallback and test [transitions](../tests/core/theme.test.ts) and [worker restarts](../tests/e2e/lifecycle.spec.ts). A saved city works offline for the theme. Both pickers request the [geocoding origin](../src/core/protocol.ts) only on Find. Request the forecast host separately when a city and Weather are both selected. Revoking forecast access clears the Weather switch and preserves the saved city. Keep [city searches and forecast traffic](../src/browser/weather.ts) separate in [browser checks](../tests/e2e/theme.spec.ts).

### Insights recording and reports

The [Insights worker](../src/background/insights.ts) shares the application queue. It validates extension-page commands, probes the selected top document and rechecks focus before measuring. [Host access](../src/insights/access.ts) combines retained filters, tracking and weather grants. Chrome can drop narrower grants when a wildcard is removed. A visible settings page with a current gesture restores only the retained origins. If the page closes, the worker keeps the shared grant for explicit cleanup and stops recording.

The [recorder](../src/insights/recorder.ts) stores checkpoints, segments and pending alerts together in [IndexedDB](../src/insights/store.ts). One current interval uses a 10-second heartbeat and a short continuity window. Suspended workers need the same browser session and document to continue time. A missing reply from a loaded, active page marks a gap after the [foreground check](../src/insights/observer.ts) rechecks focus and navigation. An idle device only triggers this check if playback was last observed on the same tab, site and page type. A locked device or a tab in transition can legitimately give no sample. Local midnight and offset changes split segments. Protect the existing 4 a.m. goal and Focus boundary. Daily pruning keeps 90 detail dates and drops expired alert evidence. The separate activity export is a report, never an AppState backup. Back up disposable fixtures before testing any future schema migration.

[Classification](../src/insights/rules.ts) uses the [canonical context](../src/insights/context.ts) and [rendered source](../src/insights/proof.ts). Never persist raw URLs, post text or page titles. Keep display names out of classification, visits and exports. [Source names](../src/insights/source-names.ts) combine local nicknames and verified names with readable fallbacks. Only save a verified name for a matching saved rule when name storage is on. Prune these names atomically with rule changes in the existing metadata store. [Canonical addresses](../src/insights/source-address.ts) identify edit and reopen targets only. A weak source cannot weaken protection. Keep the [observer](../src/entrypoints/insights.ts) independent of the filter marker and registration. Store request, acceptance, display and action evidence separately. A missing acknowledgement is ambiguous. Never replay it on restart.

Run [ledger tests](../tests/insights/ledger.test.ts), [context tests](../tests/insights/context.test.ts), [boundary tests](../tests/insights/boundaries.test.ts) and [worker event tests](../tests/insights/worker-events.test.ts). Use `pnpm e2e tests/e2e/insights tests/e2e/facebook-group-popup.spec.ts` after a production build for disposable browser profiles. Test the grant orders, a worker restart across thresholds, stale history edits, an upgrade from a build without tracking, and deletion after day 90. Use synthetic pages and clocks in CI. For signed-in checks, record only the relevant structural result. Keep personal identifiers and history out of reports and fixtures.

## Reminders and page layout

- Preserve the order of shipped [built-in entries](../src/feeds/quote-library.ts), [site prompts](../src/feeds/site-lines.ts) and [templates](../src/feeds/roast-lines.ts). Hidden choices depend on stable keys across languages. [Custom keys](../src/feeds/quotes.ts) use normalized text, while CSV preserves the user's text and author. Test [quote identity](../tests/feeds/quotes.test.ts) before changing either format.
- A visible feed entry counts once. A rebuilt column, a tab switch or a request for the next quote should keep that visit. Check [context selection](../src/background/quote-context.ts) and [per-document history](../src/background/page-quotes.ts) against [browser scenarios](../tests/e2e/quotes.spec.ts). The draw history hashes custom keys, but individual session slots can still contain normalized text.
- Keep existing site and region IDs stable when changing [selectors](../src/feeds/catalog.ts). New regions need a [fixture](../tests/feeds/fixtures.ts) for both the hidden and preserved elements. Check [matches](../tests/feeds/regions.test.ts), navigation without a reload and changes to optional origins.
- Hide selected regions promptly. Wait for a stable column before inserting a card. ABC News Australia, Threads and Substack can replace server-rendered content while loading. Test [delayed rendering](../tests/e2e/feed-placement.spec.ts) and cached reloads. Keep a single card below fixed headers and let options expand downwards.
- Measure the painted section inside the closed shadow root. Measuring the host alone can miss an off-center card. Use the [browser helper](../tests/e2e/browser.ts) and [card placement checks](../tests/e2e/site-cards.spec.ts). On Hacker News, preserve the original table width and test both sides of the [750 px breakpoint](../tests/e2e/feed-placement.spec.ts).
- On Facebook, forcing layout during the page’s resize callback can trigger a cross-world CSP warning on preloaded images. Use observer geometry in [placement](../src/feeds/placement.ts). Check [video insertion](../tests/e2e/video-preload.spec.ts) and the actual widths of [navigation cells](../tests/e2e/navigation.spec.ts), including the transition back from Messenger.
- On YouTube, shared containers can hide more than one group. Check visibility of both Explore and Subscriptions with [each combination](../tests/e2e/sites.spec.ts). Hit-test above the card because the transparent header layer can intercept clicks. Check search and video pages after [the card is removed](../src/feeds/index.ts).

## Facebook video guard

Keep the [wait](../src/video/index.ts) independent of the feed pause and reminder text. Lock the video immediately and defer layout measurement until the page has painted. A poster or stale URL alone cannot identify a new playable item.

Worker-backed Reels can expose a `MediaSourceHandle` with no URL. Wait for metadata and compare the handle by identity so a replacement starts a fresh wait. Preserve the `MediaStream` exception for calls. Verify [media detection](../src/video/media.ts), [source replacement](../tests/e2e/media-source.spec.ts), [foreground timing](../tests/e2e/video-time.spec.ts) and [Messenger behavior](../tests/e2e/protection.spec.ts).

## Visual assets and motion

When replacing a background, update [photo metadata](../src/browser/photos.ts), [bundled credits](../public/photo-credits.txt) and [source links](./credits.md). Recheck [rendered contrast](../tests/e2e/readability.spec.ts) in the new-tab and Focus views. Use `capture()` from the [browser harness](../tests/e2e/browser.ts) for the live progress arc. Disabling animations in Playwright fast-forwards finite animations and can show a completed arc while the timer is running. Check [motion reversals](../tests/e2e/focus-motion.spec.ts) and [timer synchronization](../tests/e2e/focus-arc.spec.ts).

When changing [the brand mark](../public/icon/mark.svg), regenerate the PNGs with `rsvg-convert` and inspect the favicon, toolbar, popup and [embedded page mark](../src/ui/brand.ts).

```sh
for size in 16 32 48 96 128; do
  rsvg-convert -w "$size" -h "$size" public/icon/mark.svg -o "public/icon/$size.png"
done
```
