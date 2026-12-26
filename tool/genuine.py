"""What a pack handed from phone to phone may hold, as assets/genuine.txt.gz.

    python tool/genuine.py

A phone that is given a pack has no internet to ask whether it is the real
thing, so the app carries the fingerprints of everything that can be handed
over (lib/offline/hand_over.dart): "<name> <first 32 letters of its SHA-256>".
Run it again when a voice, the pictures or the extras are published anew.
"""

import gzip
import hashlib
import json
import urllib.request
from pathlib import Path

RELEASES = "https://github.com/Branded4Lifeee/Braned4LifeSB/releases/download"
VOICES = ("af_heart", "af_bella", "bf_emma", "am_michael", "cast")


def get(path):
    with urllib.request.urlopen(f"{RELEASES}/{path}") as answer:
        return answer.read()


def main():
    lines = {}
    for voice in VOICES:
        for code, book in json.loads(get(f"audio-{voice}/index.json"))["books"].items():
            for chapter, entry in book["chapters"].items():
                lines[f"voice/{voice}/{code}/{chapter}"] = entry[3]
    for kind in ("stories", "art"):
        for key, item in json.loads(get(f"pictures-1/{kind}.json"))["items"].items():
            lines[f"picture/{kind}/{key}"] = item["sha256"]
    # The databases travel packed and are kept unpacked: it is the kept file that is handed on.
    pack = get("extras-2/extras.pack")
    for name, item in json.loads(get("extras-2/extras.json"))["items"].items():
        part = pack[item["at"]:item["at"] + item["length"]]
        assert hashlib.sha256(part).hexdigest() == item["sha256"], name
        lines[f"extra/{name}"] = hashlib.sha256(part if name.startswith("sound/") else gzip.decompress(part)).hexdigest()
    text = "".join(f"{name} {told[:32]}\n" for name, told in sorted(lines.items()))
    path = Path(__file__).parent.parent / "assets/genuine.txt.gz"
    path.write_bytes(gzip.compress(text.encode(), 9, mtime=0))
    print(len(lines), "fingerprints,", path.stat().st_size >> 10, "KB")


if __name__ == "__main__":
    main()
