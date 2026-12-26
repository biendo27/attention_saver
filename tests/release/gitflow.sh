#!/usr/bin/env bash
set -euo pipefail
policy=$PWD/scripts/gitflow.sh
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT
cd "$repo"
git init -q -b main
git config user.name Test
git config user.email test@example.invalid
commit() {
  echo "{\"version\":\"$1\"}" >package.json
  git add package.json
  git -c commit.gpgsign=false commit -qm "$1" --allow-empty
  git rev-parse HEAD
}
export GITHUB_REPOSITORY=owner/repo HEAD_REPO=owner/repo
check() {
  local got=deny
  BASE_REF=$2 BASE_SHA=$3 HEAD_REF=$4 HEAD_SHA=$5 bash "$policy" >/dev/null 2>&1 && got=pass
  [[ $got == "$1" ]] || { echo "Expected $1 for $4 into $2, got $got"; exit 1; }
}
main=$(commit 1.7.3)
git update-ref refs/remotes/origin/main "$main"
git switch -qc develop
dev=$(commit 1.7.3)
git update-ref refs/remotes/origin/develop "$dev"
feature=$(commit 1.7.3)
release=$(commit 1.8.0)
fix=$(commit 1.8.0)
git switch -q main
hotfix=$(commit 1.7.4)
check pass develop "$dev" feature/editor "$feature"
check deny develop "$dev" feature/wrong-base "$main"
check pass develop "$dev" dependabot/npm/group "$feature"
check deny develop "$dev" feature/editor "$release"
check deny main "$main" feature/editor "$release"
check deny main "$main" release/1.8.1 "$release"
check pass main "$main" release/1.8.0 "$release"
check pass main "$main" hotfix/1.7.4 "$hotfix"
check deny main "$main" hotfix/1.8.0 "$release"
check deny main "$main" release/1.7.4 "$hotfix"
HEAD_REPO=other/repo check deny main "$main" release/1.8.0 "$release"
check pass release/1.8.0 "$release" fix/export "$fix"
check deny release/1.8.0 "$release" feature/editor "$fix"
# Two different branch names can point to the same commit. A passing PR
# must not overwrite the failed status of another PR targeting develop.
mkdir scripts
cp "$policy" scripts/
export RUNNER_TEMP=$repo GITHUB_STEP_SUMMARY=$repo/summary GITHUB_SERVER_URL=https://example.invalid GITHUB_RUN_ID=1
gh() {
  if [[ $2 == --paginate ]]; then
    if [[ ${MISSING:-} == true ]]; then
      printf '3\tdevelop\t%s\tfeature/missing\t%040d\towner/repo\n' "$dev" 0
    fi
    printf '1\tdevelop\t%s\twrong\t%s\towner/repo\n' "$dev" "$feature"
    printf '2\tdevelop\t%s\tfeature/editor\t%s\towner/repo\n' "$dev" "$feature"
  else
    echo "$*" >>"$RUNNER_TEMP/statuses"
  fi
}
export dev feature
export -f gh
bash "${policy%/*}/check-pull-requests.sh"
test "$(wc -l <statuses)" = 1
grep -q 'state=failure' statuses
POLICY_HEAD=$dev bash "${policy%/*}/check-pull-requests.sh"
test "$(wc -l <statuses)" = 1
POLICY_HEAD=$feature bash "${policy%/*}/check-pull-requests.sh"
test "$(wc -l <statuses)" = 2
if MISSING=true bash "${policy%/*}/check-pull-requests.sh" >"$repo/log" 2>&1; then exit 1; fi
grep -q 'Cannot fetch PR #3' "$repo/log"
test "$(wc -l <statuses)" = 4

git update-ref refs/remotes/origin/main "$hotfix"
check deny develop "$dev" feature/editor "$feature"
check pass develop "$dev" main "$hotfix"
check deny develop "$dev" sync/old "$main"

# Merge the same hotfix independently into develop and the pending release.
git switch -q --detach "$dev"
git -c commit.gpgsign=false merge --no-ff -qm sync "$hotfix"
git update-ref refs/remotes/origin/develop HEAD
git switch -q --detach "$release"
git -c commit.gpgsign=false merge -s ours --no-ff -qm 'retain release version' "$hotfix"
check pass main "$hotfix" release/1.8.0 "$(git rev-parse HEAD)"
check deny main "$hotfix" hotfix/1.8.0 "$(git rev-parse HEAD)"
