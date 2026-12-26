"""Makes the pack of what the app fetches when it is first wanted.

    python3 tool/build_extras.py <out-dir>        extras.pack and extras.json
    python3 tool/build_extras.py --kjv            assets/kjv.db.gz

The pack holds the longer sounds, the translations other than the King James
(which ships inside the app), the study notes, the fuller commentary with
Smith's dictionary, the oldest English Bibles and the search by meaning. The "extras-2" release holds it, and
lib/offline/extras.dart downloads from it. If any of them
changes, raise the number there and in .github/workflows/build.yml.
"""
import gzip
import hashlib
import json
import re
import sqlite3
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parent.parent
TABLE = ("CREATE TABLE verse(code TEXT, book INTEGER, chapter INTEGER, number INTEGER, "
         "text TEXT, PRIMARY KEY(code, book, chapter, number)) WITHOUT ROWID")


def translations():
    """Each translation's code and a packed database of it alone."""
    with tempfile.TemporaryDirectory() as folder:
        whole = Path(folder, "all.db")
        whole.write_bytes(gzip.decompress((root / "assets/translations.db.gz").read_bytes()))
        source = sqlite3.connect(whole)
        for (code,) in source.execute("SELECT DISTINCT code FROM verse ORDER BY code").fetchall():
            path = Path(folder, f"{code}.db")
            one = sqlite3.connect(path)
            one.execute(TABLE)
            one.executemany("INSERT INTO verse VALUES(?,?,?,?,?)", source.execute(
                "SELECT code, book, chapter, number, text FROM verse WHERE code = ? "
                "ORDER BY book, chapter, number", (code,)))
            one.commit()
            one.execute("VACUUM")
            one.close()
            yield code, packed(path.read_bytes())
        source.close()


def packed(data):
    return gzip.compress(data, 9, mtime=0)


def study():
    """The parts of study the app fetches, by StudyExtra's names."""
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder, "study.db")
        path.write_bytes(gzip.decompress((root / "assets/study.db.gz").read_bytes()))
        # The same as mergeWritings makes where they are part of the main one.
        db = sqlite3.connect(path)
        db.execute("CREATE INDEX jfb_verse ON jfb(book, chapter, verse)")
        db.execute("CREATE INDEX smith_term ON smith(term COLLATE NOCASE)")
        db.commit()
        db.close()
        commentary = packed(path.read_bytes())
    return [("study/notes", (root / "assets/tyndale.db.gz").read_bytes()),
            ("study/commentary", commentary),
            ("study/old", (root / "assets/old.db.gz").read_bytes()),
            ("study/meaning", packed((root / "assets/meaning.bin").read_bytes()))]


def pack(out):
    in_app = set(re.findall(r"assets/sounds/([a-z0-9-]+)\.mp3",
                            (root / "pubspec.yaml").read_text(encoding="utf-8")))
    parts = [(f"sound/{path.stem}", path.read_bytes())
             for path in sorted((root / "assets/sounds").glob("*.mp3"))
             if path.stem not in in_app]
    parts += study()
    parts += [(f"bible/{code}", data) for code, data in translations() if code != "kjv"]
    items, at = {}, 0
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "extras.pack", "wb") as file:
        for name, data in parts:
            file.write(data)
            items[name] = {"at": at, "length": len(data),
                           "sha256": hashlib.sha256(data).hexdigest()}
            at += len(data)
    (out / "extras.json").write_text(json.dumps({"v": 1, "items": items}, indent=0),
                                     encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1:] == ["--kjv"]:
        (root / "assets/kjv.db.gz").write_bytes(dict(translations())["kjv"])
    else:
        pack(Path(sys.argv[1]))
