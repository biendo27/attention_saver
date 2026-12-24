#!/usr/bin/env bash
set -euo pipefail
case "${OPERATION:-}" in
  status) ;;
  upload|submit) [[ "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] ;;
  *) echo 'Select status, upload or submit' >&2; exit 2 ;;
esac
: "${CWS_PUBLISHER_ID:?}" "${CWS_EXTENSION_ID:?}"
[[ "$CWS_PUBLISHER_ID" =~ ^[a-zA-Z0-9_-]+$ && "$CWS_EXTENSION_ID" =~ ^[a-p]{32}$ ]]
api=https://chromewebstore.googleapis.com
item="v2/publishers/$CWS_PUBLISHER_ID/items/$CWS_EXTENSION_ID"
http=(curl --fail --silent --show-error --max-time 90)
token=${CWS_ACCESS_TOKEN:-}
if [[ -z "$token" ]]; then
  : "${CWS_CLIENT_ID:?}" "${CWS_CLIENT_SECRET:?}" "${CWS_REFRESH_TOKEN:?}"
  token=$(jq -nr '{
    grant_type:"refresh_token",client_id:env.CWS_CLIENT_ID,
    client_secret:env.CWS_CLIENT_SECRET,refresh_token:env.CWS_REFRESH_TOKEN
  } | to_entries | map(.key + "=" + (.value|@uri)) | join("&")' |
    "${http[@]}" --data-binary @- https://oauth2.googleapis.com/token |
    jq -er '.access_token | select(length > 0)')
fi
store() {
  printf 'Authorization: Bearer %s\n' "$token" |
    "${http[@]}" --header @- "$@" |
    jq -e 'select(.itemId == env.CWS_EXTENSION_ID)'
}

status=$(store "$api/$item:fetchStatus")
jq '{published:.publishedItemRevisionStatus.state, submitted:.submittedItemRevisionStatus.state, lastAsyncUploadState}' <<<"$status"
if [[ "$OPERATION" == status ]]; then exit 0; fi
version=${TAG#v}
if jq -e --arg v "$version" '
  [.publishedItemRevisionStatus, .submittedItemRevisionStatus][] |
  select(.state == "PUBLISHED" or .state == "PENDING_REVIEW" or .state == "STAGED") |
  .distributionChannels[]? | select(.crxVersion == $v)' <<<"$status" >/dev/null; then
  echo "$TAG is already published or submitted. No upload needed."
  exit 0
fi
jq -e '(.warned != true) and (.takenDown != true) and (.submittedItemRevisionStatus == null) and (.lastAsyncUploadState != "IN_PROGRESS")' <<<"$status" >/dev/null || {
  echo 'Check the pending submission or upload in the dashboard.' >&2
  exit 1
}
upload=$(store -H 'Content-Type: application/zip' --data-binary "@candidate/attention-$version.zip" "$api/upload/$item:upload")
state=$(jq -er '.uploadState' <<<"$upload")
if [[ "$state" == IN_PROGRESS ]]; then
  for _ in {1..24}; do
    sleep 5
    state=$(store "$api/$item:fetchStatus" | jq -er '.lastAsyncUploadState')
    [[ "$state" == IN_PROGRESS ]] || break
  done
  [[ "$state" == SUCCEEDED ]]
  # Chrome omits the version for async processing. The job already verified the
  # exact ZIP and holds the Store concurrency group throughout the upload.
  jq -e --arg v "$version" '.crxVersion == null or .crxVersion == $v' <<<"$upload" >/dev/null
else
  jq -e --arg v "$version" '.uploadState == "SUCCEEDED" and .crxVersion == $v' <<<"$upload" >/dev/null
fi
echo "Uploaded $TAG"
if [[ "$OPERATION" == submit ]]; then
  store --json '{"publishType":"DEFAULT_PUBLISH","blockOnWarnings":true}' "$api/$item:publish" |
    jq -er '.state | select(. == "PENDING_REVIEW" or . == "PUBLISHED")'
fi
