"""Writes what a published release carries besides the APK.

    python3 tool/release_info.py v0.14.0 <out-dir>

<out-dir> already holds branded-4-life.apk (every phone) and one APK for each of
KINDS. Adds update.json, which installed apps
read to learn of a newer version and to check their download, and notes.md,
the text of the release page. Fails if the tag, pubspec.yaml and CHANGELOG.md
do not agree.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

REPOSITORY = "https://github.com/Branded4Lifeee/Braned4LifeSB"

# The smaller APKs (tool/split_apk.sh), named as Android names the processors.
KINDS = ["arm64-v8a", "armeabi-v7a"]


def main(tag, folder):
    root = Path(__file__).resolve().parent.parent
    version, build = re.search(
        r"(?m)^version: ([\d.]+)\+(\d+)$",
        (root / "pubspec.yaml").read_text(encoding="utf-8")).groups()
    if tag != f"v{version}":
        sys.exit(f"Tag {tag} does not match version {version} in pubspec.yaml")
    changelog = (root / "CHANGELOG.md").read_text(encoding="utf-8")
    newest = re.search(r"(?ms)^## (\S+)[^\n]*\n(.*?)(?=^## |\Z)", changelog)
    if not newest or newest[1] != version or not newest[2].strip():
        sys.exit(f"CHANGELOG.md must start with the changes in {version}")

    out = Path(folder)

    def file(name):
        apk = (out / name).read_bytes()
        return {
            "apk": f"{REPOSITORY}/releases/download/{tag}/{name}",
            "size": len(apk),
            "sha256": hashlib.sha256(apk).hexdigest(),
        }

    (out / "update.json").write_text(json.dumps({
        "version": version,
        "build": int(build),
        # The universal APK: all that apps up to 1.14.0 know about.
        **file("branded-4-life.apk"),
        "kinds": {kind: file(f"branded-4-life-{kind}.apk") for kind in KINDS},
        "changelog": changelog,
    }, ensure_ascii=False), encoding="utf-8")
    (out / "notes.md").write_text(
        f"{newest[2].strip()}\n\n"
        "**To install:** download one of these below on an Android phone and "
        "open it. Installing over an earlier published version keeps your "
        "notes.\n\n"
        "- `branded-4-life-arm64-v8a.apk`: most phones (64-bit). Smaller.\n"
        "- `branded-4-life-armeabi-v7a.apk`: older 32-bit phones. Smaller.\n"
        "- `branded-4-life.apk`: works on both. Choose this if you are not sure.\n\n"
        f"[Full changelog]({REPOSITORY}/blob/{tag}/CHANGELOG.md)\n",
        encoding="utf-8")


if __name__ == "__main__":
    main(*sys.argv[1:])
