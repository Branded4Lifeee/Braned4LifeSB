#!/usr/bin/env python3
"""Writes assets/page.db.gz: what the smarter page knows about each chapter.

    python3 tool/page/build_page.py SOURCES

SOURCES holds two folders, both CC BY 4.0 (see notes/SMARTER_PAGE.md):
  speaker-quotations/  tsv/Clear-Aligned-Projections.tsv
  macula-hebrew/       WLC/lowfat/*.xml
  macula-greek/        SBLGNT/tsv/macula-greek-SBLGNT.tsv

Table page(book, chapter, data) holds JSON:
  s  who speaks: [verse, from, to, voice]            places in the verse's English
  p  who a pronoun is: [verse, from, to, sure, [[name, chapter, verse]...]]
  k  kind of sentence: [verse, from, to, "p" promise | "c" command | "q" question | "w" warning]
  h  the chapter's heartbeat: [verse, strength 0 to 9, tone -1 dark | 0 | 1 bright]
  e  what a verse quotes: [verse, book, chapter, verse, last verse]
Table voice(id, name, kind): kind is "g" for God, "j" for Jesus, "f" for a woman, "m" for the rest.
"""
import collections, csv, glob, gzip, json, os, re, shutil, sqlite3, sys, tempfile, unicodedata
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1]
tmp = tempfile.mkdtemp()


def unpack(name):
    path = os.path.join(tmp, name)
    with gzip.open(os.path.join(ROOT, 'assets', name + '.gz')) as a, open(path, 'wb') as b:
        shutil.copyfileobj(a, b)
    return sqlite3.connect(path)


bible = unpack('bible.db')
layout = unpack('layout.db')
CODES = {code: i for i, code in bible.execute('SELECT id, code FROM book')}
NAMES = {name: i for i, name in bible.execute('SELECT id, name FROM book')}
CANON = [*range(1, 40), *range(55, 82)]
text = collections.OrderedDict()  # (book, chapter, verse) -> English
ORD = {}
for b, c, o, label, en in bible.execute('SELECT book, chapter, ord, label, english FROM verse ORDER BY book, chapter, ord'):
    m = re.match(r'\d+', label)
    if b in CANON and m:
        text.setdefault((b, c, int(m[0])), en)
        ORD[b, c, o] = int(m[0])
out = collections.defaultdict(lambda: collections.defaultdict(list))

# ---- Who speaks -----------------------------------------------------------------
Span = collections.namedtuple('Span', 'v0 a v1 b')  # the opening mark to the closing one


def outer_quotes(book):
    """The outermost quotations of a book, each from its opening mark to its closing one."""
    found, stack, start = [], [], None
    last = None
    for key in [k for k in text if k[0] == book]:
        t = text[key]
        for i, ch in enumerate(t):
            if ch == '“':
                if not stack:
                    start = (key, i)
                    stack.append('d')
                elif stack[-1] == 's':
                    stack.append('d')
                # Otherwise a new paragraph of the same words.
            elif ch == '‘':
                if stack and stack[-1] == 'd':
                    stack.append('s')
            elif ch == '’':
                word = i > 0 and t[i - 1].isalpha() and i + 1 < len(t) and t[i + 1].isalpha()
                if not word and stack and stack[-1] == 's':
                    stack.pop()
            elif ch == '”' and stack:
                while stack and stack[-1] == 's':
                    stack.pop()
                if stack:
                    stack.pop()
                if not stack:
                    found.append(Span(*start, key, i + 1))
        last = key
    if stack:
        found.append(Span(*start, last, len(text[last])))
    return found


def ref(s):
    m = re.match(r'(\w+) (\d+):(\d+)', s)
    return (CODES[m[1]], int(m[2]), int(m[3])) if m and m[1] in CODES else None


rows = []
with open(os.path.join(SRC, 'speaker-quotations/tsv/Clear-Aligned-Projections.tsv'), encoding='utf-8') as f:
    for r in csv.DictReader(f, delimiter='\t'):
        if r['SPEAKER (FCBH)'].lower().startswith('narrator'):
            continue
        a, z, p = ref(r['START VS']), ref(r['END VS']), ref(r['PROJECTION START'])
        if a and z and p:
            rows.append((a, z, p, int(re.sub(r'\D', '', r['CLEAR START'])[8:11] or 0), r['SPEAKER (FCBH)'], r['QUOTE TYPE']))
