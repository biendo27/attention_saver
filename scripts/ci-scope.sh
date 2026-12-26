#!/usr/bin/env bash
# Run on the checked-out merge result. Never infer coverage from area labels.
set -euo pipefail

classify() {
  local before=$1 after=$2 paths path mode=docs automation=false
  paths=$(mktemp)
  if ! git diff --no-renames --name-only -z "$before" "$after" -- > "$paths" || [[ ! -s $paths ]]; then
    mode=full
  else
    while IFS= read -r -d '' path; do
      case "$path" in
        .github/workflows/pr-labels.yml|.github/workflows/pr-title.yml|.github/workflows/dependency-base.yml) automation=true ;;
        docs/focus/*|docs/images/*|docs/privacy-page.html|docs/privacy.md|docs/sitemap.xml) mode=pages ;;
        README.md|AGENTS.md|.gitignore|docs/*.md|.github/ISSUE_TEMPLATE/*.yml|.github/CODEOWNERS|.github/release.yml|.github/dependabot.yml) ;;
        *) mode=full; break ;;
      esac
    done < "$paths"
  fi
  rm -f "$paths"
  if [[ $automation == true ]]; then
    if [[ $mode == docs ]]; then mode=automation; else mode=full; fi
  fi
  echo "$mode"
}

mode=full
candidate=true
if [[ ${FORCE_FULL:-false} == true ]]; then
  mode=full
elif [[ $GITHUB_EVENT_NAME == pull_request && $GITHUB_BASE_REF == develop ]]; then
  candidate=false
  if base=$(git merge-base "$BASE_SHA" "$HEAD_SHA"); then
    mode=$(classify "$base" "$HEAD_SHA")
    if [[ -n ${MERGE_SHA:-} && $mode != full && $(classify "$BASE_SHA" "$MERGE_SHA") != "$mode" ]]; then
      mode=full
    fi
  fi
  if [[ $mode == full && $DRAFT == true ]]; then mode=quick; fi
elif [[ $GITHUB_EVENT_NAME == push && $GITHUB_REF == refs/heads/develop ]]; then
  candidate=false
  mode=$(classify "${BEFORE:?}" "$GITHUB_SHA")
fi

if [[ ${SERIAL:-false} == true ]]; then mode=full; fi
echo "mode=$mode"
echo "candidate=$candidate"
