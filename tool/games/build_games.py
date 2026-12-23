#!/usr/bin/env python3
"""Writes web/src/games/bank.json: the question bank every game draws on, with
the verses already in it, so the games need nothing else. Stops when a verse
does not exist or an answer is not in its verse. See notes/GAMES.md.

    python3 tool/games/build_games.py
"""
import collections
import gzip
import json
import os
import random
import re
import sqlite3
import tempfile

import content as C
from questions import QUESTIONS

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'web', 'src', 'games', 'bank.json')
BAD = []
dice = random.Random(7)


def opened(name):
    path = os.path.join(tempfile.mkdtemp(), name)
    with gzip.open(os.path.join(ROOT, 'assets', name + '.gz')) as src, open(path, 'wb') as out:
        out.write(src.read())
    return sqlite3.connect(path)


bible, page = opened('bible.db'), opened('page.db')
BOOKS = [r for r in bible.execute('SELECT id, code, name FROM book ORDER BY id') if r[0] <= 39 or 55 <= r[0] <= 81]
CODES = {c: i for i, c, _ in BOOKS}
CODE = {i: c for i, c, _ in BOOKS}
TEXT = {}
for b, c, label, text in bible.execute('SELECT book, chapter, label, english FROM verse'):
    if b in CODE and label.isdigit() and text:
        TEXT[f'{CODE[b]} {c}:{label}'] = re.sub(r'\s+', ' ', text).strip()


def text(ref, why=''):
    if ref not in TEXT:
        BAD.append(f'no such verse: {ref} {why}')
    return TEXT.get(ref, '')


def chapter(ref):
    text(ref + ':1')
    return ref


def words(s):
    return [w for w in re.findall(r'[a-z0-9]+', s.lower().replace('’s', '')) if len(w) > 2 and w not in ('the', 'with', 'and', 'like', 'his', 'your', 'they', 'she', 'one', 'that', 'whatever', 'from', 'who')]


out = {}
out['books'] = [[i, c, n, max(r[0] for r in bible.execute('SELECT chapter FROM verse WHERE book=?', (i,)))] for i, c, n in BOOKS]

out['questions'] = []
for ref, q, right, *wrong in QUESTIONS:
    said = text(ref, q).lower()
    loose = right.startswith('~')
    right = right.lstrip('~')
    if not loose and not any(w[:4] in said for w in words(right)):
        BAD.append(f'{ref} does not say “{right}”: {said[:140]}')
    if len(wrong) != 3 or right in wrong:
        BAD.append(f'{ref}: needs three wrong answers')
    out['questions'].append([ref, q, right, *wrong])
few = [c for _, c, _ in BOOKS if sum(q[0].startswith(c + ' ') for q in QUESTIONS) < 2]
if few:
    BAD.append(f'fewer than two questions: {few}')

# Verses worth knowing in each book: the ones other verses point to most.
weight = collections.Counter()
for b, c, v, votes in bible.execute('SELECT to_book, to_chapter, to_verse, SUM(votes) FROM xref WHERE votes > 0 GROUP BY 1, 2, 3'):
    if b in CODE:
        weight[f'{CODE[b]} {c}:{v}'] += votes
best = collections.defaultdict(list)
for ref, _ in weight.most_common():
    code = ref.split(' ')[0]
    if len(best[code]) < 14 and 45 <= len(TEXT.get(ref, '')) <= 170 and re.match(r'[A-Z“‘]', TEXT[ref]):
        best[code].append(ref)
out['verses'] = {c: [[r.split(' ')[1], TEXT[r]] for r in refs] for c, refs in best.items()}

# Who said it: short whole sayings by someone with a name.
voices = {i: (n, k) for i, n, k in page.execute('SELECT id, name, kind FROM voice')}
said = collections.defaultdict(list)
for b, c, data in page.execute('SELECT book, chapter, data FROM page'):
    if b not in CODE:
        continue
    for v, a, z, who in json.loads(data).get('s') or []:
        ref = f'{CODE[b]} {c}:{v}'
        whole = next((t for t, in bible.execute('SELECT english FROM verse WHERE book=? AND chapter=? AND label=?', (b, c, str(v)))), '')
        words_ = re.sub(r'\s+', ' ', whole[a:z]).strip(' “”‘’"')
        if 34 <= len(words_) <= 125 and words_[0].isupper() and words_[-1] in '.!?':
            said[who].append((weight[ref], ref, words_))