rows.sort(key=lambda r: (r[2], r[3]))
length = collections.Counter()
for b, c, v in bible.execute('SELECT book, chapter, verse FROM word'):
    length[b, c, v] += 1

FEMALE, MANY = set(), set()
with open(os.path.join(SRC, 'speaker-quotations/tsv/character_detail.semantic_data.tsv'), encoding='utf-8') as f:
    for r in csv.reader(f, delimiter='\t'):
        if len(r) > 2 and r[2] == 'Female':
            FEMALE.add(r[0])
        if len(r) > 2 and r[1] not in ('1', 'MaxSpeakers'):
            MANY.add(r[0])
FIX = {'Jews, the': 'The Jews', 'scripture': 'Scripture', 'Jacob (Israel)': 'Jacob', 'Abraham (Abram)': 'Abraham', 'Sarah (Sarai)': 'Sarah'}


def plain(name):
    """'Hezekiah, king of Judah' is Hezekiah on the page."""
    if name in FIX:
        return FIX[name]
    n = re.sub(r'\s*\([^)]*\)', '', name)
    head, _, tail = n.partition(', ')
    # 'Israel, men of' is the men of Israel; any other tail only tells namesakes apart.
    n = f'{tail} {head}' if tail.endswith(' of') else f'{tail} {head.lower()}' if re.fullmatch(r'[A-Z][a-z]+', tail) and head[:1].islower() else head
    n = re.sub(r'\s+\d+$', '', n).strip().replace("'", '’').replace('Yahweh', 'the LORD')
    return n[:1].upper() + n[1:]


voices = {}


def voice(name):
    n = plain(name)
    if n not in voices:
        kind = 'g' if n in ('God', 'The Holy Spirit', 'Holy Spirit') else 'j' if n == 'Jesus' else 'f' if name in FEMALE else 'm'
        voices[n] = (len(voices), n, kind)
    return voices[n][0]


by_book = collections.defaultdict(list)
for r in rows:
    by_book[r[0][0]].append(r)
keys = list(text)
at = {k: i for i, k in enumerate(keys)}
VERB = r'(?:said|says|answered|replied|asked|told|declared|commanded|shouted|cried|called|responded|exclaimed|insisted|demanded|spoke|urged|begged|pleaded|warned|added|continued)'
ALIAS = {'God': ['LORD', 'God', 'Lord', 'voice', 'He'], 'Jesus': ['Jesus', 'Lord', 'He'], 'Adam': ['man', 'Adam'], 'Eve': ['woman', 'Eve'], 'Paul': ['Paul', 'Saul']}
changed = nobody = 0
# Put right by hand: (verse, which quotation in it) and who speaks, as the source names them.
BY_HAND = {('JHN 1:42', 0): 'Jesus', ('NUM 14:2', 0): 'Israelites', ('NUM 16:3', 0): 'Korah', ('NUM 16:12', 0): 'Dathan', ('1SA 3:6', 1): 'Samuel', ('1KI 12:12', 0): 'Rehoboam',
           ('2CH 10:12', 0): 'Rehoboam', ('1KI 20:13', 0): 'prophet', ('2CH 24:20', 0): 'Zechariah', ('MAT 26:17', 0): 'disciples', ('1SA 18:23', 0): 'David',
           ('GEN 27:1', 0): 'Isaac (old)', ('JHN 18:22', 0): 'officials of high priest', ('1KI 18:24', 0): 'Israelites',
           ('LUK 24:19', 0): 'Jesus', ('LUK 24:19', 1): 'Cleopas', ('LUK 24:19', 2): 'Cleopas', ('LUK 24:34', 0): 'disciples',
           # Every speaker in Mark, checked by eye for the cast's reading (tool/voices/cast.py).
           ('MRK 1:37', 0): 'Peter', ('MRK 5:9', 1): 'Demons', ('MRK 5:9', 2): 'Demons', ('MRK 6:22', 0): 'Herod Antipas',
           ('MRK 6:24', 0): 'Herodias’ daughter', ('MRK 6:37', 1): 'Disciples', ('MRK 8:20', 0): 'Jesus', ('MRK 9:11', 0): 'Disciples',
           ('MRK 9:17', 0): 'Father of demon-possessed boy', ('MRK 9:26', 0): 'Crowd', ('MRK 9:28', 0): 'Disciples', ('MRK 10:37', 0): 'John',
           ('MRK 10:39', 0): 'John', ('MRK 10:48', 0): 'Bartimaeus', ('MRK 10:49', 0): 'Jesus', ('MRK 12:16', 1): 'Spies', ('MRK 13:1', 0): 'Disciples',
           ('MRK 14:12', 0): 'Disciples', ('MRK 14:18', 0): 'Jesus', ('MRK 14:22', 0): 'Jesus', ('MRK 14:32', 0): 'Jesus', ('MRK 14:63', 0): 'Caiaphas',
           ('MRK 14:70', 0): 'People', ('MRK 15:2', 0): 'Pilate', ('MRK 15:14', 0): 'Pilate', ('MRK 15:14', 1): 'Pilate'}
