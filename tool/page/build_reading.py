#!/usr/bin/env python3
"""Writes assets/reading.json and the website's copy from content.py: what the
smarter page shows beside the text. Checks that every verse, word and passage
named there exists. See notes/SMARTER_PAGE.md.

    python3 tool/page/build_reading.py
"""
import collections
import gzip
import json
import os
import re
import sqlite3
import tempfile

import content as C

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = [os.path.join(ROOT, 'assets', 'reading.json'), os.path.join(ROOT, 'web', 'src', 'lib', 'page', 'reading.json')]
BAD = []


def opened(name):
    path = os.path.join(tempfile.mkdtemp(), name)
    with gzip.open(os.path.join(ROOT, 'assets', name + '.gz')) as src, open(path, 'wb') as out:
        out.write(src.read())
    return sqlite3.connect(path)


bible, writings, page = opened('bible.db'), opened('writings.db'), opened('page.db')
CODES = dict(bible.execute('SELECT code, id FROM book'))
CODES.update(writings.execute('SELECT code, id FROM book'))
NAMES = dict(bible.execute('SELECT id, code FROM book'))


def place(ref):
    m = re.fullmatch(r'(\S+) (\d+)(?::(\d+))?', ref)
    return CODES[m[1]], int(m[2]), int(m[3] or 0)


def check(ref, why=''):
    try:
        b, c, v = place(ref)
        if not bible.execute('SELECT 1 FROM verse WHERE book=? AND chapter=? AND CAST(label AS INTEGER)=? AND english<>""', (b, c, v or 1)).fetchone():
            BAD.append(f'no such verse: {ref} {why}')
    except (KeyError, TypeError):
        BAD.append(f'cannot read: {ref} {why}')
    return ref


def number(strong):
    return f'{strong[0]}{int(strong[1:]):04d}'


def lemma(strong):
    """The word itself and how it is written in English letters."""
    n = number(strong)
    row = bible.execute('SELECT lemma, translit, strong, (SELECT COUNT(*) FROM word w WHERE w.strong = l.strong) n FROM lexicon l '
                        'WHERE strong = ? OR strong GLOB ? ORDER BY n DESC', (n, n + '[A-Z]')).fetchone()
    if not row:
        BAD.append(f'no such word: {strong}')
        return '', '', n
    return row[0].split(' ')[0].strip(','), row[1].replace('.', '').split(' ')[0], row[2]


def uses(ref, strong, after=0):
    b, c, v = place(ref)
    n = number(strong)
    return bible.execute('SELECT gloss FROM word WHERE book=? AND chapter=? AND verse BETWEEN ? AND ? AND (strong=? OR strong GLOB ?)', (b, c, v, v + after, n, n + '[A-Z]')).fetchone()


out = {}
out['untranslatable'] = []
for strong, english, say, about, refs in C.UNTRANSLATABLE:
    word, letters, key = lemma(strong)
    for r in refs:
        check(r, strong)
        if not uses(r, strong):
            BAD.append(f'{strong} is not in {r}')
    out['untranslatable'].append({'strong': key, 'word': word, 'letters': letters, 'say': say, 'about': about, 'english': english.split(', '), 'refs': refs})

out['puns'] = []
for ref, one, two, strongs, about in C.PUNS:
    check(ref)
    for s in strongs:
        if not uses(ref, s, 1):
            BAD.append(f'pun {ref}: {s} is not there')
    out['puns'].append({'ref': ref, 'one': one, 'two': two, 'about': about})

out['families'] = []
for root, written, means, branches in C.FAMILIES:
    made = []
    for strong, gloss, ref in branches:
        check(ref, strong)
        word, letters, key = lemma(strong)
        if not uses(ref, strong):
            BAD.append(f'family {root}: {strong} {letters} is not in {ref}')
        made.append([key, word, letters, gloss, ref])
    out['families'].append({'root': root, 'written': written, 'means': means, 'words': made})

out['gospels'] = []
for title, *four in C.GOSPELS:
    row = []
    for code, span in zip(('MAT', 'MRK', 'LUK', 'JHN'), four):
        if not span:
            row.append(None)
            continue
        c, a, b = [int(x) for x in re.fullmatch(r'(\d+):(\d+)(?:-(\d+))?', span + ('' if '-' in span else '-' + span.split(':')[1])).groups()]
        check(f'{code} {c}:{a}', title), check(f'{code} {c}:{b}', title)
        row.append([c, a, b])
    out['gospels'].append([title, row])


def quote(book, chapter, label, word):
    """The sentence or two of a passage around a word, short enough for a card."""
    rows = writings.execute('SELECT label, english FROM verse WHERE book=? AND chapter=? ORDER BY ord', (book, chapter)).fetchall()
    text = next((t for l, t in rows if l == label), None)
    if text is None or word.lower() not in text.lower():
        BAD.append(f'{book} {chapter}:{label} does not say {word}')
        return ''
    text = re.sub(r'\s+', ' ', re.sub(r'\[\d+\]', '', text))
    parts = re.split(r'(?<=[.;?!]) (?=\S)', text)
    i = next(i for i, p in enumerate(parts) if word.lower() in p.lower())
    a = b = i
    while sum(map(len, parts[a:b + 1])) < 320 and (a > 0 or b < len(parts) - 1):
        if b < len(parts) - 1:
            b += 1
        else:
            a -= 1
    got = ' '.join(parts[a:b + 1]).strip()
    return ('' if a == 0 else '… ') + got + ('' if b == len(parts) - 1 else ' …')


