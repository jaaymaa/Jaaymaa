#!/bin/bash
set -euo pipefail
: "${GITHUB_TOKEN:?Add GITHUB_TOKEN as a secret to Codemagic group github_release}"

OWNER="jaaymaa"
REPOSITORY="Jaaymaa"
RELEASE_TAG="latest"
ASSET_NAME="JaaymaaAdmin.ipa"
API_URL="https://api.github.com/repos/${OWNER}/${REPOSITORY}"
IPA_PATH="$CM_BUILD_DIR/build/${ASSET_NAME}"
RESPONSE_FILE="$(mktemp)"
PAYLOAD_FILE="$(mktemp)"
trap 'rm -f "$RESPONSE_FILE" "$PAYLOAD_FILE"' EXIT
test -f "$IPA_PATH"

api_request() {
  local output_file="$1"
  shift
  curl --silent --show-error --output "$output_file" --write-out '%{http_code}' \
    -H 'Accept: application/vnd.github+json' \
    -H 'Content-Type: application/json' \
    -H "Authorization: Bearer ${GITHUB_TOKEN}" \
    -H 'X-GitHub-Api-Version: 2026-03-10' \
    "$@"
}

RELEASE_BODY="IPA non signée SideStore · build ${BUILD_NUMBER:-unknown} · commit ${CM_COMMIT:-unknown}"
export RELEASE_TAG RELEASE_BODY
python3 - <<'PY' > "$PAYLOAD_FILE"
import json, os
print(json.dumps({
    "tag_name": os.environ["RELEASE_TAG"],
    "target_commitish": os.environ.get("CM_COMMIT", "main"),
    "name": os.environ["RELEASE_TAG"],
    "body": os.environ["RELEASE_BODY"],
    "draft": False,
    "prerelease": False,
    "make_latest": "true",
}))
PY

STATUS="$(api_request "$RESPONSE_FILE" "$API_URL/releases/tags/$RELEASE_TAG")"
if [[ "$STATUS" == "404" ]]; then
  STATUS="$(api_request "$RESPONSE_FILE" -X POST --data-binary "@$PAYLOAD_FILE" "$API_URL/releases")"
  if [[ "$STATUS" != "201" ]]; then
    cat "$RESPONSE_FILE"
    echo "GitHub could not create the latest release (HTTP $STATUS)."
    exit 1
  fi
elif [[ "$STATUS" == "200" ]]; then
  RELEASE_ID="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])' < "$RESPONSE_FILE")"
  STATUS="$(api_request "$RESPONSE_FILE" -X PATCH --data-binary "@$PAYLOAD_FILE" "$API_URL/releases/$RELEASE_ID")"
  if [[ "$STATUS" != "200" ]]; then
    cat "$RESPONSE_FILE"
    echo "GitHub could not update the latest release (HTTP $STATUS)."
    exit 1
  fi
else
  cat "$RESPONSE_FILE"
  echo "GitHub could not look up the latest release (HTTP $STATUS)."
  exit 1
fi

RELEASE_ID="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["id"])' < "$RESPONSE_FILE")"
STATUS="$(api_request "$RESPONSE_FILE" "$API_URL/releases/$RELEASE_ID/assets?per_page=100")"
if [[ "$STATUS" != "200" ]]; then
  cat "$RESPONSE_FILE"
  echo "GitHub could not list release assets (HTTP $STATUS)."
  exit 1
fi

ASSET_ID="$(ASSET_NAME="$ASSET_NAME" python3 -c 'import json,os,sys; assets=json.load(sys.stdin); print(next((asset["id"] for asset in assets if asset["name"] == os.environ["ASSET_NAME"]), ""))' < "$RESPONSE_FILE")"
if [[ -n "$ASSET_ID" ]]; then
  STATUS="$(api_request "$RESPONSE_FILE" -X DELETE "$API_URL/releases/assets/$ASSET_ID")"
  if [[ "$STATUS" != "204" ]]; then
    cat "$RESPONSE_FILE"
    echo "GitHub could not remove the previous IPA asset (HTTP $STATUS)."
    exit 1
  fi
fi

STATUS="$(curl --silent --show-error --output "$RESPONSE_FILE" --write-out '%{http_code}' \
  -X POST \
  -H 'Accept: application/vnd.github+json' \
  -H "Authorization: Bearer ${GITHUB_TOKEN}" \
  -H 'X-GitHub-Api-Version: 2026-03-10' \
  -H 'Content-Type: application/octet-stream' \
  --data-binary "@$IPA_PATH" \
  "https://uploads.github.com/repos/${OWNER}/${REPOSITORY}/releases/${RELEASE_ID}/assets?name=${ASSET_NAME}")"
if [[ "$STATUS" != "201" ]]; then
  cat "$RESPONSE_FILE"
  echo "GitHub could not upload the IPA asset (HTTP $STATUS)."
  exit 1
fi
echo "Published https://github.com/${OWNER}/${REPOSITORY}/releases/latest/download/${ASSET_NAME}"
