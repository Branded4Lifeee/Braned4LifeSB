"""Makes the pack of what the app fetches when it is first wanted.

    python3 tool/build_extras.py <out-dir>        extras.pack and extras.json
    python3 tool/build_extras.py --kjv            assets/kjv.db.gz

The pack holds the longer sounds and the translations other than the King
James, which ships inside the app. The "extras-1" release holds it, and
lib/offline/extras.dart downloads from it. If a sound or a translation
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
            yield code, gzip.compress(path.read_bytes(), 9, mtime=0)
        source.close()


def pack(out):
    in_app = set(re.findall(r"assets/sounds/([a-z0-9-]+)\.mp3",
                            (root / "pubspec.yaml").read_text(encoding="utf-8")))
    parts = [(f"sound/{path.stem}", path.read_bytes())
             for path in sorted((root / "assets/sounds").glob("*.mp3"))
             if path.stem not in in_app]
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
