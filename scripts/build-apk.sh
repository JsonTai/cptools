#!/usr/bin/env bash
# 一键构建 Android APK：先编译前端，同步到 android 工程，再打包
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ANDROID_DIR="$ROOT/android"
ASSETS_DIR="$ANDROID_DIR/app/src/main/assets"

echo "==> 1/3 构建前端"
cd "$ROOT"
npm run build

echo "==> 2/3 同步产物到 Android assets"
rm -rf "$ASSETS_DIR"
mkdir -p "$ASSETS_DIR"
cp -r "$ROOT/dist/." "$ASSETS_DIR/"

echo "==> 3/3 Gradle 打包"
cd "$ANDROID_DIR"
if [ "${1:-debug}" = "release" ]; then
  : "${RELEASE_STORE_FILE:?请设置 RELEASE_STORE_FILE（keystore 绝对路径）}"
  : "${RELEASE_STORE_PASSWORD:?请设置 RELEASE_STORE_PASSWORD}"
  : "${RELEASE_KEY_ALIAS:?请设置 RELEASE_KEY_ALIAS}"
  : "${RELEASE_KEY_PASSWORD:?请设置 RELEASE_KEY_PASSWORD}"
  ./gradlew assembleRelease --no-daemon \
    -PRELEASE_STORE_FILE="$RELEASE_STORE_FILE" \
    -PRELEASE_STORE_PASSWORD="$RELEASE_STORE_PASSWORD" \
    -PRELEASE_KEY_ALIAS="$RELEASE_KEY_ALIAS" \
    -PRELEASE_KEY_PASSWORD="$RELEASE_KEY_PASSWORD"
  echo "APK: $ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
else
  ./gradlew assembleDebug --no-daemon
  echo "APK: $ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
fi
