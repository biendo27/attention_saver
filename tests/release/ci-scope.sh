#!/usr/bin/env bash
set -euo pipefail
scope=$PWD/scripts/ci-scope.sh
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT
cd "$repo"
git init -q -b develop
git config user.name Test
git config user.email test@example.invalid
commit() {
  git add -A
  git -c commit.gpgsign=false commit -qm test
  git rev-parse HEAD
}
check() {
  local result
  result=$(bash "$scope")
  [[ $result == "mode=$1"$'\n'"candidate=$2" ]] || { echo "Expected $1 $2, got $result"; exit 1; }
}
mkdir -p docs/focus docs/images src
touch README.md src/app.ts
export GITHUB_EVENT_NAME=pull_request GITHUB_BASE_REF=develop FORCE_FULL=false DRAFT=false
export BASE_SHA HEAD_SHA BEFORE GITHUB_SHA
BASE_SHA=$(commit)
echo text > README.md
HEAD_SHA=$(commit)
check docs false
touch docs/images/preview.png
HEAD_SHA=$(commit)
check pages false
touch docs/focus/index.html
HEAD_SHA=$(commit)
check pages false
DRAFT=true check pages false
git mv src/app.ts docs/app.md
HEAD_SHA=$(commit)
check full false
DRAFT=true check quick false
FORCE_FULL=true DRAFT=true check full true
SERIAL=true DRAFT=true check full false
MERGE_SHA=HEAD HEAD_SHA=HEAD~3 check full false
GITHUB_BASE_REF=main check full true
GITHUB_BASE_REF=release/2.0.0 check full true
HEAD_SHA=$BASE_SHA check full false
BASE_SHA=missing check full false 2>/dev/null
export GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/develop
BEFORE=$BASE_SHA
GITHUB_SHA=$HEAD_SHA
check full false
GITHUB_SHA=HEAD~3 check docs false
GITHUB_REF=refs/heads/main check full true
GITHUB_REF=refs/tags/v2.0.0 check full true
GITHUB_EVENT_NAME=workflow_dispatch check full true
export GITHUB_EVENT_NAME=pull_request
BASE_SHA=$HEAD_SHA
mkdir -p .github/workflows
touch .github/workflows/pr-title.yml
HEAD_SHA=$(commit)
check automation false
touch .github/workflows/ci.yml
HEAD_SHA=$(commit)
check full false
