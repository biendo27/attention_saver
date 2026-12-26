#!/usr/bin/env bash
# Never check out bot code. Only update stale, signed, bot-only PRs at their observed SHA.
set -euo pipefail
repo="repos/${GITHUB_REPOSITORY:?}"
[[ $GITHUB_REF == refs/heads/develop && $GITHUB_EVENT_NAME == push ]]
[[ $GITHUB_SHA =~ ^[a-f0-9]{40}$ && $BEFORE =~ ^[a-f0-9]{40}$ ]]
version() {
  gh api "$repo/contents/package.json?ref=$1" --jq .content | base64 -d | jq -er .version
}
current=$(version "$GITHUB_SHA")
previous=$(version "$BEFORE")
[[ "$current" != "$previous" ]] || exit 0
failed=0
rows=$(gh api --paginate "$repo/pulls?state=open&base=develop&per_page=100" |
  jq -r --arg repo "$GITHUB_REPOSITORY" '
    .[] | select(.user.login=="dependabot[bot]" and .head.repo.full_name==$repo and
      .base.ref=="develop" and (.head.ref|startswith("dependabot/")) and .draft==false and
      all(.labels[]?; (.name | ascii_downcase) as $l | $l != "hold" and $l != "do-not-merge")) |
    [.number,.head.sha] | @tsv')
[[ -n $rows ]] || exit 0
while IFS=$'\t' read -r number sha; do
    [[ $number =~ ^[0-9]+$ && $sha =~ ^[a-f0-9]{40}$ ]]
    [[ $(version "$sha") != "$current" ]] || continue
    commits=$(gh api "$repo/pulls/$number/commits?per_page=100")
    jq -e --arg sha "$sha" '
      length>0 and length<100 and last.sha==$sha and
      first.author.login=="dependabot[bot]" and
      all(.[]; .committer.login=="web-flow" and .commit.verification.verified==true and
        ((.author.login=="dependabot[bot]" and (.parents|length)==1) or
         (.author.id==373793959 and (.parents|length)==2)))' <<<"$commits" >/dev/null || continue
    [[ $(gh api "$repo/commits/develop" --jq .sha) == "$GITHUB_SHA" ]] || exit 0
    if [[ ${APP_ENABLED:-} == true ]]; then
      if ! gh api -X PUT "$repo/pulls/$number/update-branch" -f expected_head_sha="$sha" --silent; then
        echo "::error::Could not update #$number"
        failed=1
        continue
      fi
      echo "Requested base update for #$number." >> "$GITHUB_STEP_SUMMARY"
    else
      echo "::warning::Dependabot #$number needs a base update. Review and update the branch."
    fi
done <<< "$rows"
exit "$failed"
