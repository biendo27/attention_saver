#!/usr/bin/env bash
# Test real Git history and pushes against a disposable bare remote. Record
# GitHub CLI arguments locally so no workflow test can create real PRs.
set -euo pipefail
sync_script=$PWD/scripts/sync-release.sh
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
export RUNNER_TEMP=$temp GITHUB_ACTIONS=true GITHUB_REF=refs/heads/main
export GITHUB_REPOSITORY=owner/repo GITHUB_STEP_SUMMARY=$temp/summary TAG=v1.7.4
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
git init --bare -q -b main "$temp/origin"
git init -q -b main "$temp/work"
cd "$temp/work"
git config user.name Test
git config user.email test@example.invalid
git remote add origin "$temp/origin"
echo '{"name":"sample","version":"1.7.3"}' | jq . >package.json
git add package.json
git commit -qm initial
git branch develop
git branch release/1.6.0
git switch -qc release/1.8.0
sed -i 's/1\.7\.3/1.8.0/' package.json
git commit -qam next
git switch -q main
sed -i 's/1\.7\.3/1.7.4/' package.json
echo hotfix >applied
git add package.json applied
git commit -qm hotfix
git push -q --all origin
GITHUB_SHA=$(git rev-parse HEAD)
export GITHUB_SHA
gh() {
  echo "$*" >>"$RUNNER_TEMP/requests"
  case "$1 $2" in
    'pr list') if [[ ${RETRY:-} == true ]]; then echo "https://example.invalid/existing"; fi ;;
    'pr create') echo "https://example.invalid/pr" ;;
    'pr merge') if [[ ${FAIL_MERGE:-} == true ]]; then return 1; fi ;;
    *) exit 2 ;;
  esac
}
export -f gh
bash "$sync_script"
grep -q 'pr create .*--base develop --head main' "$temp/requests"
grep -q 'pr create .*--base release/1.8.0 --head sync/v1.7.4-to-1.8.0' "$temp/requests"
test "$(grep -c 'pr merge .*--auto --merge --match-head-commit' "$temp/requests")" = 2
branch=origin/sync/v1.7.4-to-1.8.0
git merge-base --is-ancestor "$GITHUB_SHA" "$branch"
git diff --exit-code "$GITHUB_SHA" "$branch" -- . ':!package.json'
test "$(git show "$branch:package.json" | jq -r .version)" = 1.8.0
# A retry must reuse both open PRs and the existing version-preserving commit.
sync_sha=$(git rev-parse "$branch")
: >"$temp/requests"
RETRY=true bash "$sync_script"
test "$(git rev-parse "$branch")" = "$sync_sha"
if grep -q 'pr create' "$temp/requests"; then exit 1; fi
test "$(grep -c 'pr merge https://example.invalid/existing' "$temp/requests")" = 2
grep -q -- "--match-head-commit $GITHUB_SHA" "$temp/requests"
grep -q -- "--match-head-commit $sync_sha" "$temp/requests"

# Surface queue failures to CI while still attempting both destinations.
: >"$temp/requests"
if RETRY=true FAIL_MERGE=true bash "$sync_script"; then exit 1; fi
test "$(grep -c 'pr merge ' "$temp/requests")" = 2
git switch -q release/1.8.0
git merge -qm sync "$branch"
test -e applied
test "$(jq -r .version package.json)" = 1.8.0
git push -q origin HEAD:release/1.8.0 main:develop
: >"$temp/requests"
bash "$sync_script"
test ! -s "$temp/requests"
