#!/usr/bin/env python3
"""Builds the read-only database Siege looks things up in, from the app's own
databases in assets/, so the server reads exactly the text the app shows.

    python3 tool/build_siege_db.py OUT.db [--sql OUT.sql] [--books JHN,ROM,...]

OUT.db is a SQLite file (used by the tests and to measure the size). With
--sql, the same tables are also written as plain SQL for `wrangler d1 execute`
(no transactions, many rows per INSERT). The search index is not in that file:
web/worker/siege/fts.sql makes it once the rows are in. --books keeps only
those books (for a small test database).

Tables (web/worker/siege/tools.ts reads them):
  book(id, code, name, section, chapters, canon)    canon: protestant, deutero or other
  verse(id, book, chapter, ord, label, heading, text)   the main English text;
        id = book * 10^7 + chapter * 10^4 + ord, label is the printed verse number
  tverse(code, book, chapter, number, text)         other translations and languages
  xref(book, chapter, verse, to_book, to_chapter, to_verse, to_end, votes)
  word(book, chapter, verse, pos, text, translit, gloss, strong, morph)
  lexicon(strong, lemma, translit, gloss, definition)
  henry(book, chapter, verse, body)  jfb(book, chapter, verse, body)
  dict(source, term, body)                          Easton and Smith
  tnote(book, c1, v1, c2, v2, body)  tintro(book, purpose, author, date, setting, body)
  tarticle(id, kind, title, body)                   Tyndale, tags taken out
  topic(id, term)  part(topic, ord, depth, text, see, refs)  tref(book, c1, v1, c2, v2, topic)   Nave
  person(id, name, kind, summary, latitude, longitude)  mention(book, chapter, verse, person)
"""
import argparse
import gzip
import html
import os
import re
import shutil
import sqlite3
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')

SCHEMA = """
CREATE TABLE book(id INTEGER PRIMARY KEY, code TEXT, name TEXT, section TEXT, chapters INTEGER, canon TEXT);
CREATE TABLE verse(id INTEGER PRIMARY KEY, book INTEGER, chapter INTEGER, ord INTEGER, label TEXT, heading TEXT, text TEXT);
CREATE TABLE tverse(code TEXT, book INTEGER, chapter INTEGER, number INTEGER, text TEXT);
CREATE TABLE xref(book INTEGER, chapter INTEGER, verse INTEGER, to_book INTEGER, to_chapter INTEGER, to_verse INTEGER, to_end TEXT, votes INTEGER);
CREATE TABLE word(book INTEGER, chapter INTEGER, verse INTEGER, pos INTEGER, text TEXT, translit TEXT, gloss TEXT, strong TEXT, morph TEXT);
CREATE TABLE lexicon(strong TEXT PRIMARY KEY, lemma TEXT, translit TEXT, gloss TEXT, definition TEXT);
CREATE TABLE henry(book INTEGER, chapter INTEGER, verse INTEGER, body TEXT);
CREATE TABLE jfb(book INTEGER, chapter INTEGER, verse INTEGER, body TEXT);
CREATE TABLE dict(source TEXT, term TEXT, body TEXT);
CREATE TABLE tnote(book INTEGER, c1 INTEGER, v1 INTEGER, c2 INTEGER, v2 INTEGER, body TEXT);
CREATE TABLE tintro(book INTEGER PRIMARY KEY, purpose TEXT, author TEXT, date TEXT, setting TEXT, body TEXT);
CREATE TABLE tarticle(id INTEGER PRIMARY KEY, kind TEXT, title TEXT, body TEXT);
CREATE TABLE topic(id INTEGER PRIMARY KEY, term TEXT);
CREATE TABLE part(topic INTEGER, ord INTEGER, depth INTEGER, text TEXT, see TEXT, refs TEXT);
CREATE TABLE tref(book INTEGER, c1 INTEGER, v1 INTEGER, c2 INTEGER, v2 INTEGER, topic INTEGER);
CREATE TABLE person(id INTEGER PRIMARY KEY, name TEXT, kind TEXT, summary TEXT, latitude REAL, longitude REAL);
CREATE TABLE mention(book INTEGER, chapter INTEGER, verse INTEGER, person INTEGER);
"""

