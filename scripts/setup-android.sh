#!/usr/bin/env bash
# Reinstall the Android build toolchain after a sandbox reset (~/.local is not persisted).
# JDK 21 + Android cmdline-tools + licenses; Gradle/AGP downloads platforms, build-tools,
# NDK and CMake on demand once licenses are accepted.
set -euo pipefail
T="$HOME/.local/tools"; mkdir -p "$T"; cd "$T"

if [ ! -x "$T/jdk21/bin/java" ]; then
  echo "[setup] JDK 21…"
  curl -sL "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse" -o jdk.tgz
  mkdir -p jdk21 && tar xzf jdk.tgz -C jdk21 --strip-components=1 && rm jdk.tgz
fi
export JAVA_HOME="$T/jdk21" PATH="$T/jdk21/bin:$PATH"
java -version 2>&1 | head -1

SDK="$T/android-sdk"
if [ ! -x "$SDK/cmdline-tools/latest/bin/sdkmanager" ]; then
  echo "[setup] Android cmdline-tools…"
  URL=$(curl -s https://dl.google.com/android/repository/repository2-3.xml | grep -oE 'commandlinetools-linux-[0-9]+_latest\.zip' | sort -V | tail -1)
  curl -sL "https://dl.google.com/android/repository/$URL" -o clt.zip
  mkdir -p "$SDK/cmdline-tools" && rm -rf "$SDK/cmdline-tools/latest" "$SDK/cmdline-tools/cmdline-tools"
  unzip -q clt.zip -d "$SDK/cmdline-tools" && mv "$SDK/cmdline-tools/cmdline-tools" "$SDK/cmdline-tools/latest" && rm clt.zip
fi
yes | "$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" --licenses >/dev/null 2>&1 || true
"$SDK/cmdline-tools/latest/bin/sdkmanager" --sdk_root="$SDK" "platform-tools" >/dev/null
echo "[setup] done: $(ls "$SDK")"