CODE_OF = {i: c for c, i in CODES.items()}
odd = collections.Counter()


def aliases(name):
    n = plain(name)
    small = {'the', 'of', 'a', 'an', 'to', 'who', 'and', 'from', 'men', 'two', 'all', 'in', 'at', 'with'}
    return ALIAS.get(n) or [w for w in re.findall(r'[\w-]+', n) if w.lower() not in small]


def told(before, after, name, last):
    """How well the words around a quotation say that [name] is speaking."""
    score = 0
    holy = plain(name) in ('God', 'Jesus')
    for part, front in ((re.split(r'[.?!”]\s+', before)[-1], True), (re.split(r'[.?!“]', after)[0], False)):
        verbs = list(re.finditer(rf'\b{VERB}\b', part))
        if not verbs:
            continue
        m = verbs[-1] if front else verbs[0]
        subject, rest = part[:m.start()], part[m.end():]
        if not front:
            # “...,” asked the LORD God: the speaker may come after the verb.
            cut = re.split(r'\bto\b|,', rest)[0]
            subject, rest = subject + cut, rest[len(cut):]
        # “He came to Jesus and said”: whoever comes after such a word is spoken to, not speaking.
        subject = re.sub(r'\b(?:to|with|from|before|for|against|upon|toward|called|summoned|met|saw|approached) (?:the |his |her |their |King )?(?:older son |son |brother )?[A-Z]\w+\b(?!,? who $)', ' ', subject)
        own = [w for w in aliases(name) if w != 'He']
        if any(re.search(rf'\b{re.escape(w)}\b', subject, 0 if w[0].isupper() else re.I) for w in own):
            score += 4
        if any(re.search(rf'\b{re.escape(w)}\b', rest) for w in own):
            score -= 2
        if re.search(r'\w.*\bHe\b' if front else r'\bHe\b', subject):
            score += 3 if holy else 0
        if re.search(r'\b[Ss]he\b', subject):
            score += 3 if name in FEMALE else -3
        elif re.search(r'\b[Tt]hey\b', subject):
            score += 3 if name in MANY else -2
        elif re.search(r'\bhe\b', subject):
            score += -3 if name in FEMALE or name in MANY or holy else 1
        if re.search(r'\b(?:replied|answered|responded)\b', part) and name == last:
            score -= 2
    return score


