#!/usr/bin/env bash
# Show measured job seconds, excluding time waiting for a runner.
set -euo pipefail
repo=${GH_REPO:-biendo27/attention_saver}
if (($# == 0)); then
  gh api "repos/$repo/actions/workflows/ci.yml/runs?per_page=20" --jq '.workflow_runs[].id' |
    while read -r id; do bash "$0" "$id"; done
  exit
fi
for id in "$@"; do
  [[ $id =~ ^[0-9]+$ ]] || exit 2
  gh api "repos/$repo/actions/runs/$id/jobs?per_page=100" |
    jq -r --arg id "$id" '
      def seconds: if .completed_at and .started_at then
        (.completed_at|fromdate) - (.started_at|fromdate) else "-" end;
      .jobs[] | select(.name == "Verify extension" or .name == "Draft verification" or .name == "Develop verification" or
        .name == "Manual verification" or .name == "Scheduled verification" or
        .name == "Production verification" or .name == "Plan and build" or
        (.name | startswith("browser ("))) | select(.conclusion != "skipped") |
      [$id, .name, (.conclusion // .status), seconds,
       ([.steps[] | select(.name=="Run make e2e" or .name=="Measure browser suite") |
          select(.conclusion != "skipped") | seconds][0] // "-"), .run_attempt] | @tsv'
done
