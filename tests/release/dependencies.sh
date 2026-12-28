#!/usr/bin/env bash
# Exercise the exact API filters offline. Never perform a live branch update.
set -euo pipefail
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
export GITHUB_REF=refs/heads/develop GITHUB_EVENT_NAME=push GITHUB_REPOSITORY=owner/repo
export GITHUB_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa BEFORE=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
export head=cccccccccccccccccccccccccccccccccccccccc APP_ENABLED=true GITHUB_STEP_SUMMARY=$dir/summary
export calls=$dir/calls
gh() {
  case "$*" in
    *contents/package.json*)
      if [[ $* == *"$GITHUB_SHA"* ]]; then echo '{"version":"1.7.4"}'; else echo '{"version":"1.7.3"}'; fi | base64 ;;
    *--paginate*)
      jq -n '[{number:12,user:{login:"dependabot[bot]"},head:{sha:env.head,ref:"dependabot/npm/pkg",repo:{full_name:"owner/repo"}},
          base:{sha:env.BEFORE,ref:"develop"},draft:false}] |
        if env.MULTIPLE then . + [.[0] | .number=14] else . end |
        . + [.[0] | .number=15 | .labels=[{name:"hold"}]] + [.[0] | .number=13 | .head.repo.full_name="other/repo"]' ;;
    *pulls/12/commits*|*pulls/14/commits*)
      jq -n '[{sha:env.head,author:{login:(env.AUTHOR // "dependabot[bot]")},committer:{login:"web-flow"},
        commit:{verification:{verified:true}},parents:[{}]}]' ;;
    *commits/develop*) echo "${TIP:-$GITHUB_SHA}" ;;
    *update-branch*) echo "$*" >> "$calls"
      if [[ ${MULTIPLE:-} && $* == *pulls/12/* ]]; then return 1; fi ;;
    *) exit 2 ;;
  esac
}
export -f gh
script=scripts/ci/refresh-dependencies.sh
APP_ENABLED=false bash "$script" > "$dir/warning"
grep -q "needs a base update" "$dir/warning"
AUTHOR=maintainer bash "$script"
TIP=$BEFORE bash "$script"
test ! -s "$calls"
bash "$script"
test "$(cat "$calls")" = "api -X PUT repos/owner/repo/pulls/12/update-branch -f expected_head_sha=$head --silent"
if MULTIPLE=yes bash "$script" >"$dir/output"; then exit 1; fi
grep -q 'pulls/14/update-branch' "$calls"
