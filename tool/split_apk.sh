#!/usr/bin/env bash
# Makes the smaller downloads from the universal APK:
#
#     tool/split_apk.sh branded-4-life.apk
#
# writes, beside it, branded-4-life-arm64-v8a.apk (64-bit phones) and
# branded-4-life-armeabi-v7a.apk (older 32-bit phones). Each is the universal
# APK without the other kind's native code, so all three are the same build
# with the same build number, and any of them installs over any other. (Flutter's
# --split-per-abi adds 1000 or 2000 to the build number, which would stop that.)
# The results still have to be signed.
set -euo pipefail

universal=$1
zipalign=$(ls "$ANDROID_HOME"/build-tools/*/zipalign | sort -V | tail -1)

kinds() { unzip -Z1 "$1" 'lib/*' | cut -d/ -f2 | sort -u | tr '\n' ' '; }

make_one() {
  local keep=$1 drop=$2
  local out="${universal%.apk}-$keep.apk"
  cp "$universal" "$out.zip"
  zip -q -d "$out.zip" "lib/$drop/*"
  # Native code is read straight from the APK, so it must start on a 16 KB page.
  "$zipalign" -f -P 16 4 "$out.zip" "$out"
  "$zipalign" -c -P 16 4 "$out"
  rm "$out.zip"
  test "$(kinds "$out")" = "$keep "
}

test "$(kinds "$universal")" = "arm64-v8a armeabi-v7a "
make_one arm64-v8a armeabi-v7a
make_one armeabi-v7a arm64-v8a
ls -l "${universal%.apk}"*.apk