for book in CANON:
    here = by_book[book]
    quotes = outer_quotes(book)
    starts = collections.defaultdict(list)
    for q in quotes:
        starts[q.v0].append(q)
    said = collections.defaultdict(list)  # verse -> [(from, to, name)]
    for v, qs in starts.items():
        cover = [r for r in here if r[0] <= v <= r[1]]
        begun = [r for r in cover if r[2] == v]
        for i, q in enumerate(qs):
            if not cover:
                nobody += 1
                continue
            if len({r[4] for r in cover}) == 1:
                who = cover[0][4]
            elif len(begun) == len(qs):
                who = begun[i][4]
            elif begun:
                spot = q.a / max(1, len(text[v]))
                earlier = [r for r in cover if r[2] < v]
                options = [(abs(r[3] / max(1, length[v]) - spot), n, r) for n, r in enumerate(begun)]
                if earlier and i == 0 and q.a == 0 and min(options)[0] > 0.3:
                    who = earlier[-1][4]
                else:
                    who = min(options)[2][4]
            else:
                before = [r for r in cover if r[2] <= v]
                who = (before or cover)[-1][4]
            # Where a verse has more than one voice, the words around the quotation decide.
            prior = qs[i - 1] if i and qs[i - 1].v1 == v else None
            gap = text[v][prior.b if prior else 0:q.a]
            end = qs[i + 1].a if i + 1 < len(qs) else len(text[v])
            after = text[v][q.b:end] if q.v1 == v else ''
            if q.v1 == v and i + 1 < len(qs) and re.search(r'[.?!]”$', text[v][:q.b]) and re.search(r'[,:] ?$', after) and text[v][end + 1:end + 2].isupper():
                after = ''  # these words lead into the next quotation
            own = re.search(rf'^[^.?!“]*\b{VERB}\b', after)
            if prior and re.search(r'[,—-]”$', text[v][:prior.b]) and text[v][q.a + 1:q.a + 2].islower():
                who = last
            else:
                here_now = {r[4] for r in cover}
                # Somebody else in the chapter, if the words name them outright.
                options = {o: 0 for o in here_now} | {r[4]: -2.5 for r in here if r[0][1] == v[1] and abs(r[0][2] - v[2]) < 16 and r[4] not in here_now}
                for r in here:
                    if r[4] not in options and any(w[0].isupper() and w not in ('He', 'Lord') and re.search(rf'\b{w}\b', after or gap) for w in aliases(r[4])[:1]):
                        options[r[4]] = -2.8

                def score(o):
                    n = told(gap, after, o, last if prior else None) + options[o] + (1 if o == who else 0)
                    if prior and not own and o == last:
                        # “...,” he said. “...” goes on; “...” “...” is an answer.
                        n += 3 if re.fullmatch(rf'[^.?!]*\b{VERB}\b[^.?!]*[.,:] ?', gap) else -3 if not gap.strip() else 0
                    return n
                ranked = sorted(options, key=lambda o: (-score(o), o))
                best = ranked[0]
                if best not in here_now and score(best) < 0.5 and len(ranked) > 1 and score(ranked[1]) == score(best):
                    best = who
                changed += best != who
                who = best
            # “..., Peter said,” leaves no room for doubt.
            for part, find in ((gap, rf'\b([A-Z][a-z]+(?:-[a-z]+)?) {VERB}(?: to \w+)?, ?$'), (after, rf'^ ([A-Z][a-z]+(?:-[a-z]+)?) {VERB}\b')):
                m = re.search(find, part)
                if m and m[1] not in ('He', 'She', 'They', 'And', 'Then', 'So', 'Now', 'Again') and m[1] not in aliases(who):
                    match = [r[4] for r in sorted(here, key=lambda r: abs(r[0][1] - v[1])) if plain(r[4]).split()[0] == m[1] or m[1] in ALIAS.get(plain(r[4]), [])]
                    if match:
                        who = match[0]
                    else:
                        odd[m[1]] += 1
            who = BY_HAND.get((f'{CODE_OF[book]} {v[1]}:{v[2]}', i), who)
            last = who
            for k in keys[at[v]:at[q.v1] + 1]:
                # Past the reach of what is known, nobody is named.
                if k != v and not any(r[0] <= k <= r[1] and r[4] == who for r in here) and at[k] - at[v] > 2:
                    break
                said[k].append((q.a if k == v else 0, q.b if k == q.v1 else len(text[k]), who))
    # Words with no quotation marks here that others print as speech: a whole verse at a time.
    quoted = set(said)
    for a, z, p, w, who, kind in here:
        if kind not in ('Implicit', 'Normal') or a not in at or z not in at:
            continue
        for k in keys[at[a]:at[z] + 1]:
            if k in quoted or '“' in text[k] or k in said:
                continue
            if kind == 'Implicit' and k >= p:
                said[k].append((0, len(text[k]), who))
    for k, spans in said.items():
        for x, y, who in sorted(spans):
            out[k[0], k[1]]['s'].append([k[2], x, y, voice(who)])
print(f'speakers: {sum(len(d["s"]) for d in out.values())} pieces, {len(voices)} voices; '
      f'{nobody} quotations with nobody named; {changed} settled by the words around them')

# ---- Who "he" is ------------------------------------------------------------------


def letters(s):
    return ''.join(ch for ch in unicodedata.normalize('NFD', s) if '\u05d0' <= ch <= '\u05ea')


# Hebrew numbering to the English one, by matching whole verses.
english_ref = collections.defaultdict(dict)
verse_words = collections.defaultdict(list)
for b, c, v, t in bible.execute('SELECT book, chapter, verse, text FROM word WHERE book < 40 ORDER BY book, chapter, verse, pos'):
    verse_words[b, c, v].append(letters(t))
