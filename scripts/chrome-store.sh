#!/usr/bin/env bash
set -euo pipefail
case "${OPERATION:-}" in
  status) ;;
  upload|submit) [[ "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] ;;
  *) echo 'Select status, upload or submit' >&2; exit 2 ;;
esac
: "${CWS_PUBLISHER_ID:?}" "${CWS_EXTENSION_ID:?}" "${CWS_CLIENT_ID:?}" "${CWS_CLIENT_SECRET:?}" "${CWS_REFRESH_TOKEN:?}"
[[ "$CWS_PUBLISHER_ID" =~ ^[a-zA-Z0-9_-]+$ && "$CWS_EXTENSION_ID" =~ ^[a-p]{32}$ ]]
api=https://chromewebstore.googleapis.com
item="v2/publishers/$CWS_PUBLISHER_ID/items/$CWS_EXTENSION_ID"
http=(curl --fail --silent --show-error --max-time 90)
token=$(jq -nr '{
  grant_type:"refresh_token",client_id:env.CWS_CLIENT_ID,
  client_secret:env.CWS_CLIENT_SECRET,refresh_token:env.CWS_REFRESH_TOKEN
} | to_entries | map(.key + "=" + (.value|@uri)) | join("&")' |
  "${http[@]}" --data-binary @- https://oauth2.googleapis.com/token |
  jq -er '.access_token | select(length > 0)')
store() {
  printf 'Authorization: Bearer %s\n' "$token" |
    "${http[@]}" --header @- "$@" |
    jq -e 'select(.itemId == env.CWS_EXTENSION_ID)'
}

status=$(store "$api/$item:fetchStatus")
jq '{published:.publishedItemRevisionStatus.state, submitted:.submittedItemRevisionStatus.state, lastAsyncUploadState}' <<<"$status"
if [[ "$OPERATION" == status ]]; then exit 0; fi
jq -e '(.submittedItemRevisionStatus == null) and (.lastAsyncUploadState != "IN_PROGRESS")' <<<"$status" >/dev/null || {
  echo 'Check the pending submission or upload in the dashboard.' >&2
  exit 1
}
version=${TAG#v}
upload=$(store -H 'Content-Type: application/zip' --data-binary "@candidate/attention-$version.zip" "$api/upload/$item:upload")
state=$(jq -er '.uploadState' <<<"$upload")
if [[ "$state" == IN_PROGRESS ]]; then
  for _ in {1..24}; do
    sleep 5
    state=$(store "$api/$item:fetchStatus" | jq -er '.lastAsyncUploadState')
    [[ "$state" == IN_PROGRESS ]] || break
  done
  [[ "$state" == SUCCEEDED ]]
  echo 'Async upload complete. Verify the version in the dashboard before manual submission.'
  [[ "$OPERATION" == upload ]]
  exit
fi
jq -e --arg v "$version" '.uploadState == "SUCCEEDED" and .crxVersion == $v' <<<"$upload" >/dev/null
echo "Uploaded $TAG"
if [[ "$OPERATION" == submit ]]; then
  store --json '{"publishType":"DEFAULT_PUBLISH","blockOnWarnings":true}' "$api/$item:publish" | jq -er '.state'
fi
