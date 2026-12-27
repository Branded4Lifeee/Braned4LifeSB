"""The rooms' words in Spanish: web/src/rooms/content/es.json (notes/SPANISH.md).

    python3 tool/rooms/spanish.py list <file> [from]   the English of a content file still to be written, one to a line
    python3 tool/rooms/spanish.py add <file> <lines>   takes the Spanish, line for line
    python3 tool/rooms/spanish.py merge <files>        takes drafts from tool/rooms/translate.py, keeping what is there
    python3 tool/rooms/spanish.py check                what is missing or no longer used
"""

import json
import re
import sys
from pathlib import Path

CONTENT = Path(__file__).resolve().parents[2] / "web/src/rooms/content"
OUT = CONTENT / "es.json"
# In English recordings, or holding every language already (LEFT in words.ts).
LEFT = {"es", "world", "films", "tracks", "psalms", "scenes3d", "street", "land", "store", "tongues", "web", "chords"}
SKIP = {"id", "k", "ref", "refs", "c", "light", "sure", "fx", "h", "by", "code", "at", "words", "kind_"}
REF = re.compile(r"(?:[1-3]?[A-Z]{2,3} \d+(?::\d+)?(?:-\d+)?[; ]*)+")


def mark(text):
    """The same number as mark() in words.ts."""
    h = 0x811C9DC5
    for b in text.encode():
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    out = ""
    while h:
        h, r = divmod(h, 36)
        out = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + out
    return out or "0"


def texts(name):
    """Every text of a content file that a reader sees, in order, once."""
    out = {}

    def walk(at, key):
        if isinstance(at, str):
            if (not re.search(r"[A-Za-z]{2}", at) or REF.fullmatch(at) or re.fullmatch(r"[a-z][a-zA-Z0-9]*|#\w+|\*", at)
                    or re.match(r"^M-?\d", at) or key in SKIP or (name == "events" and key == "who")):
                return
            out[at] = None
        elif isinstance(at, list):
            for each in at:
                walk(each, key)
        elif isinstance(at, dict):
            for k, each in at.items():
                walk(each, k)

    walk(json.loads((CONTENT / f"{name}.json").read_text()), "")
    return list(out)


def names():
    return sorted(p.stem for p in CONTENT.glob("*.json") if p.stem not in LEFT)


def main(what, *rest):
    have = json.loads(OUT.read_text()) if OUT.exists() else {}
    if what == "list":
        for text in texts(rest[0]):
            if mark(text) not in have:
                print(text.replace("\n", "\\n"))
    elif what == "add":
        wanted = [x for x in texts(rest[0]) if mark(x) not in have]
        lines = [x.replace("\\n", "\n") for x in Path(rest[1]).read_text().splitlines() if x.strip()]
        if len(lines) != len(wanted):
            sys.exit(f"{rest[0]}: {len(wanted)} wanted, {len(lines)} written")
        have |= {mark(a): b for a, b in zip(wanted, lines)}
        OUT.write_text(json.dumps(dict(sorted(have.items())), ensure_ascii=False, indent=0) + "\n")
        print(rest[0], len(lines), "added")
    elif what == "merge":
        for each in rest:
            have = json.loads(Path(each).read_text()) | have
        OUT.write_text(json.dumps(dict(sorted(have.items())), ensure_ascii=False, indent=0) + "\n")
        print(len(have), "in all")
    else:
        used, missing = set(), 0
        for name in names():
            each = texts(name)
            used |= {mark(x) for x in each}
            gone = [x for x in each if mark(x) not in have]
            missing += len(gone)
            if gone:
                print(f"{name}: {len(gone)} of {len(each)} missing, {sum(map(len, gone))} letters")
        print(f"{missing} missing, {len(set(have) - used)} no longer used")


if __name__ == "__main__":
    main(*sys.argv[1:])
