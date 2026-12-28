.DEFAULT_GOAL := help
.NOTPARALLEL:
VERSION = $(shell node -p "require('./package.json').version")
STORE = release/store-$(VERSION)
BUNDLE = $(abspath $(STORE)/attention)
REPO := biendo27/attention_saver
SHARD ?= 1/1
BASE ?= origin/develop
export SHARD BASE RUNS PLAN RUN

.PHONY: help setup dev format check test build browser package e2e live screenshots ci candidate draft store-monitor store-status store-upload store-submit
help: ## List targets
	@awk -F ':.*## ' '/^[a-z0-9-]+:.*## / {printf "  %-16s %s\n", $$1, $$2}' Makefile
setup: ## Install locked dependencies
	pnpm install --frozen-lockfile
dev: ## Start WXT
	pnpm dev
format: ## Format sources
	pnpm format
check: ## Check formatting and types
	pnpm format:check
	pnpm typecheck
test: ## Run unit and calendar tests
	pnpm test
	TZ=America/New_York pnpm exec vitest run tests/core tests/dashboard/helpers.test.ts tests/feeds/quotes.test.ts
build: ## Build unpacked Chrome extension
	pnpm build
browser: ## Install Chromium after Linux dependencies
	PLAYWRIGHT_SKIP_BROWSER_GC=1 pnpm exec playwright install chromium --no-shell
package: ## Build an isolated Store ZIP and verify the checksum
	pnpm zip
	node scripts/package-release.mjs --store
	cd $(STORE) && sha256sum -c attention-$(VERSION).sha256
e2e: ## Test the existing Store package on Xvfb
	ATTENTION_BUNDLE="$(BUNDLE)" pnpm e2e
live: ## Check the existing package against public sites
	ATTENTION_BUNDLE="$(BUNDLE)" pnpm test:live
screenshots: ## Capture Store images from the existing package
	ATTENTION_BUNDLE="$(BUNDLE)" node scripts/store-screenshots.mjs
export PR_NUMBER
.PHONY: dependabot-check dependabot-scan
dependabot-check: ## Inspect open Dependabot PRs from a current develop checkout (read only)
	@python3 -B scripts/ci/dependabot.py
dependabot-scan: ## Ask the trusted develop workflow to handle one eligible update (optional PR_NUMBER)
	gh workflow run dependabot-merge.yml --repo $(REPO) --ref develop -f dry_run=false -f number="$$PR_NUMBER"
.PHONY: community pages ci-lint ci-rules ci-policy ci-quick ci-scope ci-plan ci-shard ci-browser ci-times ci-health benchmark benchmark-history benchmark-report
community: ## Check local Markdown links and GitHub templates
	ruby scripts/check-community.rb
pages: community ## Check mobile and desktop Pages with Chrome and Pandoc
	node scripts/check-pages.mjs
ci-lint: ## Lint all workflows using actionlint (queue support pending upstream)
	actionlint -ignore 'unexpected key "queue" for "concurrency"' .github/workflows/*.yml
ci-rules: ## Check shell scripts and offline release safeguards
	shellcheck scripts/*.sh scripts/ci/*.sh tests/release/*.sh
	bash tests/release/store.sh
	bash tests/release/gitflow.sh
	bash tests/release/ci-scope.sh
	bash tests/release/sync.sh
	bash tests/release/dependencies.sh
	python3 -B tests/release/dependabot.py
ci-policy: ci-rules ## Test branch policy and browser coverage with installed dependencies
	python3 -B tests/release/coverage.py
ci-quick: community ci-policy check test package ## Verify installed tooling and ZIP without starting Chrome
ci-scope: ## Show coverage tier for committed changes (BASE=origin/develop)
	@BASE_SHA="$${BASE_SHA:-$$(git rev-parse --verify "$$BASE^{commit}")}" HEAD_SHA="$${HEAD_SHA:-HEAD}" GITHUB_EVENT_NAME="$${GITHUB_EVENT_NAME:-pull_request}" GITHUB_BASE_REF="$${GITHUB_BASE_REF:-develop}" DRAFT="$${DRAFT:-false}" bash scripts/ci-scope.sh
ci-plan: ## Plan browser lanes for the existing package (BASE=origin/develop)
	@python3 -B scripts/ci/plan.py
ci-browser: ## Provision Chromium and missing Linux runner tools
	bash scripts/ci/browser-setup.sh
ci-shard: ## Run an isolated shard (SHARD=1/4, optional PLAN=browser-plan.json)
	ATTENTION_BUNDLE="$${ATTENTION_BUNDLE:-$(BUNDLE)}" python3 -B scripts/ci/browser.py "$$SHARD" $${PLAN:+"$$PLAN"}
ci-times: ## Print job timings (optional RUNS="123 456")
	@set -f; bash scripts/ci-times.sh $$RUNS
ci-health: ## Summarize recent workflow duration, queue and failure rates
	@GH_REPO=$(REPO) python3 -B scripts/ci/health.py
benchmark-report: ## Compare complete first-attempt browser results (RUN=123)
	@GH_REPO=$(REPO) python3 -B scripts/ci/benchmark.py
benchmark: ## Compare one to four runners on GitHub for the current pushed branch
	gh workflow run benchmark.yml --repo $(REPO) --ref "$$(git branch --show-current)" -f history=false
benchmark-history: ## Benchmark five revisions on GitHub (50 browser jobs)
	gh workflow run benchmark.yml --repo $(REPO) --ref "$$(git branch --show-current)" -f history=true

ci: setup ci-quick e2e ## Verify a candidate with Chromium installed
candidate: ci screenshots ## Verify and capture Store images
draft: ## Tag the current reviewed main commit to trigger a draft release
	git fetch origin main
	test "$$(git branch --show-current)" = main
	test -z "$$(git status --porcelain --untracked-files=no)"
	test "$$(git rev-parse HEAD)" = "$$(git rev-parse FETCH_HEAD)"
	git tag -a v$(VERSION) -m "Attention v$(VERSION)"
	git push origin refs/tags/v$(VERSION)
store-monitor: ## Check if the expected version is published or pending (TAG=vX.Y.Z)
store-status: ## Request Store status on GitHub
store-upload: ## Upload a public release as a Store draft (TAG=vX.Y.Z)
store-submit: ## Upload a public release and submit for review (TAG=vX.Y.Z)
store-monitor store-status store-upload store-submit: export TAG = v$(VERSION)
store-monitor store-status store-upload store-submit:
	gh workflow run store.yml --repo $(REPO) --ref main -f operation=$(@:store-%=%) -f tag="$$TAG"