# Only people a reader could be expected to know.
KNOWN = set("""God Jesus Adam Eve Cain Noah Abraham Sarah Hagar Lot Isaac Rebekah Esau Jacob Laban Rachel Leah Joseph Judah Pharaoh Moses Aaron Miriam
Balaam Balak Joshua Caleb Rahab Deborah Gideon Jephthah Samson Delilah Naomi Ruth Boaz Hannah Eli Samuel Saul Jonathan David Goliath Abigail Nathan Joab Absalom Bathsheba
Solomon Elijah Ahab Jezebel Obadiah Elisha Naaman Gehazi Jehu Hezekiah Isaiah Rabshakeh Josiah Huldah Nehemiah Sanballat Ezra Esther Mordecai Haman Xerxes Job Satan Elihu
Jeremiah Baruch Ezekiel Nebuchadnezzar Belshazzar Daniel Darius Amos Amaziah Jonah Habakkuk Hosea Gabriel Zechariah Mary Elizabeth Simeon Herod Peter Andrew Philip Nathanael Nicodemus
Martha Thomas Judas Caiaphas Pilate Stephen Paul Ananias Barnabas James Gamaliel Festus Agrippa Felix Cornelius Lydia Silas""".split()) | {'John the Baptist', 'Mary Magdalene'}
out['said'] = []
for who, rows in said.items():
    name, kind = voices[who]
    if name not in KNOWN:
        continue
    rows.sort(reverse=True)
    for _, ref, w in rows[:14 if kind in 'gj' else 5]:
        # A line with the speaker's own name in it gives the game away.
        if name.lower() not in w.lower():
            out['said'].append([ref, w, name, kind])

out['myths'] = [[a, b, r] for a, b, r in C.MYTHS if text(r) or True]
out['truths'] = [[a, r] for a, r in C.TRUTHS if text(r, a) or True]
out['names'] = [[n, k, r] for n, k, r in C.NAMES]
for n, k, r in C.NAMES:
    if n[:5].lower() not in text(r, n).lower():
        BAD.append(f'{n} is not in {r}: {TEXT.get(r)}')
out['events'] = [[a, r] for a, r in C.EVENTS if text(r, a) or True]
out['places'] = [list(p) for p in C.PLACES if text(p[4], p[0]) or True]
art = re.findall(r"Engraving\((\d+), '([^']+)', '([^']+)'\)", open(os.path.join(ROOT, 'lib/art/art_content.dart')).read())
ids = {n: c for _, c, n in BOOKS}
out['art'] = []
for n, title, passage in art:
    m = re.match(r'(.+?) (\d+):(\d+)', passage)
    if m[1] in ids:
        out['art'].append([int(n), title, f'{ids[m[1]]} {m[2]}:{m[3]}'])

out['roads'] = []
for key, who, pic, sound, ref, steps in C.ROADS:
    text(ref)
    out['roads'].append([key, who, pic, sound, ref, [[a, b, c, d, e, text(e, who)] for a, b, c, d, e in steps]])
out['cards'] = [[k, n, chapter(r), a, line] for k, n, r, a, line in C.CARDS]
out['scrolls'] = [[chapter(c), riddle, about, ref, text(ref)] for c, riddle, about, ref in C.SCROLLS]
out['tasks'] = [[a, r, text(r)] for a, r in C.TASKS]
out['temple'] = [[a, m, n, r, text(r)] for a, m, n, r in C.TEMPLE]
out['rooms'] = [[k, n, chapter(r), line, [[c, text(c)] for c in C.CLUES[k]]] for k, n, r, line in C.ROOMS]
if len(C.TASKS) != 40:
    BAD.append(f'{len(C.TASKS)} tasks')

out['torn'] = []
for ref, gone, other in C.TORN:
    t = text(ref)
    for w in gone:
        if not re.search(rf'\b{w}\b', t):
            BAD.append(f'{ref} does not say {w}: {t}')
    for w in other:
        if re.search(rf'\b{w}\b', t, re.I):
            BAD.append(f'{ref} does say {w}')
    out['torn'].append([ref, t, gone, other])