for (b, c, v), ws in verse_words.items():
    english_ref[b].setdefault(''.join(ws), (c, v))

Token = collections.namedtuple('Token', 'place order label proper refs person number gender noun')
tokens = {}
WC = '{http://www.w3.org/XML/1998/namespace}id'
missed = 0
for path in sorted(glob.glob(os.path.join(SRC, 'macula-hebrew/WLC/lowfat/*-lowfat.xml'))):
    verses = collections.OrderedDict()
    for w in ET.parse(path).iter('w'):
        r = w.get('ref')
        if r:
            verses.setdefault(r.split('!')[0], []).append(w)
    for r, ws in verses.items():
        code, cv = r.split(' ')
        b = CODES.get(code)
        if b is None:
            continue
        c, v = map(int, cv.split(':'))
        ws.sort(key=lambda w: w.get(WC))
        found = english_ref[b].get(letters(''.join(w.text or '' for w in ws)))
        if found is None:
            missed += 1
            found = (c, v)
        for n, w in enumerate(ws):
            i = re.sub(r'\D', '', w.get(WC))
            tokens['h' + i] = Token((b, *found), n, w.get('english') or w.get('gloss') or '', w.get('type') == 'proper',
                                    ['h' + x for x in re.findall(r'\d+', w.get('participantref') or w.get('subjref') or '')],
                                    w.get('person'), w.get('number'), w.get('gender'), w.get('class') in ('noun', 'adj', 'np'))
with open(os.path.join(SRC, 'macula-greek/SBLGNT/tsv/macula-greek-SBLGNT.tsv'), encoding='utf-8') as f:
    for n, r in enumerate(csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE)):
        p = ref(r['ref'])
        person = r['person'] or ('third' if r['strong'] in ('846', '1565', '3778') and r['class'] == 'pron' else '')
        tokens[r['xml:id']] = Token(p, n, r['english'] or r['gloss'], r['type'] == 'proper', re.findall(r'n\d+', r['referent'] or r['subjref'] or ''),
                                    person, r['number'], r['gender'], r['class'] in ('noun', 'adj'))
print(f'{len(tokens)} original words; {missed} Hebrew verses matched by number only')
BAD = {'', 'he', 'him', 'his', 'she', 'her', 'they', 'them', 'their', 'who', 'which', 'that', 'this', 'these', 'those', 'one', 'it', 'i', 'you', 'we', 'me', 'my', 'your',
       'whom', 'whose', 'what', 'all', 'everyone', 'anyone', 'someone', 'and', 'the', 'other', 'another', 'to', 'of', 'a', 'both', 'each', 'some', 'any', 'no one', 'whoever', 'self', 'own', 'us', 'our'}
SAID = {'Yahweh': 'the LORD', 'YHWH': 'the LORD', 'LORD': 'the LORD', 'Lord': 'the Lord', 'God': 'God', 'Christ': 'Christ', 'Pharaoh': 'Pharaoh'}


def named(i, seen=()):
    """Who a word points at, as {(name, place)}, following one pronoun to the next."""
    tok = tokens.get(i)
    if not tok or i in seen or len(seen) > 12:
        return []
    label = re.sub(r'[^\w’\' -]', ' ', tok.label).strip()
    label = re.sub(r'^(?:the|a|an|of|to|his|her|their|my|your|our) ', '', label)
    if tok.refs:
        return [x for r in tok.refs[:3] for x in named(r, (*seen, i))]
    label = re.sub(r'[’\']s$', '', label)
    if label.lower() in BAD or not tok.noun:
        return []
    if label.lower() == 'spirit':
        name = 'the Spirit'
    elif label[:1].isupper():
        name = SAID.get(label, label)
        if re.search(r'(?:ites|ines|ians|sees|cees|Jews|Gentiles|Greeks|Romans)$', name):
            name = 'the ' + name
    else:
        name = 'the ' + re.sub(r'\b(jew|gentile|leviathan|sabbath)', lambda m: m[0].capitalize(), label)
    return [(name, tok.place)]


GROUPS = [(re.compile(r'\b(?:he|him|his|himself)\b', re.I), 'm'), (re.compile(r'\b(?:she|her|hers|herself)\b', re.I), 'f'),
          (re.compile(r'\b(?:they|them|their|theirs|themselves)\b', re.I), 'p')]
