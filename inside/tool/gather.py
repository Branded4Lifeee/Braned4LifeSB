"""Puts together what the inside edition carries (notes/INSIDE.md).

    python3 inside/tool/gather.py                 no voice, for a quick look
    python3 inside/tool/gather.py --voice some    New Testament, Psalms, Proverbs
    python3 inside/tool/gather.py --voice whole   the whole Bible

Everything comes from the study Bible's own assets and, for the voice, its
release. Nothing is fetched by the app itself, which can't.
"""

import argparse
import gzip
import hashlib
import json
import re
import shutil
import sqlite3
import tempfile
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).parent.parent
MAIN = HERE.parent / "assets"
OUT = HERE / "assets"
VOICE = "https://github.com/Branded4Lifeee/Braned4LifeSB/releases/download/audio-af_heart"
ART = (6, 31, 44, 52, 57, 64, 78, 82, 84, 91, 92, 93)
FONTS = (
    "Spectral-Regular", "Spectral-SemiBold",
    "AtkinsonHyperlegible-Regular", "AtkinsonHyperlegible-Bold",
)


def opened(name, folder):
    path = Path(folder) / name
    path.write_bytes(gzip.decompress((MAIN / f"{name}.gz").read_bytes()))
    return path


def plain(text):
    """Study notes without the markup; paragraphs stay lines."""
    text = re.sub(r"^# (.*)$", lambda m: m[1].upper(), text or "", flags=re.M)
    return re.sub(r"<[^>]+>", "", text).strip()


def database():
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "inside.db"
        db = sqlite3.connect(path)
        for name in ("bible.db", "kjv.db", "tyndale.db"):
            db.execute(f"attach ? as {name[:-3]}_from", (str(opened(name, folder)),))
        db.executescript("""
            create table book(id integer primary key, code text, name text, old integer, chapters integer);
            create table verse(book integer, chapter integer, number integer, heading text, text text, kjv text,
              primary key(book, chapter, number)) without rowid;
            create table note(book integer, chapter integer, verse integer, last text, body text);
            create table intro(book integer primary key, body text);
        """)
        books = db.execute(
            "select id, code, name, section = 'Old Testament' from bible_from.book "
            "where section in ('Old Testament', 'New Testament') order by id").fetchall()
        assert len(books) == 66
        for id, code, name, old in books:
            rows = db.execute(
                "select v.chapter, cast(v.label as integer), v.heading, v.english, k.text from bible_from.verse v "
                "left join kjv_from.verse k on k.code = 'kjv' and k.book = v.book and k.chapter = v.chapter "
                "and k.number = cast(v.label as integer) where v.book = ? order by v.chapter, v.ord", (id,)).fetchall()
            db.executemany("insert or ignore into verse values (?, ?, ?, ?, ?, ?)", [(id, *row) for row in rows])
            db.execute("insert into book values (?, ?, ?, ?, ?)", (id, code, name, old, max(r[0] for r in rows)))
        ids = {b[0] for b in books}
        for book, c1, v1, c2, v2, body in db.execute("select book, c1, v1, c2, v2, body from tyndale_from.note order by seq").fetchall():
            if book in ids:
                last = "" if (c1, v1) == (c2, v2) else f"{v2}" if c1 == c2 else f"{c2}:{v2}"
                db.execute("insert into note values (?, ?, ?, ?, ?)", (book, c1, v1, last, plain(body)))
        for book, purpose, author, date, setting, body in db.execute("select * from tyndale_from.intro").fetchall():
            facts = [("Purpose", purpose), ("Author", author), ("Date", date), ("Setting", setting)]
            head = "\n".join(f"{k}: {plain(v)}" for k, v in facts if v)
            db.execute("insert into intro values (?, ?)", (book, f"{head}\n{plain(body)}"))
        db.execute("create index note_at on note(book, chapter, verse)")
        db.commit()
        counts = [db.execute(f"select count(*) from {t}").fetchone()[0] for t in ("verse", "note", "intro")]
        for name in ("bible", "kjv", "tyndale"):
            db.execute(f"detach {name}_from")
        db.execute("vacuum")
        db.close()
        (OUT / "inside.db.gz").write_bytes(gzip.compress(path.read_bytes(), 9, mtime=0))
        print("verses, notes, introductions:", *counts)
        return books


def voice(books, much):
    folder = OUT / "voice"
    wanted = [b[1] for b in books if much == "whole" or not b[3] or b[1] in ("PSA", "PRO")]
    index = json.loads(urllib.request.urlopen(f"{VOICE}/index.json").read())["books"]

    def one(code):
        pack = urllib.request.urlopen(f"{VOICE}/{index[code]['asset']}").read()
        for chapter, (at, sound, times, told) in index[code]["chapters"].items():
            part = pack[at:at + sound + times]
            assert hashlib.sha256(part).hexdigest() == told, (code, chapter)
            (folder / f"{code}-{chapter}.ogg").write_bytes(part[:sound])

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(one, wanted))
    (folder / "books.txt").write_text(" ".join(wanted))
    print("voice:", len(wanted), "books,", sum(f.stat().st_size for f in folder.iterdir()) >> 20, "MB")


def main():
    options = argparse.ArgumentParser()
    options.add_argument("--voice", choices=("none", "some", "whole"), default="none")
    much = options.parse_args().voice
    shutil.rmtree(OUT, ignore_errors=True)
    for name in ("art", "fonts", "voice"):
        (OUT / name).mkdir(parents=True)
    for number in ART:
        shutil.copy(MAIN / f"art/hero/{number:03}.webp", OUT / "art")
    for name in FONTS:
        shutil.copy(MAIN / f"fonts/{name}.ttf", OUT / "fonts")
    shutil.copy(MAIN / "brand/mark.webp", OUT / "art")
    (OUT / "voice/books.txt").write_text("")
    books = database()
    if much != "none":
        voice(books, much)


if __name__ == "__main__":
    main()