out['build'] = []
for ref, _ in C.BUILD:
    code, cv = ref.split(' ')
    c, v = cv.split(':')
    rows = bible.execute('SELECT text, translit, gloss FROM word WHERE book=? AND chapter=? AND verse=? ORDER BY pos', (CODES[code], c, v)).fetchall()
    tiles = []
    for w, say, gloss in rows:
        w = re.sub(r'[\u0591-\u05af\u05bd\u05c0\u05c3]', '', w).strip(' .,;·׃¶')
        gloss = re.sub(r'\s+', ' ', re.sub(r'[\[\]]', '', gloss)).strip(' .,;:')
        gloss = '·' if gloss in ('<obj.>', '<the>') else gloss.replace('<obj.>', '').replace('<the>', '').strip()
        if w:
            tiles.append([w, say.replace('.', '').lower(), gloss])
    if not 2 <= len(tiles) <= 20:
        BAD.append(f'{ref}: {len(tiles)} words')
    out['build'].append([ref, 'he' if CODES[code] < 40 else 'el', tiles, text(ref)])

for *_, ref, about in C.SAYINGS:
    text(ref)
for *_, ref in C.HEARD:
    text(ref)
out['sayings'] = [list(s) for s in C.SAYINGS]
out['heard'] = [list(s) for s in C.HEARD]

# Hidden links: pairs far apart that many readers have joined.
pairs, seen = [], collections.Counter()
for b, c, v, b2, c2, v2, votes in bible.execute('SELECT book, chapter, verse, to_book, to_chapter, to_verse, votes FROM xref WHERE votes >= 18 ORDER BY votes DESC'):
    if b not in CODE or b2 not in CODE or abs(b - b2) < 3:
        continue
    one, two = f'{CODE[b]} {c}:{v}', f'{CODE[b2]} {c2}:{v2}'
    a, z = TEXT.get(one, ''), TEXT.get(two, '')
    if 40 <= len(a) <= 135 and 40 <= len(z) <= 135 and not seen[one] and not seen[two] and seen[CODE[b]] < 9 and seen[CODE[b2]] < 9:
        for k in (one, two, CODE[b], CODE[b2]):
            seen[k] += 1
        pairs.append([one, a, two, z, votes])
out['pairs'] = pairs[:110]

# The daily puzzle: one plain word of four to seven letters out of a verse worth knowing.
puzzles, used = [], collections.Counter()
count = collections.Counter(w for t in TEXT.values() for w in set(re.findall(r'\b[a-z]{4,7}\b', t)))
DULL = set('that with this from have will your they them their when what were who shall then there which into upon even also those these because before after about been being does would could should where while whom whose said says things thing every among under over again such than more most very only just like made make came come went goes gone give gave given take took taken says saying called having doing himself itself anyone someone nothing cannot through therefore against without toward another whoever became become until unless'.split())
for ref, _ in weight.most_common(2400):
    t = TEXT.get(ref, '')
    if not 50 <= len(t) <= 150:
        continue
    pick = [w for w in re.findall(r'\b[a-z]{4,7}\b', t) if w not in DULL and 25 <= count[w] <= 900 and used[w] < 3 and len(re.findall(rf'\b{w}\b', t, re.I)) == 1]
    if pick:
        w = max(pick, key=lambda w: (len(w), -used[w]))
        used[w] += 1
        puzzles.append([ref, t, w])
dice.shuffle(puzzles)
out['puzzles'] = puzzles[:500]

# The map: only the lands of the Bible, and fewer points.
lands = json.loads(gzip.open(os.path.join(ROOT, 'assets/map.json.gz')).read())
W, E, S, N = 9, 52, 27, 43


def thin(line):
    pts = [(line[i], line[i + 1]) for i in range(0, len(line), 2)]
    if not any(W < x < E and S < y < N for x, y in pts):
        return None
    keep = [pts[0]]
    for p in pts[1:-1]:
        near = 34 < p[0] < 37 and 29 < p[1] < 34
        if abs(p[0] - keep[-1][0]) + abs(p[1] - keep[-1][1]) > (0.03 if near else 0.13):
            keep.append(p)
    keep.append(pts[-1])
    return [round(n, 2) for p in keep for n in p]


out['map'] = {k: [t for t in map(thin, lands[k]) if t and len(t) > 7] for k in ('coast', 'river', 'lake')}

if BAD:
    print('\n'.join(BAD))
    raise SystemExit(f'{len(BAD)} mistakes; nothing written')
# The rest was for the quizzes, which are gone.
out = {k: out[k] for k in ('books', 'verses', 'art', 'cards', 'temple', 'rooms', 'sayings', 'heard', 'puzzles')}
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in out.items()}, os.path.getsize(OUT))
