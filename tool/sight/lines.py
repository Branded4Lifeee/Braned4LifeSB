"""Every line that has to be spoken for "Sight and sound", as lines.json.

    python lines.py      (then run the workflow "Cast" with `lines`)

It also stops if a word film says anything the King James does not.
"""

import json
import re
import sqlite3
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "voices"))

import book_text  # noqa: E402
from cast import pieces, speakers  # noqa: E402

DEEP = "deep"
# Written as the King James has it, but said as we would.
SAID = {"asswaged": "assuaged", "sepulchre": "sepulcher", "LORD": "Lord", "LORD'S": "Lord's", "GOD": "God", "Selah": ""}


def said(words):
    words = re.sub(r"[A-Za-z']+", lambda word: SAID.get(word[0], word[0]), words.replace("’", "'"))
    return re.sub(r"\s*\.\s*$", ".", re.sub(r"([.;:,?!])\s*\.$", r"\1", words)).strip()


def groups(name):
    """[(head fields, [line fields])] of one of the lists here."""
    out = []
    for line in (HERE / name).read_text().splitlines():
        line = line.strip()
        if not line or line[0] == "#":
            continue
        cut = [bit.strip() for bit in line.lstrip("@").split("|")]
        if line[0] == "@":
            out.append((cut, []))
        elif out and name != "psalms.txt":
            out[-1][1].append(cut)
        else:
            out.append((cut, []))
    return out


def plain(marked):
    return re.sub(r"\s+", " ", re.sub(r"[*^/]", " ", marked)).strip()


def kjv(folder, books):
    db = book_text._open("kjv.db", folder)
    text = lambda code, chapter: db.execute(
        "SELECT number, text FROM verse WHERE book=? AND chapter=? ORDER BY number", (books[code].id, chapter)).fetchall()
    return text


def scene_pieces(head, rows, books):
    """[(verse, words as written, voice, who)] of a scene."""
    code, place = head[1].split()
    chapter, wanted = place.split(":")
    numbers = set()
    for bit in wanted.split(","):
        a, _, z = bit.partition("-")
        numbers |= set(range(int(a), int(z or a) + 1))
    voice = {who: how for who, how in rows if not who.startswith("who ")}
    other = {who[4:]: name for who, name in rows if who.startswith("who ")}
    who_said = speakers(books[code].id, int(chapter))
    out = []
    for verse in books[code].chapters[int(chapter)]:
        number = int(re.match(r"\d*", verse.label)[0] or 0)
        if number not in numbers:
            continue
        for n, (words, who) in enumerate(pieces(verse.text, who_said.get(number, [])), 1):
            who = other.get(f"{chapter}:{number}/{n}", who)
            if who != "-":
                out.append((number, words, voice[who] if who else "m0", who))
    return out


def main():
    import tempfile

    lines = {}
    books = book_text.load()
    for painting in groups("paintings.txt"):
        for n, stop in enumerate(painting[1], 1):
            lines[f"painting-{painting[0][0]}-{n}"] = [DEEP, stop[1]]
    with tempfile.TemporaryDirectory() as folder:
        text = kjv(folder, books)
        for (name, ref, _), rows in groups("films.txt"):
            code, place = ref.split()
            chapter = int(place.split(":")[0])
            whole = " ".join(t for c in (chapter, chapter + 1) for _, t in text(code, c)).replace("’", "'")
            for n, (_, marked) in enumerate(rows, 1):
                words = plain(marked)
                if words not in whole:
                    raise SystemExit(f"{name} {n} is not in the King James: {words}")
                lines[f"film-{name}-{n}"] = [DEEP, said(words)]
        for (number, ref, *_), _ in groups("psalms.txt"):
            # Verse 0 is the heading.
            for verse, words in text("PSA", int(number)):
                if not verse:
                    continue
                lines[f"psalm-{number}-{verse}"] = [DEEP, said(words)]
    for head, rows in groups("scenes.txt"):
        for n, (_, words, how, _) in enumerate(scene_pieces(head, rows, books), 1):
            lines[f"scene-{head[0]}-{n}"] = [how, said(words)]
    (HERE / "lines.json").write_text(json.dumps(lines, ensure_ascii=False, indent=0) + "\n")
    print(f"{len(lines)} lines, {sum(len(words) for _, words in lines.values())} letters")


if __name__ == "__main__":
    main()
