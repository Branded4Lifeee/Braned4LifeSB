#!/usr/bin/env python3
"""Writes assets/listen.json (and the website's copy): what the pages in the
Listen room play. See notes/SOUND.md. Every verse named is looked up in the
app's Bible, and each chapter's length in letters is counted from it, so that a
drive can be filled with chapters that end on time.

    python3 tool/sounds/build_listen.py
"""
import json
import os
import re

import hymns
from build_scenes import ROOT, bible, database

OUT = [os.path.join(ROOT, 'assets', 'listen.json'),
       os.path.join(ROOT, 'web', 'src', 'lib', 'sound', 'listen.json')]

# Read slowly over rain or water, round and round until the timer ends.
SLEEP = ['PSA 23', 'PSA 4', 'PSA 121', 'PSA 131', 'PSA 91', 'PSA 16', 'PSA 62', 'PSA 63', 'PSA 103', 'PSA 139:1-18',
         'PSA 145', 'PSA 34', 'PSA 27', 'PSA 84', 'PSA 116', 'PSA 46', 'PSA 130', 'PSA 3']

# The pace, the beats a minute, and what is read over them.
WORKOUT = [
    ('walk', 110, ['JOS 1:1-9', 'PSA 121', 'ISA 40:21-31', 'PSA 84', 'HEB 12:1-13', 'PSA 27', 'PHP 4:4-13', 'PSA 145']),
    ('jog', 140, ['1SA 17:32-51', 'PSA 18:28-50', 'JOS 6:1-20', 'HEB 11:23-40', 'JDG 7:9-22', 'EPH 6:10-18', 'PSA 144']),
    ('run', 165, ['EXO 14:10-31', 'EXO 15:1-18', 'PSA 68:1-10', 'ROM 8:28-39', '2KI 6:8-23', 'REV 19:11-21', 'PSA 18:1-19', '1CO 9:24-27']),
]

# About a minute each, said over drums.
BATTLE = [
    ('Be strong and courageous', 'Before something hard.', 'JOS 1:6-9'),
    ('The battle is the LORD’s', 'When it is bigger than you.', '1SA 17:45-47'),
    ('More than conquerors', 'When you feel cut off.', 'ROM 8:35-39'),
    ('Whom shall I fear?', 'When you are afraid.', 'PSA 27:1-6'),
    ('The full armor of God', 'When you are under attack.', 'EPH 6:10-17'),
    ('He arms me with strength', 'When you are worn out.', 'PSA 18:31-39'),
    ('Stand firm and see', 'When there is nothing left to do.', '2CH 20:15-17'),
    ('Through the waters', 'When it all comes at once.', 'ISA 43:1-3'),
    ('Faithful and True', 'When evil seems to win.', 'REV 19:11-16'),
]

# The sound, its name, its Hebrew name, what it was, where to read of it, and
# the words in the text that open it.
INSTRUMENTS = [
    ('shofar', 'Ram’s horn', 'shofar', 'The horn of a ram, softened with heat and bent. It has no finger holes, only the two or three notes the lips can find. It called people to war, to worship and to the Jubilee, and it is still blown in synagogues at the New Year.',
     ['JOS 6:5', 'EXO 19:16', 'LEV 25:9', 'PSA 150:3'], r'ram’s horns?|rams’ horns?'),
    ('trumpet', 'Silver trumpet', 'chatzotzrah', 'Two long straight trumpets of hammered silver, made for Moses. The priests blew them to gather the people, to break camp and over the offerings. The Arch of Titus in Rome shows a pair carried off from the temple.',
     ['NUM 10:2', '2CH 5:13', 'EZR 3:10', 'PSA 98:6'], r'trumpets?'),
    ('lyre', 'Lyre', 'kinnor', 'A small wooden frame with about ten strings, held against the body and plucked. This is what David played for Saul, though many verses here call it a harp.',
     ['1SA 16:23', 'GEN 4:21', 'PSA 33:2', 'PSA 98:5'], r'lyres?'),
    ('harp', 'Harp', 'nevel', 'A larger, deeper relative of the lyre, perhaps with a skin over its round belly; its name also means a wineskin. The Levites played it in the temple.',
     ['PSA 150:3', '1CH 15:16', '2SA 6:5', 'PSA 92:3'], r'harps?'),
    ('flute', 'Flute', 'chalil', 'A pipe of reed, bone or wood, often two played together, and probably with a reed like an oboe. It was heard at weddings, on the road up to a feast, and at funerals.',
     ['ISA 30:29', '1KI 1:40', 'JER 48:36', 'MAT 9:23'], r'flutes?|flutists'),
    ('tambourine', 'Hand drum', 'tof', 'A skin stretched on a small hoop and struck with the hand, almost always by women, in dances after a victory. The little metal discs we think of were probably added much later.',
     ['EXO 15:20', '1SA 18:6', 'PSA 68:25', 'PSA 150:4'], r'tambourines?'),
    ('cymbals', 'Cymbals', 'metziltayim', 'Pairs of bronze plates. Many have been dug up in Israel, some only a few inches across. Asaph, whose name is on twelve psalms, was a cymbal player.',
     ['1CH 16:5', 'EZR 3:10', 'PSA 150:5', '1CO 13:1'], r'cymbals?'),
    ('bells', 'Golden bells', 'pa’amon', 'Small bells of gold sewn between pomegranates on the hem of the high priest’s robe, so that he could be heard as he went in to the Holy Place and came out.',
     ['EXO 28:33', 'EXO 28:35', 'EXO 39:25'], r'gold bells?|bells of pure gold'),
]

