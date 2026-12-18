#!/usr/bin/env bash
# Refreshes maps/ from the apps' own exports, byte for byte.
#   scripts/sync-maps.sh [ios-branch] [android-branch]
# Each app owns its map: packages/happy-ios/theme-map.ios.json and
# packages/happy-android/theme-map.android.json in the happy repository.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
remote="${HAPPY_REMOTE:-happy:happy}"
ios_branch="${1:-happy/ios-custom-themes}"
android_branch="${2:-custom-themes-android}"
scratch="$here/../../.context/theme-preview-maps-$$"
trap 'rm -rf "$scratch"' EXIT
mkdir -p "$scratch"
fetch() { # branch path out
    git -C "$scratch" init -q "$1-repo" 2>/dev/null || true
    git -C "$scratch/$1-repo" fetch -q --depth 1 "$remote" "$2"
    git -C "$scratch/$1-repo" show "FETCH_HEAD:$3" > "$here/maps/$4"
    echo "maps/$4 <- $remote $2:$3"
}
fetch ios "$ios_branch" packages/happy-ios/theme-map.ios.json theme-map.ios.json
fetch android "$android_branch" packages/happy-android/theme-map.android.json theme-map.android.json