INDEXES = """
CREATE INDEX verse_at ON verse(book, chapter, ord);
CREATE INDEX tverse_at ON tverse(code, book, chapter, number);
CREATE INDEX xref_at ON xref(book, chapter, verse);
CREATE INDEX word_at ON word(book, chapter, verse);
CREATE INDEX word_strong ON word(strong);
CREATE INDEX henry_at ON henry(book, chapter, verse);
CREATE INDEX jfb_at ON jfb(book, chapter, verse);
CREATE INDEX dict_term ON dict(term COLLATE NOCASE);
CREATE INDEX tnote_at ON tnote(book, c1);
CREATE INDEX topic_term ON topic(term COLLATE NOCASE);
CREATE INDEX part_topic ON part(topic, ord);
CREATE INDEX tref_topic ON tref(topic);
CREATE INDEX person_name ON person(name COLLATE NOCASE);
CREATE INDEX mention_person ON mention(person);
"""

CANON = {'Old Testament': 'protestant', 'New Testament': 'protestant', 'Apocrypha': 'deutero'}


def unpack(name, tmp):
    path = os.path.join(tmp, name[:-3])
    with gzip.open(os.path.join(ASSETS, name)) as src, open(path, 'wb') as dst:
        shutil.copyfileobj(src, dst)
    return sqlite3.connect(path)


TAG = re.compile(r'<[^>]+>')


def plain(text):
    return html.unescape(TAG.sub('', text or '')).strip()


