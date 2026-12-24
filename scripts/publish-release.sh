#!/usr/bin/env bash
set -euo pipefail

repo="repos/${GITHUB_REPOSITORY:?}"
tag=${TAG:?}
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]
version=${tag#v}
zip="attention-$version.zip"
checksum="attention-$version.sha256"
sha256sum "$zip" | cmp - "$checksum"
sha256sum attention-source.tar.gz | cmp - attention-source.sha256
test "$(gzip -dc attention-source.tar.gz | { git get-tar-commit-id; cat >/dev/null; })" = "${GITHUB_SHA:?}"
unzip -p "$zip" manifest.json | jq -e --arg v "$version" '.version == $v and .name == "Attention"'
# A later docs-only merge may land while the browser suite runs.
main=$(gh api "$repo/commits/main" --jq .sha)
test "$(gh api "$repo/compare/$GITHUB_SHA...$main" --jq .merge_base_commit.sha)" = "$GITHUB_SHA"
test "$(gh api "$repo/contents/package.json?ref=$main" --jq .content | base64 -d | jq -er .version)" = "$version"

# A retry may find the tag or the complete release from a previous attempt.
# Never move a tag, replace assets or publish a manually prepared draft.
if ! gh api "$repo/git/ref/tags/$tag" --silent 2>/dev/null; then
  gh api "$repo/git/refs" -f ref="refs/tags/$tag" -f sha="$GITHUB_SHA" --silent
fi
test "$(gh api "$repo/commits/$tag" --jq .sha)" = "$GITHUB_SHA"
if ! gh release view "$tag" --repo "$GITHUB_REPOSITORY" >/dev/null 2>&1; then
  gh release create "$tag" --repo "$GITHUB_REPOSITORY" --verify-tag --generate-notes \
    --title "Attention $tag" -- "$zip" "$checksum" attention-source.tar.gz attention-source.sha256
fi
test "$(gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json isDraft,isPrerelease --jq '.isDraft or .isPrerelease')" = false
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
gh release download "$tag" --repo "$GITHUB_REPOSITORY" -D "$dir"
for file in "$zip" "$checksum" attention-source.tar.gz attention-source.sha256; do
  cmp "$file" "$dir/$file"
done
