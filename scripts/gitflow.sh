#!/usr/bin/env bash
# Evaluate trusted base policy against the two immutable PR revisions.
set -euo pipefail
reject() { echo "Gitflow: $*" >&2; exit 1; }
version_at() { git show "$1:package.json" | jq -er '.version | strings'; }
base=${BASE_SHA:?}
head=${HEAD_SHA:?}
source=${HEAD_REF:?}
target=${BASE_REF:?}
old=$(version_at "$base")
version=$(version_at "$head")
main=$(git rev-parse refs/remotes/origin/main)
develop=$(git rev-parse refs/remotes/origin/develop)
branch='^(feature|fix|perf|docs|test|refactor|chore|ci|build)/[a-z0-9][a-z0-9._-]*$'
stable='^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$'

case "$target" in
  main)
    [[ ${HEAD_REPO:?} == "${GITHUB_REPOSITORY:?}" ]] || reject 'Use a release or hotfix branch in this repository.'
    [[ $version =~ $stable ]] || reject 'Use a stable X.Y.Z version.'
    dpkg --compare-versions "$version" gt "$old" || reject 'Increase the stable version.'
    git merge-base --is-ancestor "$base" "$head" || reject 'Update from main first.'
    # Separate merges of a production hotfix into develop and a pending
    # release can leave two incomparable common ancestors.
    shared=false
    bases=$(git merge-base --all "$head" "$develop")
    for common in $bases; do
      if ! git merge-base --is-ancestor "$common" "$base"; then shared=true; fi
    done
    case "$source" in
      "release/$version")
        git merge-base --is-ancestor "$base" "$develop" || reject 'Sync main into develop before cutting a release.'
        [[ $shared == true ]] || reject 'Cut releases from develop with integrated changes.'
        ;;
      "hotfix/$version")
        [[ $shared == false ]] || reject 'A hotfix must exclude unreleased develop changes.'
        [[ ${version%.*} == "${old%.*}" ]] || reject 'Hotfixes must increment the patch version.'
        ;;
      *) reject 'Only release/X.Y.Z or hotfix/X.Y.Z matching package.json can enter main.' ;;
    esac
    ;;
  develop|release/*)
    if [[ $source == main || $source == sync/* ]]; then
      [[ ${HEAD_REPO:?} == "${GITHUB_REPOSITORY:?}" ]] || reject 'Sync from this repository only.'
      git merge-base --is-ancestor "$main" "$head" || reject 'Include the current main revision.'
      if [[ $target == develop ]]; then
        [[ $version == "$(version_at "$main")" ]] || reject 'Keep the released version on develop.'
      else
        [[ $target == "release/$version" ]] || reject 'Preserve the release version during hotfix synchronization.'
      fi
    else
      [[ $version == "$old" ]] || reject 'Bump versions only on release or hotfix branches.'
      if [[ $target == develop ]]; then
        # A fork may lag develop, but once it has diverged from main a new
        # feature must share at least one of its integration commits.
        common=$(git merge-base "$base" "$head")
        if [[ $base != "$main" ]] && git merge-base --is-ancestor "$common" "$main"; then
          reject 'Update the branch from develop.'
        fi
        [[ $source =~ $branch || $source == dependabot/* ]] || reject 'Use feature/name or a maintenance branch from develop.'
        git merge-base --is-ancestor "$main" "$base" || reject 'Complete the main back-merge first.'
      else
        [[ $source == fix/* || $source == docs/* || $source == test/* ]] || reject 'Only stabilization work can enter a release.'
      fi
    fi
    ;;
  *) reject 'Unsupported PR base.' ;;
esac
echo "Gitflow accepted $source -> $target ($version)"