def build(out, books_wanted):
    tmp = tempfile.mkdtemp()
    try:
        bible = unpack('bible.db.gz', tmp)
        study = unpack('study.db.gz', tmp)
        topics = unpack('topics.db.gz', tmp)
        tyn = unpack('tyndale.db.gz', tmp)
        tr = unpack('translations.db.gz', tmp)
        wr = unpack('writings.db.gz', tmp)

        if os.path.exists(out):
            os.remove(out)
        db = sqlite3.connect(out)
        db.executescript(SCHEMA)

        rows = bible.execute(
            'SELECT b.id, b.code, b.name, b.section, (SELECT MAX(chapter) FROM verse v WHERE v.book = b.id) FROM book b ORDER BY b.id'
        ).fetchall()
        keep = {r[0] for r in rows if not books_wanted or r[1] in books_wanted}
        db.executemany('INSERT INTO book VALUES (?,?,?,?,?,?)',
                       [(i, c, n, s, ch or 0, CANON.get(s, 'other')) for i, c, n, s, ch in rows if i in keep])

        def ok(book):
            return book in keep

        db.executemany('INSERT INTO verse VALUES (?,?,?,?,?,?,?)', (
            (b * 10**7 + c * 10**4 + o, b, c, o, label, heading, text)
            for b, c, o, label, heading, text in bible.execute(
                'SELECT book, chapter, ord, label, heading, english FROM verse ORDER BY book, chapter, ord')
            if ok(b)))
        db.executemany('INSERT INTO tverse VALUES (?,?,?,?,?)',
                       (r for r in tr.execute('SELECT code, book, chapter, number, text FROM verse') if ok(r[1])))
        db.executemany('INSERT INTO xref VALUES (?,?,?,?,?,?,?,?)',
                       (r for r in bible.execute('SELECT * FROM xref') if ok(r[0]) and ok(r[3])))
        db.executemany('INSERT INTO word VALUES (?,?,?,?,?,?,?,?,?)',
                       (r for r in bible.execute('SELECT * FROM word') if ok(r[0])))
        db.executemany('INSERT INTO lexicon VALUES (?,?,?,?,?)', bible.execute('SELECT * FROM lexicon'))
        db.executemany('INSERT INTO henry VALUES (?,?,?,?)',
                       (r for r in bible.execute('SELECT * FROM commentary') if ok(r[0])))
        db.executemany('INSERT INTO jfb VALUES (?,?,?,?)',
                       (r for r in study.execute('SELECT * FROM jfb') if ok(r[0])))
        db.executemany('INSERT INTO dict VALUES (?,?,?)', bible.execute("SELECT 'Easton', term, body FROM dictionary"))
        db.executemany('INSERT INTO dict VALUES (?,?,?)', study.execute("SELECT 'Smith', term, body FROM smith"))
        db.executemany('INSERT INTO tnote VALUES (?,?,?,?,?,?)', (
            (b, c1, v1, c2, v2, plain(body))
            for _, b, c1, v1, c2, v2, body in tyn.execute('SELECT * FROM note') if ok(b)))
        db.executemany('INSERT INTO tintro VALUES (?,?,?,?,?,?)', (
            (b, plain(p), plain(a), plain(d), plain(s), plain(body))
            for b, p, a, d, s, body in tyn.execute('SELECT * FROM intro') if ok(b)))
        db.executemany('INSERT INTO tarticle VALUES (?,?,?,?)', (
            (i, k, plain(t), plain(body)) for i, k, t, body in tyn.execute('SELECT * FROM article')))
        db.executemany('INSERT INTO topic VALUES (?,?)', topics.execute('SELECT * FROM topic'))
        db.executemany('INSERT INTO part VALUES (?,?,?,?,?,?)', topics.execute('SELECT * FROM part'))
        db.executemany('INSERT INTO tref VALUES (?,?,?,?,?,?)',
                       (r for r in topics.execute('SELECT * FROM ref') if ok(r[0])))
        db.executemany('INSERT INTO person VALUES (?,?,?,?,?,?)', wr.execute('SELECT * FROM name'))
        db.executemany('INSERT INTO mention VALUES (?,?,?,?)',
                       (r for r in wr.execute('SELECT * FROM mention') if ok(r[0])))
        db.commit()
        return db
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def literal(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def dump(db, path, per_insert=200, most_bytes=90_000):
    """Plain SQL for D1: the tables, their rows, then the indexes. D1 refuses a
    statement over 100,000 bytes, so an INSERT also ends before most_bytes."""
    tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY rowid")]
    with open(path, 'w', encoding='utf-8') as f:
        for t in tables:
            f.write(f'DROP TABLE IF EXISTS {t};\n')
        f.write(SCHEMA.strip() + '\n')
        for t in tables:
            head = f'INSERT INTO {t} VALUES '
            batch, size = [], len(head.encode())
            for row in db.execute(f'SELECT * FROM {t}'):
                one = '(' + ','.join(literal(v) for v in row) + ')'
                n = len(one.encode()) + 1
                if size + n > most_bytes - len(head) and not batch:
                    raise SystemExit(f'A row of {t} is too long for one D1 statement ({n} bytes).')
                if batch and (len(batch) == per_insert or size + n > most_bytes):
                    f.write(head + ','.join(batch) + ';\n')
                    batch, size = [], len(head.encode())
                batch.append(one)
                size += n
            if batch:
                f.write(head + ','.join(batch) + ';\n')
        f.write(INDEXES.strip() + '\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--sql')
    ap.add_argument('--books')
    a = ap.parse_args()
    wanted = set(a.books.split(',')) if a.books else None
    db = build(a.out, wanted)
    db.executescript(INDEXES)
    fts = open(os.path.join(ROOT, 'web', 'worker', 'siege', 'fts.sql'), encoding='utf-8').read()
    if a.sql:
        dump(db, a.sql)
        print(f'SQL: {os.path.getsize(a.sql) / 1e6:.1f} MB')
    db.executescript(fts)
    db.commit()
    db.execute('VACUUM')
    db.close()
    print(f'Database: {os.path.getsize(a.out) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