out['claims'] = []
BOOKS = {'INT': 114, 'PRO': 110, 'GPE': 106, 'THO': 99, 'JDS': 103, 'MGD': 100, 'PHI': 101}
for title, code, word, refs, about in C.CLAIMS:
    b = BOOKS[code]
    row = writings.execute('SELECT chapter, label FROM verse WHERE book=? AND english LIKE ? ORDER BY chapter, ord', (b, f'%{word}%')).fetchall()
    [check(r, title) for r in refs]
    if not row:
        BAD.append(f'claim: {code} never says {word}')
        continue
    c, l = row[0]
    out['claims'].append({'title': title, 'book': b, 'chapter': c, 'verse': l, 'words': quote(b, c, l, word), 'refs': refs, 'about': about})

out['josephus'] = []
for ref, title, book, at, word, about in C.JOSEPHUS:
    check(ref, title)
    c, l = at.split(':')
    out['josephus'].append({'ref': ref, 'title': title, 'book': book, 'chapter': int(c), 'verse': l, 'words': quote(book, int(c), l, word), 'about': about})

out['letters'] = [{'code': code, 'from': f, 'when': w, 'to': to, 'wrong': wrong, 'hear': hear, 'start': check(start)} for code, f, w, to, wrong, hear, start in C.LETTERS]
out['questions'] = [[check(line.split('|')[0]), line.split('|')[1]] for line in C.QUESTIONS.strip().split('\n')]
out['chats'] = [[t, check(r), u] for t, r, u in C.CHATS]
out['threads'] = [{'title': t, 'refs': [check(r, t) for r in refs]} for t, refs in C.THREADS]
out['travel'] = [check(r) for r in C.TRAVEL]

# Witnesses: every place each one speaks.
voices = {name: i for i, name in page.execute('SELECT id, name FROM voice')}
said = collections.defaultdict(list)
for b, c, data in page.execute('SELECT book, chapter, data FROM page ORDER BY book, chapter'):
    for v, _, _, who in json.loads(data).get('s', []):
        ref = f'{NAMES[b]} {c}:{v}'
        if not said[who] or said[who][-1] != ref:
            said[who].append(ref)
out['witnesses'] = []
for name in C.WITNESSES:
    if name not in voices or len(said[voices[name]]) < 2:
        BAD.append(f'witness {name}: never speaks')
        continue
    out['witnesses'].append([name, voices[name], len(said[voices[name]])])

# The sky: by hand, or else from the sounds of the place (tool/sounds).
scenes = json.load(open(os.path.join(ROOT, 'web', 'src', 'lib', 'sound', 'scenes.json')))['chapters']
SOUNDS = [('storm', 'storm'), ('thunder', 'storm'), ('rain', 'rain'), ('fire', 'fire'), ('waves', 'sea'), ('lapping', 'sea'), ('night', 'night'), ('heaven', 'glory'), ('birds', 'day')]
sky = {k: [list(x) for x in v] for k, v in C.SKY.items()}
seen = collections.Counter()
for key, scene in scenes.items():
    if key in sky:
        continue
    b, c, _ = place(key)
    labels = [int(re.match(r'\d+', l)[0]) for (l,) in bible.execute('SELECT label FROM verse WHERE book=? AND chapter=? ORDER BY ord', (b, c))]
    marks = {}
    for a, z, levels, *_ in scene['spans']:
        seen.update(levels.keys())
        kind = next((s for name, s in SOUNDS if levels.get(name, 0) >= 0.45), '')
        for i in range(int(a), min(len(labels), int(z + 0.99))):
            marks[labels[i]] = marks.get(labels[i]) or kind
    spans, last = [], ''
    for v in labels:
        k = marks.get(v, '')
        if k != last and v:
            spans.append([v, k])
            last = k
    if any(k for _, k in spans):
        sky[key] = spans
out['sky'] = sky
out['siege'] = C.SIEGE

given = {}
for letters, code in writings.execute('SELECT canons, book FROM book_info WHERE canons <> ""'):
    given[next(c for c, i in CODES.items() if i == code)] = letters
out['canons'] = []
for letter, name, about, groups in C.CANONS:
    made = [[title, codes.split()] for title, codes in groups]
    have = [c for _, codes in made for c in codes]
    want = {c for c, letters in given.items() if letter in letters}
    if len(have) != len(set(have)) or set(have) != want:
        BAD.append(f'canon {name}: extra {set(have) - want}, missing {want - set(have)}')
    out['canons'].append({'letter': letter, 'name': name, 'about': about, 'groups': made})

print('sounds:', dict(seen))
print({k: len(v) for k, v in out.items()})
if BAD:
    raise SystemExit('\n'.join(BAD))
text = json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'
for path in OUT:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(text)
print(len(text.encode()) // 1024, 'KiB')
