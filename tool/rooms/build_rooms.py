"""Writes web/src/rooms/content/*.json from the files beside this one, after
checking every reference, name and place against the Bible the app carries.

    python3 tool/rooms/build_rooms.py            (from the top of the repository)

The website and the app's own copy (npm run rooms, in web/) both read them.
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
OUT = ROOT / 'web/src/rooms/content'
sys.path.insert(0, str(HERE))
import dads, deep, events, family, giveout, live, parish, paths, sober, tongues, wear, world  # noqa: E402

problems = []


def unpack(name):
    f = tempfile.NamedTemporaryFile(suffix='.db')
    f.write(gzip.decompress((ROOT / 'assets' / name).read_bytes()))
    f.flush()
    return sqlite3.connect(f.name), f


bible, _keep = unpack('bible.db.gz')
BOOKS = {code: (i, name) for i, code, name in bible.execute('SELECT id, code, name FROM book')}


def ref(r, extra=()):
    """Checks a reference such as "PSA 23:1" has words, and gives it back."""
    m = re.fullmatch(r'(\w+) (\d+):(\d+)', r)
    if m and m[1] in BOOKS:
        row = bible.execute('SELECT english FROM verse WHERE book=? AND chapter=? AND CAST(label AS INTEGER)=?', (BOOKS[m[1]][0], int(m[2]), int(m[3]))).fetchone()
        if row and row[0].strip():
            return r
    problems.append(f'no such verse: {r} {extra}')
    return r


def rows(text, n):
    out = []
    for line in text.strip().split('\n'):
        parts = line.split('|')
        if len(parts) != n:
            problems.append(f'{len(parts)} parts, not {n}: {line[:80]}')
        out.append(parts)
    return out


writings, _w = unpack('writings.db.gz')
names = {n: (a, o) for n, a, o in writings.execute("SELECT name, latitude, longitude FROM name WHERE kind = 'Place' AND latitude IS NOT NULL ORDER BY id DESC")}


def place(name):
    at = events.PLACES.get(name) or names.get(name)
    if not at:
        problems.append(f'where is {name}?')
        return [0, 0]
    return [round(at[0], 3), round(at[1], 3)]


# Events
people = set()
web = []
for a, how, b in rows(world.WEB, 3):
    people |= {a, b}
    web.append([a, how, b])
evs, spots = [], {}
for year, at, who, r, title, text in rows(events.EVENTS, 6):
    sure = not at.startswith('(')
    at = at.strip('()')
    spots.setdefault(at, place(at) + [0 if sure else 1])
    evs.append({'y': None if year == '?' else int(year), 'at': at, 'who': [w for w in who.split(', ') if w], 'ref': ref(r, title) if r else None, 't': title, 'x': text})

# Kings
charts = json.loads(gzip.decompress((ROOT / 'assets/charts.json.gz').read_bytes()))
table = next(t for t in charts['tables'] if t['id'] == 'kings')
kings, used = [], set()
for group, key in zip(table['groups'], ('one', 'judah', 'israel')):
    for name, years, verdict, read in group['rows']:
        got = [int(n) for n in re.findall(r'\d+', years)]
        a, b = got[0], got[1] if '–' in years else got[0]
        part = re.search(r', (\w+ \w+)$', years)
        used.add((name, key))
        kings.append({'n': name, 'k': key, 'a': -a, 'b': -b, 'part': part[1] if part else None, 'v': verdict,
                      'good': 1 if re.match(r"Did right|A man after", verdict) else 0 if verdict.startswith('Wise') else -1,
                      'ref': ref(f'{read[1]} {read[2]}:{read[3]}', name), 'p': world.PROPHETS.get((name, key))})
for k in world.PROPHETS:
    if k not in used:
        problems.append(f'no king {k}')

T = lambda items, *keys: [dict(zip(keys, i)) for i in items]
for a in world.ARK: ref(a[3])
for a in world.ROAD: ref(a[3])
for w in world.WEEK: ref(w[3])
for f in world.FOUND: ref(f[3], f[0])
for m in world.MEANWHILE: ref(m[2])
for k in world.KITCHEN: ref(k[1])
for s in world.SEASONS:
    for st in s[5]: ref(st[1])
for life in world.LIVES:
    for s in life[3]: ref(s[3])
for s in world.SKIES:
    ref(s[3])
    for line in s[5]:
        for star in line:
            if star not in world.STARS: problems.append(f'no star {star}')
for t in world.TIDES: ref(t[2])
for b in world.BATTLES:
    ref(b[3])
    keys = {u[0] for u in b[5]}
    for s in b[6]:
        ref(s[1])
        if set(s[2]) != keys: problems.append(f'{b[0]}: units {set(s[2]) ^ keys}')
for t in world.TEMPLES:
    ref(t[3])
    for p in t[6]: ref(p[6])
silent = [(y, t, 'SIR 1:1' if r == 'SIR 0:1' else r, x, b) for y, t, r, x, b in world.SILENT]
for s in silent: ref(s[2])
prophecies = [[t, ref(a), ref(b)] for t, a, b in rows(world.PROPHECIES, 3)]

# The coast, thinned: enough for a phone, small enough to carry.
lines = json.loads(gzip.decompress((ROOT / 'assets/map.json.gz').read_bytes()))


def thin(points, d):
    if len(points) < 3: return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    far, at = 0, 0
    n = ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5
    for i, (x, y) in enumerate(points[1:-1], 1):
        away = abs((x2 - x1) * (y1 - y) - (x1 - x) * (y2 - y1)) / n if n else ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
        if away > far: far, at = away, i
    return thin(points[:at + 1], d)[:-1] + thin(points[at:], d) if far > d else [points[0], points[-1]]


def layer(kind, d, least):
    out = []
    for l in lines[kind]:
        p = list(zip(l[0::2], l[1::2]))
        half = len(p) // 2
        # The holy land is looked at closely, so it keeps more.
        near = any(34 < x < 36.6 and 29 < y < 34 for x, y in p)
        q = thin(p[:half + 1], 0.004 if near else d)[:-1] + thin(p[half:], 0.004 if near else d)
        if near or max(x for x, _ in p) - min(x for x, _ in p) + max(y for _, y in p) - min(y for _, y in p) > least:
            out.append([round(v, 2 if not near else 3) for pt in q for v in pt])
    return out


sys.setrecursionlimit(20000)
land = {'coast': layer('coast', 0.03, 0.25), 'river': layer('river', 0.05, 2.5), 'lake': layer('lake', 0.03, 0.4)}

files = {
    'events': {'events': evs, 'places': spots},
    'land': land,
    'kings': kings,
    'trails': {'ark': T(world.ARK, 'n', 'lat', 'lon', 'ref', 'x'), 'road': T(world.ROAD, 'n', 'lat', 'lon', 'ref', 'x', 'who')},
    'week': T(world.WEEK, 'd', 'h', 'guess', 'ref', 't', 'x'),
    'found': T(world.FOUND, 't', 'when', 'sure', 'ref', 'x', 'why', 'now'),
    'meanwhile': T(world.MEANWHILE, 'y', 't', 'ref', 'else'),
    'kitchen': T(world.KITCHEN, 't', 'ref', 'x', 'time', 'need', 'do'),
    'seasons': T(world.SEASONS, 'm', 'ours', 'sky', 'farm', 'feast', 'stories'),
    'lives': T(world.LIVES, 'k', 't', 'when', 'scenes'),
    'sky': {'stars': {k: [round(v[0], 3), v[1], v[2]] for k, v in world.STARS.items()}, 'groups': T(world.SKIES, 'k', 't', 'word', 'ref', 'x', 'lines')},
    'empires': {'empires': T(world.EMPIRES, 'n', 'c', 'f'), 'tides': T(world.TIDES, 'y', 't', 'ref', 'x')},
    'battles': [dict(zip(('k', 't', 'when', 'ref', 'ground', 'units', 'steps'), b)) for b in world.BATTLES],
    'temples': T(world.TEMPLES, 'k', 't', 'when', 'ref', 'x', 'size', 'parts'),
    'web': {'web': web},
    'prophecies': prophecies,
    'silent': T(silent, 'y', 't', 'ref', 'x', 'book'),
}

# Guided paths
for p in paths.FIRST + paths.FREEDOM + paths.MONEY: ref(p[1], p[0])
if len(paths.FIRST) != 30 or len(paths.FREEDOM) != 30: problems.append('a path of thirty days has not thirty')
for p in sober.YEAR + sober.FAMILY: ref(p[1], p[0])
if len(sober.YEAR) != 335: problems.append(f'{len(sober.YEAR)} days after the first thirty, not 335')
grief = rows(paths.GRIEF, 2)
if len(grief) != 52: problems.append(f'{len(grief)} weeks of grief')
for g in grief: ref(g[0])
marriage = rows(paths.MARRIAGE, 4)
for m in marriage: ref(m[1])
walk = rows(paths.WALK, 5)
for w in walk: ref(w[2])
swap = rows(paths.SWAP, 2)
for s in swap: ref(s[0])
for k in paths.FAST['kinds']: ref(k[3])
for h in paths.FAST['hours']: ref(h[2])
for y in paths.YOUTH: ref(y[2])
files |= {
    'first': T(paths.FIRST, 't', 'ref', 'x', 'do'), 'freedom': T(paths.FREEDOM, 't', 'ref', 'x', 'do'), 'money': T(paths.MONEY, 't', 'ref', 'x', 'do'),
    'soberyear': T(sober.YEAR, 't', 'ref', 'x', 'do'), 'soberfamily': T(sober.FAMILY, 't', 'ref', 'x', 'do'),
    'grief': grief, 'marriage': marriage, 'walk': walk, 'swap': swap, 'letters': paths.LETTERS, 'fast': paths.FAST, 'altar': paths.ALTAR,
    'youth': T(paths.YOUTH, 't', 'ice', 'ref', 'art', 'ask', 'dare'),
}

# Families
stories = json.loads((ROOT / 'assets/stories.json').read_text())['stories']
lessons = rows(family.LESSONS, 9)
if [l[0] for l in lessons] != [s['id'] for s in stories]: problems.append('lessons and stories do not match')
for l in lessons: ref(l[1])
for d in family.ADVENT: ref(d[1])
for d in family.EASTER: ref(d[1])
if len(family.ADVENT) != 25: problems.append('Advent has not 25 doors')
files['lessons'] = T(lessons, 'id', 'ref', 'one', 'small', 'middle', 'teen', 'craft', 'game', 'home')
files['doors'] = {'advent': family.ADVENT, 'easter': family.EASTER}

# Deep and reach
where = {}
for db in (bible, writings):
    where |= {name.upper(): (i, code) for i, code, name in db.execute('SELECT id, code, name FROM book')}
vault = {}
for k, v in deep.VAULT.items():
    i = BOOKS[k][0] if k in BOOKS else (where.get(k) or [None])[0]
    if i is None: problems.append(f'no book {k}')
    vault[i] = v


def enoch(c, v):
    row = bible.execute('SELECT 1 FROM verse WHERE book=82 AND chapter=? AND CAST(label AS INTEGER)=?', (c, v)).fetchone()
    if not row: problems.append(f'1 Enoch {c}:{v}')


for e in deep.ENOCH:
    enoch(e[1], e[2])
    if e[5]: ref(e[5])
files['enoch'] = T(deep.ENOCH, 't', 'c', 'v', 'x', 'light', 'ref', 'kind')
files['vault'] = {'sections': deep.VAULT_SECTIONS, 'books': vault}
tr, _t = unpack('translations.db.gz')
street = []
for code, s in deep.STREET.items():
    verses = []
    for r in deep.STREET_REFS:
        ref(r)
        b, c, v = re.fullmatch(r'(\w+) (\d+):(\d+)', r).groups()
        if code == 'en':
            words = bible.execute('SELECT english FROM verse WHERE book=? AND chapter=? AND CAST(label AS INTEGER)=?', (BOOKS[b][0], c, v)).fetchone()
        else:
            words = tr.execute('SELECT text FROM verse WHERE code=? AND book=? AND chapter=? AND number=?', (code, BOOKS[b][0], c, v)).fetchone()
        verses.append([BOOKS[b][1] + f' {c}:{v}', re.sub(r'\s+', ' ', words[0]).strip() if words else ''])
        if not words: problems.append(f'{code} lacks {r}')
    street.append({'code': code, **s, 'verses': verses})
files['street'] = street
for k in deep.KIT:
    for p in k[3]: ref(p[1])
files['kit'] = T(deep.KIT, 'k', 't', 'x', 'parts')

# Kids and dads
for q in dads.TOGETHER: ref(q)
truck = []
for who, title, r, x, ask in rows(dads.TRUCK, 5):
    truck.append({'who': who, 't': title, 'ref': ref(r), 'x': x, 'ask': ask.split(';')})
    if len(truck[-1]['ask']) != 3 or who not in ('small', 'big', 'teen'): problems.append(f'three questions? {title}')
builds = []
for title, story, r, time, ages, need, adult, steps, talk in rows(dads.BUILDS, 9):
    builds.append({'t': title, 'story': story, 'ref': ref(r), 'time': time, 'ages': ages, 'need': need.split(';'), 'adult': adult, 'steps': [s.strip() for s in steps.split(';')], 'talk': talk})
files['dads'] = {
    'nights': [{'t': t, 'ref': ref(r), 'read': x, 'say': s} for t, r, x, s in rows(dads.NIGHTS, 4)],
    'truck': truck,
    'builds': builds,
    'jar': [{'q': q, 'ref': ref(r), 'a': a} for q, r, a in rows(dads.JAR, 3)],
    'verses': dads.TOGETHER,
}
if len(files['dads']['nights']) != 30 or len(builds) != 20: problems.append('thirty nights, twenty builds')

# Things to hand out
short = lambda t: [q.strip() for q in t.split(';')]
def span(r, t):
    ref(r.split('-')[0], t)
    return r
order = []
for part, who, x in rows(giveout.BLESSING, 3):
    order.append({'part': part, 'who': who, 'x': x} if not re.match(r'^[A-Z0-9]{3} \d+:', x) else {'part': part, 'who': who, 'ref': span(x, part)})
files['giveout'] = {
    'posters': [{'k': k, 'big': b, 'ref': ref(r), 'art': int(a), 'x': x} for k, b, r, a, x in rows(giveout.POSTERS, 5)],
    'tracts': [{'k': k, 'big': b, 'ref': ref(r), 'art': int(a), 'left': l, 'right': m, 'pray': p} for k, b, r, a, l, m, p in rows(giveout.TRACTS, 7)],
    'flyers': [{'k': k, 'big': b, 'ref': ref(r), 'art': int(a), 'x': x} for k, b, r, a, x in rows(giveout.FLYERS, 5)],
    'meetings': [{'t': t, 'ref': span(r, t), 'open': o, 'x': x, 'ask': short(q), 'do': d, 'pray': p} for t, r, o, x, q, d, p in rows(giveout.MEETINGS, 7)],
    'leader': [{'t': t, 'x': x} for t, x in rows(giveout.LEADER, 2)],
    'blessing': order,
}
files['homeagain'] = T([(t, ref(r), x, d) for t, r, x, d in rows(giveout.HOME, 4)], 't', 'ref', 'x', 'do')
if len(files['homeagain']) != 30: problems.append(f"{len(files['homeagain'])} days home, not 30")

# Wear it
files['wear'] = [{'k': k, 't': t, 'ref': ref(r), 'art': int(a), 'big': b, 'x': x} for k, t, r, a, b, x in rows(wear.STORIES, 6)]

# The church kit
def service(text):
    out = []
    for part, who, x in rows(text, 3):
        refs = re.findall(r'[1-3]?[A-Z]{2,3} \d+:\d+(?:-\d+)?', x)
        if refs and ' '.join(refs) == x: out.append({'part': part, 'who': who, 'refs': [span(r, part) for r in refs]})
        else: out.append({'part': part, 'who': who, 'x': x})
    return out
files['parish'] = {'wedding': service(parish.WEDDING), 'funeral': service(parish.FUNERAL), 'baptism': service(parish.BAPTISM)}

# Two languages: English lessons, and reading with John
def split(x): return [w.strip() for w in x.split(',') if w.strip()]
files['tongues'] = {
    'english': [{'t': a, 'ref': span(b, a), 'words': [[x.strip() for x in w.split('=')] for w in split(c)]} for a, b, c in rows(tongues.ENGLISH, 3)],
    'read': [{'new': split(a), 'key': split(b), 'words': split(c), 'sight': split(d), 'line': e, 'ref': span(f, a)} for a, b, c, d, e, f in rows(tongues.READ, 6)],
}
for u in files['tongues']['read']:
    if len(u['key']) != len(u['new']): problems.append(f"read {u['new']}: a word for each letter")

# Live the story
ink = []
for r, span_, name, x in rows(live.INK, 4):
    a, b = map(int, span_.split('-'))
    book, c, v = re.fullmatch(r'(\w+) (\d+):(\d+)', ref(r, name)).groups()
    there = bible.execute('SELECT count(*) FROM word WHERE book=? AND chapter=? AND verse=?', (BOOKS[book][0], int(c), int(v))).fetchone()[0]
    if not a <= b < there: problems.append(f'{r}: {there} words, not {span_}')
    ink.append({'ref': r, 'a': a, 'b': b, 't': name, 'x': x})
said = [l.split('|') for l in live.MIRROR.strip().split('\n')]
files['live'] = {
    'ink': ink,
    'mirror': [{'x': l[0], 'ref': ref(l[1])} if len(l) > 1 else {'x': l[0]} for l in said],
    'walls': [{'t': t, 'ref': ref(r)} for t, r in rows(live.WALLS, 2)],
    'sit': live.SIT,
    'lies': [{'x': x, 'ref': ref(r)} for x, r in live.LIES],
    'calls': [ref(r) for r in live.CALLS],
    'laps': [{'x': x, 'ref': ref(r)} for x, r in rows(live.LAPS, 2)],
}

if problems:
    print('\n'.join(problems))
    sys.exit(1)
OUT.mkdir(parents=True, exist_ok=True)
total = 0
for name, data in files.items():
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    (OUT / f'{name}.json').write_text(text)
    total += len(text.encode())
print(f'{len(files)} files, {total // 1024} KB; {len(evs)} events, {len(spots)} places, {len(people)} people')
