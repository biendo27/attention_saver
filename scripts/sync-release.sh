#!/usr/bin/env bash
# Queue protected back-merges without pushing into either long-lived branch.
set -euo pipefail
[[ ${GITHUB_ACTIONS:-} == true && ${GITHUB_REF:-} == refs/heads/main ]]
[[ ${TAG:?} =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
queue_merge() {
  local source=$1 target=$2 sha=$3 pr
  pr=$(gh pr list --repo "$GITHUB_REPOSITORY" --base "$target" --head "$source" --state open \
    --json url,isCrossRepository --jq 'map(select(.isCrossRepository == false))[0].url // empty') || return 1
  if [[ -z "$pr" ]]; then
    pr=$(gh pr create --repo "$GITHUB_REPOSITORY" --base "$target" --head "$source" \
      --title "chore: sync $TAG into $target" \
      --body 'Preserve the production merge. Approve the workflow run if GitHub requests it. Resolve conflicts on a sync branch, never on main.') || return 1
  fi
  echo "Back-merge into $target: $pr" >> "$GITHUB_STEP_SUMMARY"
  gh pr merge "$pr" --auto --merge --match-head-commit "$sha"
}

failed=0
if ! git merge-base --is-ancestor "$GITHUB_SHA" origin/develop; then
  queue_merge main develop "$GITHUB_SHA" || failed=1
fi
# Normalize the version on a temporary branch so a hotfix can reach an
# upcoming release without reverting its version or discarding either history.
while read -r ref; do
  version=${ref#origin/release/}
  [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || continue
  dpkg --compare-versions "$version" gt "${TAG#v}" || continue
  git merge-base --is-ancestor "$GITHUB_SHA" "$ref" && continue
  source="sync/$TAG-to-$version"
  if git rev-parse --verify --quiet "origin/$source" >/dev/null; then
    sha=$(git rev-parse "origin/$source")
    git merge-base --is-ancestor "$GITHUB_SHA" "$sha"
    git diff --exit-code "$GITHUB_SHA" "$sha" -- . ':!package.json'
    diff <(git show "$GITHUB_SHA:package.json" | jq -S 'del(.version)') <(git show "$sha:package.json" | jq -S 'del(.version)')
  else
    git switch --detach "$GITHUB_SHA"
    jq --arg version "$version" '.version=$version' package.json > "$RUNNER_TEMP/package.json"
    cp "$RUNNER_TEMP/package.json" package.json
    git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
      commit -m "chore: keep release $version while syncing $TAG" -- package.json
    sha=$(git rev-parse HEAD)
    git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push origin "HEAD:refs/heads/$source"
  fi
  queue_merge "$source" "release/$version" "$sha" || failed=1
done < <(git for-each-ref --format='%(refname:short)' refs/remotes/origin/release/)
exit "$failed"
