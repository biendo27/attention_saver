.DEFAULT_GOAL := help
.NOTPARALLEL:
VERSION := $(shell node -p "require('./package.json').version")
STORE := release/store-$(VERSION)
BUNDLE := $(abspath $(STORE)/attention)
REPO := biendo27/attention_saver
TAG ?= v$(VERSION)
export TAG

.PHONY: help setup dev format check test build browser package e2e live screenshots ci candidate draft store-status store-upload store-submit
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
ci: setup check test package e2e ## Verify a candidate with Chromium installed
candidate: ci screenshots ## Verify and capture Store images
draft: ## Tag the current reviewed main commit to trigger a draft release
	git fetch origin main
	test "$$(git branch --show-current)" = main
	test -z "$$(git status --porcelain --untracked-files=no)"
	test "$$(git rev-parse HEAD)" = "$$(git rev-parse FETCH_HEAD)"
	git tag -a v$(VERSION) -m "Attention v$(VERSION)"
	git push origin refs/tags/v$(VERSION)
store-status: ## Request Store status on GitHub
store-upload: ## Upload a public release as a Store draft (TAG=vX.Y.Z)
store-submit: ## Upload a public release and submit for review (TAG=vX.Y.Z)
store-status store-upload store-submit:
	gh workflow run store.yml --repo $(REPO) --ref main -f operation=$(@:store-%=%) -f tag="$$TAG"
