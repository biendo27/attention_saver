#!/usr/bin/env bash
# Run the production script with offline API responses and assert the requests.
set -euo pipefail
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
export CWS_ACCESS_TOKEN=fixture CWS_EXTENSION_ID=abcdefghijklmnopabcdefghijklmnop
export CWS_PUBLISHER_ID=test TAG=v1.7.3 OPERATION=submit
export calls="$dir/calls" scenario
curl() {
  cat >/dev/null
  local url=${!#} response
  echo "${url##*:}" >>"$calls"
  case "$url" in
    *:fetchStatus)
      case "$scenario" in
        live) response='{"publishedItemRevisionStatus":{"state":"PUBLISHED","distributionChannels":[{"crxVersion":"1.7.3"}]}}' ;;
        duplicate) response='{"submittedItemRevisionStatus":{"state":"PENDING_REVIEW","distributionChannels":[{"crxVersion":"1.7.3"}]}}' ;;
        pending) response='{"submittedItemRevisionStatus":{"state":"PENDING_REVIEW"}}' ;;
        warning) response='{"warned":true}' ;;
        *) response='{"lastAsyncUploadState":"SUCCEEDED"}' ;;
      esac ;;
    *:upload)
      case "$scenario" in
        mismatch) response='{"uploadState":"SUCCEEDED","crxVersion":"1.7.2"}' ;;
        async) response='{"uploadState":"IN_PROGRESS"}' ;;
        *) response='{"uploadState":"SUCCEEDED","crxVersion":"1.7.3"}' ;;
      esac ;;
    *:publish)
      if [[ $scenario == rejected ]]; then response='{"state":"REJECTED"}'
      else response='{"state":"PENDING_REVIEW"}'; fi ;;
    *) exit 2 ;;
  esac
  jq --arg id "$CWS_EXTENSION_ID" '.itemId=$id' <<<"$response"
}
sleep() { :; }
export -f curl sleep
check() {
  scenario=$1
  : > "$calls"
  local rc=0
  bash scripts/chrome-store.sh >/dev/null 2>&1 || rc=$?
  if [[ $(paste -sd, "$calls") != "$2" || ($3 == pass && $rc != 0) || ($3 == fail && $rc == 0) ]]; then
    echo "Unexpected result for $1 ($rc)" >&2
    cat "$calls" >&2
    exit 1
  fi
}
check submit fetchStatus,upload,publish pass
check duplicate fetchStatus pass
check pending fetchStatus fail
check warning fetchStatus fail
check mismatch fetchStatus,upload fail
check rejected fetchStatus,upload,publish fail
check async fetchStatus,upload,fetchStatus,publish pass
OPERATION=upload check draft fetchStatus,upload pass
OPERATION=status check status fetchStatus pass
export GITHUB_OUTPUT="$dir/output" OPERATION=monitor
check pending fetchStatus fail
check duplicate fetchStatus pass
check warning fetchStatus fail
check rejected fetchStatus fail
test ! -s "$GITHUB_OUTPUT"
check live fetchStatus pass
grep -qx 'published=true' "$GITHUB_OUTPUT"
TAG=v1.7.4 check live fetchStatus fail
