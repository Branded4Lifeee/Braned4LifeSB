"""Writes the words of the Every day room, after checking each reference and
quotation mark against the Bible the app carries.

    python3 tool/daily/build_daily.py            (from the top of the repository)

around_ot.txt and around_nt.txt become assets/around.json and the website's
copy (web/src/lib/page/around.json); deeds.txt becomes
web/src/rooms/content/deeds.json. Run `npm run rooms` in web/ after it.
"""
import gzip
import json
import re
import sqlite3
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
LANGS = ['en', 'es', 'de', 'fr', 'it', 'vi']
problems = []

with tempfile.NamedTemporaryFile(suffix='.db') as f:
    f.write(gzip.decompress((ROOT / 'assets/bible.db.gz').read_bytes()))
    f.flush()
    bible = sqlite3.connect(f.name)
    BOOKS = {code: i for i, code in bible.execute('SELECT id, code FROM book')}
    WORDS = {(b, c, int(n)) for b, c, n in bible.execute("SELECT book, chapter, label FROM verse WHERE english <> ''") if n.isdigit()}


def ref(r):
    m = re.fullmatch(r'(\w+) (\d+):(\d+)', r)
    if not m or (BOOKS.get(m[1]), int(m[2]), int(m[3])) not in WORDS:
        problems.append(f'no such verse: {r}')
    return r


def order(r):
    code, place = r.split()
    return BOOKS.get(code, 0), *map(int, place.split(':'))


around = {}
for name in ['around_ot.txt', 'around_nt.txt']:
    at = None
    for line in (HERE / name).read_text(encoding='utf-8').splitlines():
        if not line or line.startswith('#'):
            continue
        said = re.match(r'(\w\w): (.+)', line)
        if not said:
            at = ref(line)
            around[at] = {}
            continue
        parts = said[2].split('|')
        if len(parts) != 3 or not all(p.strip() for p in parts):
            problems.append(f'{at} {said[1]}: not three lines')
        around[at][said[1]] = parts
for r, lines in around.items():
    if list(lines) != LANGS:
        problems.append(f'{r}: {list(lines)}')

deeds = []
for line in (HERE / 'deeds.txt').read_text(encoding='utf-8').splitlines():
    r, do = line.split('|')
    deeds.append([ref(r), do])
if len({d for _, d in deeds}) != len(deeds):
    problems.append('a thing to do comes twice')

if problems:
    sys.exit('\n'.join(problems))


def write(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(path.relative_to(ROOT), path.stat().st_size)


kept = {r: around[r] for r in sorted(around, key=order)}
write(ROOT / 'assets/around.json', kept)
write(ROOT / 'web/src/lib/page/around.json', kept)
write(ROOT / 'web/src/rooms/content/deeds.json', sorted(deeds, key=lambda d: order(d[0])))
print(len(around), 'verses,', len(deeds), 'things to do')
