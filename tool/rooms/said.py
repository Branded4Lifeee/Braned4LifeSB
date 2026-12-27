"""What the pages of "Live the story" and the pages round it say aloud, and who
says it: [voice, words] by the name of its recording (web/public/pictures).

    python3 tool/rooms/said.py          the lines with no recording yet, for the
                                        workflow Cast (rooms, release rooms-said)

Bible words are taken from the Bible the app carries.
"""
import json
import re
from pathlib import Path

import live
from bible import verse

ROOT = Path(__file__).parents[2]
MADE = ROOT / 'web/public/pictures'

LINES = {}


def say(name, voice, words):
    LINES[name] = [voice, re.sub(r'\s+', ' ', words.replace('“', '').replace('”', '')).strip()]


for i, line in enumerate(live.MIRROR.strip().split('\n'), 1):
    say(f'mirror-{i}', 'roots', line.split('|')[0])
for i, line in enumerate(live.LAPS.strip().split('\n'), 1):
    say(f'lap-{i}', 'gravel', line.split('|')[0])
say('lap-shout', 'gravel', 'Now. Shout!')

for i, words in enumerate(live.KICKSTANDS, 1):
    say(f'kick-{i}', 'gravel', words)
for i, (lie, _) in enumerate(live.LIES, 1):
    say(f'lie-{i}', 'm4', lie)
for i, r in enumerate(live.CALLS, 1):
    say(f'call-{i}', 'gravel', f'{verse(r)} … That is all. Go on with your day.')
for i, words in enumerate(live.SLOW, 1):
    say(f'slow-{i}', 'roots', verse(words))
for i, words in enumerate(live.ENGINE, 1):
    say(f'engine-{i}', 'gravel', verse(words))
for k, _, _, steps in live.HAND:
    for i, (words, _) in enumerate(steps, 1):
        say(f'hand-{k}-{i}', 'gravel', words)
for i, (_, voice, words, *_) in enumerate(live.BARTIMAEUS, 1):
    say(f'bar-{i}', voice, words)
for i, (_, voice, words) in enumerate(live.CAMPFIRE, 1):
    say(f'fire-{i}', voice, words)
for i, words in enumerate(live.SIT, 1):
    say(f'sit-{i}', 'gravel', words)
for k, voice, _, words, _ in live.CLIPS:
    for i, x in enumerate(words, 1):
        say(f'clip-{k}-{i}', voice, x)

if __name__ == '__main__':
    # Recorded, and not for the pages.
    have = set((Path(__file__).with_name('said-done.txt')).read_text().split())
    print(json.dumps({k: v for k, v in LINES.items() if not (MADE / f'{k}.mp3').exists() and k not in have}, ensure_ascii=False, indent=1))
