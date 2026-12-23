#!/bin/bash
# Publish the working tree's JS as an OTA update for staging builds made with this base URL.
set -euo pipefail

usage() {
  cat >&2 <<USAGE
Usage: _scripts/publish_local_ota_update.sh <base-url> [android|ios]...
  <base-url>             backendUrl of the test build; without platforms both are published
  PUBLISH_URL            backend to publish to (default http://localhost:8000)
  UPDATES_PUBLISH_TOKEN  its publish token (default dev-token)
  UPDATE_MESSAGE         message shown in the backend admin (optional)
USAGE
  exit 1
}

[ $# -ge 1 ] || usage
BASE_URL="${1%/}"
shift
PLATFORM_FLAGS=()
for platform in ${*:-android ios}; do
  case "$platform" in
    android | ios) PLATFORM_FLAGS+=(--platform "$platform") ;;
    *) usage ;;
  esac
done
PUBLISH_URL="${PUBLISH_URL:-http://localhost:8000}"
export UPDATES_PUBLISH_TOKEN="${UPDATES_PUBLISH_TOKEN:-dev-token}"

STATUS=$(curl -s -o /dev/null -w '%{http_code}' -X POST \
  -H "Authorization: Bearer $UPDATES_PUBLISH_TOKEN" -H 'Content-Type: application/json' \
  -d '{}' "$PUBLISH_URL/api/updates/publish" || true)
# 400: token accepted, payload invalid
if [ "$STATUS" != 400 ]; then
  case "$STATUS" in
    401) HINT="wrong UPDATES_PUBLISH_TOKEN" ;;
    404) HINT="OTA updates are off, the backend needs DJ_EXPO_UPDATES_SIGNING_KEY and DJ_EXPO_UPDATES_PUBLISH_TOKEN" ;;
    *) HINT="backend not reachable" ;;
  esac
  echo "POST $PUBLISH_URL/api/updates/publish returned $STATUS: $HINT" >&2
  exit 1
fi

cd "$(dirname "$0")/.."

# same prep as build-application.yml, else the runtime version differs from the build's
PREPPED_FILES=(environment.ts environments/env.ts frontend/src/environment.ts)
WORK_DIR=$(mktemp -d)
tar -cf "$WORK_DIR/files.tar" "${PREPPED_FILES[@]}"
trap 'tar -xf "$WORK_DIR/files.tar"; rm -r "$WORK_DIR"' EXIT
trap 'exit 1' INT TERM HUP

bash .github/actions/setup-build-workspace/patch_env.sh environment.ts \
  isNative true \
  allowNgrokRequests false \
  backendUrl "'$BASE_URL'"
./_scripts/setup_local_frontend.sh
cp environments/env.staging.ts environments/env.ts

# updates store assets flat under md5 names, so webview chunks loaded by path would be missing
EXPO_NO_BUNDLE_SPLITTING=1 EXPO_PUBLIC_SENTRY_ENABLED=true pnpm exec expo export "${PLATFORM_FLAGS[@]}" --output-dir "$WORK_DIR/dist"
BASE_URL="$PUBLISH_URL" node .github/scripts/publish-ota-update.mts "$WORK_DIR/dist"