DIVINE = {'the son', 'the maker', 'the father', 'the spirit', 'the king', 'God', 'the LORD', 'the Lord', 'Jesus', 'Christ', 'the Spirit', 'the Father', 'the Son', 'Spirit', 'the Holy One', 'the Most High', 'the Almighty', 'the Messiah'}
pointing = collections.defaultdict(list)
for i, tok in tokens.items():
    if tok.refs and tok.person == 'third' and tok.place in text:
        who = named(i)
        if who:
            kind = 'p' if tok.number == 'plural' or len({w[0] for w in who}) > 1 else 'f' if tok.gender == 'feminine' else 'm'
            pointing[tok.place].append((tok.order, kind, who))
sure = unsure = none = 0
for key, en in text.items():
    refs = sorted(pointing.get(key, []), key=lambda r: r[0])
    for find, kind in GROUPS:
        spots = list(find.finditer(en))
        if not spots:
            continue
        mine = [w for _, k, w in refs if k == kind]
        if not mine:
            none += len(spots)
            continue

        def ident(w):
            return tuple(sorted({n for n, _ in w}))
        for n, m in enumerate(spots):
            pick = mine
            if kind == 'm':
                capital = m[0][0].isupper()
                opens = not re.search(r'[\w,;:—][”’]?\s*$', en[:m.start()])
                holy = [w for w in mine if set(ident(w)) & DIVINE]
                rest = [w for w in mine if not set(ident(w)) & DIVINE]
                if capital and not opens and holy:
                    pick = holy
                elif capital and not opens:
                    continue
                elif not capital and rest:
                    pick = rest
                elif not capital and holy:
                    # A small "he" is not God in this translation.
                    continue
            kinds = collections.OrderedDict((ident(w), w) for w in pick)
            if len(kinds) == 1:
                chosen, certain = [pick[0]], int(len(pick) >= len(spots))
            elif len(pick) == len(mine) == len(spots):
                chosen, certain = [pick[n]], 1
            else:
                chosen, certain = list(kinds.values())[:3], 0
            people = []
            for w in chosen:
                for name, (_, c, v) in w:
                    if m[0][0].isupper() and not re.search(r'(?:^|[.?!]|[“‘])[”’]?\s*$', en[:m.start()]) and set(ident(w)) & DIVINE and name[:4] == 'the ':
                        name = 'the ' + name[4:5].upper() + name[5:]
                    if all(p[0] != name for p in people):
                        people.append([name, c, v])
            sure += certain
            unsure += not certain
            out[key[0], key[1]]['p'].append([key[2], m.start(), m.end(), certain, people[:4]])
print(f'pronouns: {sure} sure, {unsure} with a choice, {none} left alone')

# ---- Promise, command, question or warning ------------------------------------------
BASE = collections.Counter()
imper = set()
for b, c, v, gloss, morph in bible.execute('SELECT book, chapter, verse, gloss, morph FROM word'):
    if (b < 40 and re.search(r'(?:^H|/)V\wv', morph)) or (b > 54 and re.match(r'V-\w+M-2', morph)):
        imper.add((b, c, v))
        for w in re.findall(r'[a-z]+', gloss.lower())[:3]:
            BASE[w] += 1
NOT_VERBS = {'you', 'the', 'and', 'to', 'of', 'please', 'he', 'it', 'him', 'them', 'me', 'in', 'on', 'for', 'a', 'they', 'yourselves', 'yourself', 'up', 'down', 'out', 'your', 'must', 'then', 'now',
             'this', 'that', 'who', 'all', 'if', 'as', 'one', 'my', 'his', 'with', 'from', 'by', 'not', 'may', 'over', 'i', 'we', 'is', 'are', 'was', 'were', 'has', 'have', 'at', 'away', 'which', 'so', 'or', 'but', 'her', 'she', 'there', 'thus', 'let', 'like', 'thanks'}
