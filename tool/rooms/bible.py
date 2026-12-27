"""The Bible the app carries, for the scripts beside this one."""
import gzip
import re
import sqlite3
import tempfile
from pathlib import Path

ROOT = Path(__file__).parents[2]
_f = tempfile.NamedTemporaryFile(suffix='.db')
_f.write(gzip.decompress((ROOT / 'assets/bible.db.gz').read_bytes()))
_f.flush()
db = sqlite3.connect(_f.name)
BOOKS = {code: (i, name) for i, code, name in db.execute('SELECT id, code, name FROM book')}


def verse(ref):
    """The words of "PSA 23:1" or "PSA 23:1-3"."""
    code, c, a, b = re.fullmatch(r'(\w+) (\d+):(\d+)(?:-(\d+))?', ref).groups()
    rows = db.execute(
        'SELECT english FROM verse WHERE book=? AND chapter=? AND CAST(label AS INTEGER) BETWEEN ? AND ? ORDER BY ord',
        (BOOKS[code][0], int(c), int(a), int(b or a)),
    ).fetchall()
    assert rows and all(r[0].strip() for r in rows), ref
    return re.sub(r'\s+', ' ', ' '.join(r[0] for r in rows)).strip()
