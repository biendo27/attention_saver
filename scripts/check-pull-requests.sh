#!/usr/bin/env bash
# Main is the only checkout. Inspect PR data as Git objects without executing it.
set -euo pipefail
repo="repos/${GITHUB_REPOSITORY:?}"
results="$RUNNER_TEMP/attention-pulls"
gh api --paginate "$repo/pulls?state=open&per_page=100" --jq '
  .[] | select(.base.ref == "main" or .base.ref == "develop" or (.base.ref | startswith("release/"))) |
  [.number, .base.ref, .base.sha, .head.ref, .head.sha, (.head.repo.full_name // "deleted")] | @tsv' > "$results"
# Commit statuses are shared across PRs with the same SHA and context.
# One invalid route must block the whole group, regardless of API order.
declare -A verdict=()
failed=0
while IFS=$'\t' read -r number target base source head owner; do
  [[ $number =~ ^[0-9]+$ && $head =~ ^[a-f0-9]{40}$ && $base =~ ^[a-f0-9]{40}$ ]]
  if [[ -n ${POLICY_HEAD:-} && $POLICY_HEAD != "$head" ]]; then continue; fi
  state=failure
  if ! git cat-file -e "$head^{commit}" 2>/dev/null &&
     ! git fetch --no-tags origin "refs/pull/$number/head"; then
    echo "::error::Cannot fetch PR #$number"
    failed=1
  elif BASE_REF="$target" BASE_SHA="$base" HEAD_REF="$source" HEAD_SHA="$head" HEAD_REPO="$owner" \
     bash scripts/gitflow.sh; then
    state=success
  fi
  context="Gitflow / ${target%%/*}"
  echo "PR #$number ($context) $state" >>"$GITHUB_STEP_SUMMARY"
  key="$head:${target%%/*}"
  if [[ ${verdict[$key]:-} != failure ]]; then verdict[$key]=$state; fi
done < "$results"
for key in "${!verdict[@]}"; do
  head=${key%:*}
  context="Gitflow / ${key#*:}"
  state=${verdict[$key]}
  gh api "$repo/statuses/$head" -f state="$state" -f context="$context" \
    -f description="Branch and version check across open PRs" \
    -f target_url="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" --silent || failed=1
done
exit "$failed"
