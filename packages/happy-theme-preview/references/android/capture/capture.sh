#!/usr/bin/env bash
# Renders the Android references with the real Compose screens under Robolectric
# (w411dp-h891dp-xxhdpi, 1233x2673 px). Needs an x86_64 machine or a Mac; on Linux
# ARM set HAPPY_X86_TEST_JVM=1 (qemu, slow).
#   capture.sh <happy checkout on custom-themes-android> <out dir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
happy="$(cd "$1" && pwd)"
mkdir -p "$2"; out="$(cd "$2" && pwd)"
android="$happy/packages/happy-android"
dest="$android/app/src/test/kotlin/com/slopus/happy/ui/preview"
mkdir -p "$dest"
cp "$here/ThemePreviewShots.kt" "$dest/"
scratch="$happy/.context/capture-$$"
mkdir -p "$scratch"
trap 'rm -rf "$scratch"' EXIT
export TMPDIR="$scratch" TEMP="$scratch" TMP="$scratch" TZ=UTC
export HAPPY_SHOTS_DIR="$out"
export HAPPY_THEME_FILE="$here/../../../examples/gruvbox-dark.json"
cd "$android"
./gradlew ${GRADLE_FLAGS:-} :app:testDebugUnitTest --tests 'com.slopus.happy.ui.preview.ThemePreviewShots' --rerun
ls -la "$out"