# Music for studying, each named after a place, with where to read of it.
BEATS = [
    ('galilee', 'Galilee', 'Easy, by the water', 'MAT 4:18'),
    ('bethany', 'Bethany', 'Evening strings and crickets', 'LUK 10:39'),
    ('jordan', 'Jordan', 'Steady, with the river under it', 'MRK 1:9'),
    ('jerusalem', 'Jerusalem', 'Old scales and a hand drum', 'PSA 122:6'),
    ('patmos', 'Patmos', 'Slow, with no drums', 'REV 1:9'),
    ('carmel', 'Carmel', 'Brighter and quicker', '1KI 18:42'),
]


# Prayers said together: a verse is read a phrase at a time with room to say it
# back; other lines are asked of the person praying, with that many seconds of
# quiet after them.
PRAYERS = [
    ('lords-prayer', 'The prayer Jesus taught', 'MAT 6:9', ['MAT 6:9-13', ('Stay a moment. Tell Him what you need today.', 25)]),
    ('mercy', 'When you have done wrong', 'PSA 51:1', [('Be still. He already knows, and He is glad you came.', 6), 'PSA 51:1-2', ('Name it to Him, quietly.', 30), 'PSA 51:10-12', '1JN 1:9', ('Thank Him that it is done.', 12)]),
    ('worry', 'When you are anxious', 'PSA 94:19', [('Breathe in slowly, and out.', 8), 'PSA 94:18-19', ('Tell Him each thing you are carrying, one at a time.', 35), '1PE 5:7', 'PSA 62:5-8', ('Leave them there.', 12)]),
    ('morning', 'To begin the day', 'PSA 143:8', ['PSA 143:8', 'PSA 90:14', ('Walk through your day with Him, hour by hour.', 30), 'PSA 19:14']),
    ('evening', 'To end the day', 'PSA 4:8', [('Think back over today.', 12), 'PSA 139:23-24', ('Thank Him for one good thing in it.', 20), 'PSA 4:8']),
    ('others', 'For someone you love', 'EPH 3:16', [('Say their name to Him.', 10), 'EPH 3:16-19', ('Ask for what they need most.', 25), 'NUM 6:24-26']),
    ('thanks', 'To give thanks', 'PSA 103:1', ['PSA 103:1-5', ('Name three things you are thankful for.', 30), 'PSA 100:4-5']),
    ('guidance', 'When you must choose', 'PSA 25:4', ['PSA 25:4-5', ('Lay the choice in front of Him.', 25), 'PRO 3:5-6', ('Listen a while.', 25)]),
]