VERBS = {w for w, n in BASE.items() if n > 2 and w not in NOT_VERBS and len(w) > 1}
THREAT = re.compile(r'\b(?:destroy|punish|strike|wrath|anger|sword|curse|cut off|consume|famine|plague|desolat|perish|death|die|kill|slay|scatter|hell|condemn|judg(?!es?\b)|suffer|fury|disaster|calamity|devour|avenge|vengeance|against (?:you|them|him)|uproot|reject|cast (?:you|them) out|captive|exile|burn|woe)\w*', re.I)
WARN = re.compile(r'\b(?:woe to|beware|be careful|be on (?:your )?guard|watch out|take heed|lest|or you will|do not be deceived|see to it|you will surely die|be warned|I warn you|will not enter|unless you)\b', re.I)
PROMISE = re.compile(r'\b(?:I (?:will|have (?:loved|redeemed|called|chosen|summoned))|I am with you|you will (?:be|have|find|receive|know|live|see|seek|call)|will (?:be saved|give|never|not (?:perish|fail|leave)|inherit|have eternal life|be given|be opened|be comforted|be filled|receive|save|bless))\b')
COMMAND = re.compile(r'^(?:You (?:shall|must)|Do not|Never|Let (?:us|him|her|them|your|no|the|everyone|each|not)|Be|Have|Always)\b')
KNOWN = {(CODES[r.split()[0]], *map(int, re.split('[ :]', r)[1:])) for r in
         'ROM 8:28,ROM 8:1,ROM 8:38,ROM 8:39,ROM 10:13,PHP 4:19,PHP 1:6,PHP 4:7,1JN 1:9,1CO 10:13,2CO 12:9,HEB 13:5,JAS 1:5,ISA 40:31,ISA 54:17,PSA 23:4,PSA 23:6,PSA 34:18,PSA 46:1,PSA 91:4,PSA 91:7,PSA 121:7,PSA 121:8,'
         'PSA 145:18,PRO 3:6,LAM 3:22,DEU 31:8,JOS 1:9,2CO 5:17,REV 21:4,1PE 5:7,2TI 1:7,GAL 6:9,EPH 3:20,JHN 3:16,JHN 14:27,MAT 11:28,2PE 3:9,2CO 1:20,1TH 5:24,PSA 37:4,PSA 55:22,PSA 147:3,PSA 32:8,ISA 26:3,NAM 1:7'.split(',')}
holy_voice = {i for i, _, k in voices.values() if k in 'gj'}
tally = collections.Counter()
for key, en in text.items():
    spoken = [s for s in out[key[0], key[1]]['s'] if s[0] == key[2] and s[3] in holy_voice]
    for m in re.finditer(r'[^.?!]+[.?!]*[”’]*\s*', en):
        s = m[0].strip()
        if len(s) < 4:
            continue
        a, z = m.start() + len(m[0]) - len(m[0].lstrip()), m.start() + len(m[0].rstrip())
        said = any(x <= a + 2 and a < y for _, x, y, _ in spoken)
        inner = re.split(r'[“‘]', s)[-1].strip() if a and not said else s.strip('“‘ ')
        inner = re.sub(r'^(?:And|But|So|Therefore|Then|Now|Instead|Rather|Finally|For this reason|Yet|O \w+),? ', '', inner)
        inner = inner[:1].upper() + inner[1:]
        first = re.match(r'[A-Z][a-z]+', inner)
        if re.search(r'\?[”’]*$', s):
            kind = 'q'
        elif WARN.search(s) or (said and re.search(r'\bI will\b|\bwill (?:be|die)\b', s) and THREAT.search(s)):
            kind = 'w'
        elif key in KNOWN or (said and PROMISE.search(s) and not THREAT.search(s)):
            kind = 'p'
        elif COMMAND.search(inner) or (key in imper and first and first[0].lower() in VERBS and not re.match(r'\w+ (?:is|was|were|are|has|had|said|went|came)\b', inner)):
            kind = 'c'
        else:
            continue
        # Only the words themselves, not who said them.
        opened = s.rfind('“')
        if opened > 0 and '”' not in s[:opened] and '”' not in s[opened:-1]:
            a += opened
        tally[kind] += 1
        out[key[0], key[1]]['k'].append([key[2], a, z, kind])
print('named but not known:', dict(odd))
print('kinds:', dict(tally))

