#!/usr/bin/env python3
"""Writes assets/old.db.gz: the English Bible before the King James, for
following one verse through the centuries (notes/SMARTER_PAGE.md): Wycliffe
(about 1390), Tyndale (1526 to 1531, the books this source has) and Geneva
(1599). All in the public domain, in their own spelling, from
https://github.com/scrollmapper/bible_databases.

    python3 tool/page/build_old.py <bible_databases folder>

Wycliffe follows the Latin numbering of the Psalms; here it is moved to ours.
"""
import csv
import gzip
import os
import re
import sqlite3
import sys
import tempfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SOURCE = os.path.join(sys.argv[1], 'formats', 'csv')
# Psalms where the Latin counts the title as a verse of its own.
TITLED = {*range(3, 10), 11, 12, *range(18, 23), 30, 31, 34, 36, *range(38, 43), *range(44, 50), 53, *range(55, 60), *range(61, 66), *range(67, 71),
          75, 76, 77, 80, 81, 83, 84, 85, 88, 89, 92, 102, 108, 140, 142}
TITLED_TWICE = {51, 52, 54, 60}


def latin(psalm, verse):
    """Where a verse of our Psalms stands in the Latin count."""
    if psalm == 10:
        return 9, verse + 21
    if psalm == 114:
        return 113, verse
    if psalm == 115:
        return 113, verse + 8
    if psalm == 116:
        return (114, verse) if verse < 10 else (115, verse - 9)
    if psalm == 147:
        return (146, verse) if verse < 11 else (147, verse - 10)
    to = psalm if psalm < 9 or psalm > 147 or psalm == 9 else psalm - 1
    return to, verse + (2 if psalm in TITLED_TWICE else 1 if psalm in TITLED else 0)


with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, 'bible.db')
    with gzip.open(os.path.join(ROOT, 'assets', 'bible.db.gz')) as src, open(path, 'wb') as out:
        out.write(src.read())
    bible = sqlite3.connect(path)
    ids = {name: i for i, name in bible.execute('SELECT id, name FROM book WHERE id < 40 OR id BETWEEN 55 AND 81')}
    ids['Song of Solomon'] = 22
    ids['Revelation of John'] = 81
    ids['Psalms'] = 19
    verses = [r for r in bible.execute('SELECT book, chapter, CAST(label AS INTEGER) FROM verse WHERE (book < 40 OR book BETWEEN 55 AND 81) AND CAST(label AS INTEGER) > 0')]
    made = os.path.join(tmp, 'old.db')
    db = sqlite3.connect(made)
    db.execute('CREATE TABLE verse(code TEXT, book INTEGER, chapter INTEGER, number INTEGER, text TEXT, PRIMARY KEY(code, book, chapter, number)) WITHOUT ROWID')
    for code, name in (('wycliffe', 'Wycliffe'), ('tyndale', 'Tyndale'), ('geneva', 'Geneva1599')):
        texts, missing = {}, set()
        with open(os.path.join(SOURCE, name + '.csv'), encoding='utf-8') as f:
            for book, chapter, verse, text in list(csv.reader(f))[1:]:
                named = re.sub(r'^(I{1,3}) ', lambda m: f'{len(m[1])} ', book)
                if named not in ids:
                    missing.add(book)
                    continue
                text = re.sub(r'\s+', ' ', text.replace('`', '')).strip()
                if text:
                    texts[ids[named], int(chapter), int(verse)] = text
        n = 0
        for b, c, v in verses:
            at = (b, *latin(c, v)) if code == 'wycliffe' and b == 19 else (b, c, v)
            if code == 'wycliffe' and (b, c) == (22, 1):  # It leaves out the book's own title.
                at = (b, c, v - 1)
            text = texts.get(at, '')
            if code == 'wycliffe' and b == 19:
                text = re.sub(r'^The titi?t?i?le?l? of .*?salm\. ?', '', text)
            if text:
                db.execute('INSERT OR IGNORE INTO verse VALUES (?,?,?,?,?)', (code, b, c, v, text))
                n += 1
        print(f'{name}: {n} verses; left out: {", ".join(sorted(missing)) or "nothing"}')
    db.commit()
    db.execute('VACUUM')
    db.close()
    with open(made, 'rb') as f:
        packed = gzip.compress(f.read(), 9, mtime=0)
    out = os.path.join(ROOT, 'assets', 'old.db.gz')
    with open(out, 'wb') as f:
        f.write(packed)
    print(f'{len(packed) / 1048576:.1f} MiB')
