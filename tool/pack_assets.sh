#!/usr/bin/env bash
# Packs the app's databases tighter, just before the APK is built:
#
#     tool/pack_assets.sh
#
# Each assets/*.db.gz that the app opens is packed again with xz, which takes
# about 40% less room, and keeps its name. Unpack.kt tells the two apart by
# their first bytes. Only for a build: in the repository they stay gzip, which
# the website's scripts and the tests read. `git checkout assets` puts them back.
set -euo pipefail
cd "$(dirname "$0")/.."

pack() {
  local file=$1
  gunzip -c "$file" > "$file.plain"
  xz -c --check=crc32 --lzma2=preset=9e,dict=16MiB,pb=0,lc=4 "$file.plain" > "$file.xz"
  xz -dc "$file.xz" | cmp - "$file.plain"
  rm "$file.plain"
  mv "$file.xz" "$file"
}
export -f pack

before=$(du -cb assets/*.db.gz | tail -1 | cut -f1)
sed -n 's/^    - \(assets\/.*\.db\.gz\)$/\1/p' pubspec.yaml | xargs -P 4 -I{} bash -c 'set -euo pipefail; pack {}'
echo "Databases: $before bytes, now $(du -cb assets/*.db.gz | tail -1 | cut -f1)"