# What the verse alarm wakes to, one a day.
MORNING = ['PSA 118:24', 'LAM 3:22-23', 'PSA 143:8', 'PSA 5:3', 'ISA 60:1', 'PSA 90:14', 'PSA 59:16', 'MRK 1:35', 'PSA 57:8',
           'ISA 40:31', 'PSA 3:5', 'EPH 5:14', 'PSA 30:5', 'JOS 1:9', 'ISA 50:4', 'PSA 63:1', 'ZEP 3:17', 'PSA 46:10',
           'ROM 13:12', 'PSA 100:1-2', 'PSA 19:1', 'MAT 6:34', 'PHP 4:13', 'PSA 84:11', 'ISA 41:10', 'PSA 121:1-2', '2CO 4:16', 'COL 3:23']

# What is heard behind each of the fifty stories (Open Bible Stories).
THEATER = {
    'wind': '02 04 05 07 14 21 33 36 38 40', 'river': '15 24 45', 'waves': '03 12 31', 'fire': '06 13 19 39', 'night': '08 11 22 23 26 28 34 41',
    'birds': '01 27 35 42', 'lapping': '09 30 47', 'march': '16', 'harp': '', 'murmur': '18 20 29 32 37 43 44 46', 'heaven': '10 17 25 48 49 50',
}


def main():
    db = database()
    chapter = bible(db)
    letters = {}
    for code, n, total in db.execute('SELECT b.code, v.chapter, SUM(LENGTH(v.english)) FROM verse v JOIN book b ON b.id = v.book '
                                     'WHERE b.id <= 83 GROUP BY b.id, v.chapter ORDER BY b.id, v.chapter'):
        letters.setdefault(code, {})[n] = total

    def part(ref):
        """[code, chapter, first, last], counted from zero in the chapter."""
        code, number, a, b = re.fullmatch(r'(\w+) (\d+)(?::(\d+)(?:-(\d+))?)?', ref).groups()
        verses = chapter(code, int(number))
        if not a:
            return [code, int(number)]
        return [code, int(number), verses[int(a)][0], verses[int(b or a)][0]]

    data = {
        'sleep': [part(r) for r in SLEEP],
        'workout': [{'id': i, 'bpm': bpm, 'parts': [part(r) for r in refs]} for i, bpm, refs in WORKOUT],
        'battle': [{'title': t, 'when': w, 'ref': r, 'part': part(r)} for t, w, r in BATTLE],
        'instruments': [{'id': i, 'name': n, 'hebrew': h, 'about': a, 'refs': r, 'words': w} for i, n, h, a, r, w in INSTRUMENTS],
        'beats': [{'id': i, 'name': n, 'about': a, 'ref': r} for i, n, a, r in BEATS],
        'prayers': [{'id': i, 'title': t, 'ref': r, 'steps': [{'part': part(x)} if isinstance(x, str) else {'say': x[0], 'wait': x[1]} for x in steps]}
                    for i, t, r, steps in PRAYERS],
        'morning': [part(r) for r in MORNING],
        'theater': {story: bed for bed, stories in THEATER.items() for story in stories.split()},
        'hymns': [{'id': hymns.slug(t), 'title': t, 'by': by, 'tune': tune, 'tuneName': hymns.NAMES[tune],
                   'on': hymns.chapters(on), 'words': [v.split('\n') for v in words.strip().split('\n\n')]}
                  for t, by, tune, on, words in hymns.HYMNS],
        # The hymns for a chapter that none names, by its book.
        'hymnsFor': {code: [hymns.slug(t) for t in titles] for codes, titles in hymns.OTHERWISE for code in codes.split()},
        # Letters in each chapter from the first, 0 for one that is missing.
        'letters': {code: [n.get(c, 0) for c in range(1, max(n) + 1)] for code, n in letters.items()},
    }
    for i in data['instruments']:
        for ref in i['refs']:
            part(ref)
    assert len(data['theater']) == 50
    for h in data['hymns']:
        for code, on in h['on'].items():
            for n in on:
                assert letters[code].get(n), (h['id'], code, n)
    ids = {h['id'] for h in data['hymns']}
    assert all(i in ids for list_ in data['hymnsFor'].values() for i in list_)
    for p in PRAYERS:
        part(p[2])
    for b in data['beats']:
        part(b['ref'])
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n'
    for path in OUT:
        with open(path, 'w') as f:
            f.write(text)
    print(len(text) // 1024, 'KB')


if __name__ == '__main__':
    main()