# ---- The heartbeat ---------------------------------------------------------------------
DARK = re.compile(r'\b(?:death|die[ds]?|dead|kill\w*|slay|slain|murder\w*|blood\w*|weep\w*|wept|mourn\w*|cry|cried|cries|tears|grie\w+|sorrow\w*|afraid|fear\w*|terr\w+|trembl\w+|dread|wrath|anger|angry|fury|rage\w*|curse\w*|destroy\w*|destruction|perish\w*|sword|war|battle|enem\w+|wicked\w*|evil|sin|sins|sinned|betray\w*|crucif\w+|cross|grave|darkness|storm|flood\w*|fire|burn\w*|plague\w*|famine|anguish|distress\w*|suffer\w*|afflict\w*|forsaken|alone|ashamed|shame|pain|troubled|crushed|pierced|struck|strike|hate\w*|condemn\w*|woe|bitter\w*|lament\w*|desolat\w+|fled|flee|perishing)\b', re.I)
BRIGHT = re.compile(r'\b(?:joy\w*|rejoic\w+|glad\w*|sing|sang|song|praise\w*|glory|glorious|bless\w*|love\w*|peace|hope|save[ds]?|salvation|redeem\w*|heal\w*|risen|rose|raised|alive|life|live|light|victory|deliver\w*|mercy|merciful|grace|compassion\w*|forgiv\w+|comfort\w*|hallelujah|thank\w*|laugh\w*|dance\w*|feast|crown\w*|holy|wonder\w*|marvel\w*|shout\w*|delight\w*|beloved|strength\w*|everlasting|eternal|forever)\b', re.I)
for (b, c), group in __import__('itertools').groupby(text, key=lambda k: k[:2]):
    vs = list(group)
    raw = []
    for k in vs:
        t = text[k]
        d, l = len(DARK.findall(t)), len(BRIGHT.findall(t))
        size = max(8, len(t.split())) ** 0.5
        raw.append(((d + l + 1.2 * t.count('!') + 0.4 * t.count('?') + 0.25 * ('“' in t)) / size, (l > d) - (d > l)))
    smooth = [(raw[max(0, i - 1)][0] + 2 * raw[i][0] + raw[min(len(raw) - 1, i + 1)][0]) / 4 for i in range(len(raw))]
    top = max(max(smooth), 0.35)
    out[b, c]['h'] = [[k[2], round(9 * s / top), raw[i][1]] for i, (k, s) in enumerate(zip(vs, smooth))]

# ---- What a verse quotes: the translators' own footnotes ---------------------------------
FULL = {**NAMES, 'Psalm': NAMES['Psalms'], 'Song of Songs': NAMES['Song'], 'Song of Solomon': NAMES['Song']}
REF = re.compile(r'\b((?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)(?:[–-](\d+)(?!:))?')
n = 0
for b, c, o, note in layout.execute('SELECT book, chapter, ord, text FROM note WHERE book > 54 ORDER BY book, chapter, ord, n'):
    v = ORD.get((b, c, o))
    if v is None or re.match(r'^(?:See|Or|Cited|That is|Literally|NA|BYZ|TR|SBL|Most|Some|Greek|Aramaic|Other|Here)\b', note):
        continue
    for m in REF.finditer(note.split('(')[0]):
        tb = FULL.get(m[1])
        if tb and tb < 40 and (tb, int(m[2]), int(m[3])) in text:
            entry = [v, tb, int(m[2]), int(m[3]), int(m[4] or m[3])]
            if entry not in out[b, c]['e']:
                out[b, c]['e'].append(entry)
                n += 1
print('quotations of older books:', n)

path = os.path.join(tmp, 'page.db')
db = sqlite3.connect(path)
db.execute('CREATE TABLE page(book INTEGER, chapter INTEGER, data TEXT, PRIMARY KEY(book, chapter)) WITHOUT ROWID')
db.execute('CREATE TABLE voice(id INTEGER PRIMARY KEY, name TEXT, kind TEXT)')
for (b, c), d in sorted(out.items()):
    d['s'].sort()
    d['p'].sort(key=lambda p: p[:3])
    db.execute('INSERT INTO page VALUES (?, ?, ?)', (b, c, json.dumps({k: v for k, v in d.items() if v}, ensure_ascii=False, separators=(',', ':'))))
db.executemany('INSERT INTO voice VALUES (?, ?, ?)', voices.values())
db.commit()
db.execute('VACUUM')
db.close()
dest = os.path.join(ROOT, 'assets', 'page.db.gz')
with open(path, 'rb') as a, open(dest, 'wb') as b, gzip.GzipFile(fileobj=b, mode='wb', compresslevel=9, mtime=0, filename='') as z:
    shutil.copyfileobj(a, z)
print(f'{dest}: {os.path.getsize(dest) / 1048576:.1f} MiB')
shutil.rmtree(tmp)
