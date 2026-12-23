"""Ten psalms spoken over music, and when every word is heard.

    python psalms.py <folder of spoken lines> <folder for the sound> [psalm ...]

The music is played by this file, note by note, from the key, the speed and the
pattern in psalms.txt. Psalm 23 has the tune New Britain (1829) under it.
Writes psalm-<n>.mp3 and web/src/rooms/content/psalms.json.
"""

import re
import sys
import tempfile
from pathlib import Path

import numpy as np

import mix as m
from lines import book_text, groups, kjv
from mix import R, Mix, boom, choir, curve, noise, pluck, save, strings, sway
from words import times

OUT = Path(__file__).parents[2] / "web/src/rooms/content/psalms.json"
ROOT = {"C": 48, "D": 50, "E": 52, "F": 53, "G": 43, "A": 45}
MAJOR, MINOR = (0, 2, 4, 5, 7, 9, 11), (0, 2, 3, 5, 7, 8, 10)
# Chords as steps of the scale, one to a bar; which string of the chord is
# plucked on each half beat (- is a rest); how loud harp, strings and tune are.
PATTERN = {
    "tree": ([0, 4, 5, 3, 0, 3, 4, 0], "0-213121", 1.0, 1.0, 0.8),
    "stars": ([0, 5, 3, 0, 5, 1, 4, 0], "0-3--2-3", 0.9, 1.3, 1.0),
    "night": ([0, 0, 5, 5, 3, 3, 4, 0], "0---2---", 0.8, 1.5, 0.6),
    "river": ([0, 3, 0, 4, 5, 3, 4, 0], "01232123", 0.7, 1.1, 0.7),
    "shelter": ([0, 5, 2, 6, 0, 5, 3, 4], "0-2-3-2-", 0.9, 1.3, 0.7),
    "hills": ([0, 3, 5, 4, 3, 0, 4, 0], "0-2131-1", 1.0, 1.1, 0.9),
    "dance": ([0, 3, 0, 4, 0, 5, 4, 0], "02132313", 1.1, 0.7, 1.0),
}
REST = {"night": 2.4, "dance": 0.7, "stars": 1.9}
SLOWER = {"night": 0.8, "dance": 0.94}
NEW_BRITAIN = [(-5, 1), (0, 2), (4, .5), (0, .5), (4, 2), (2, 1), (0, 2), (-3, 1), (-5, 2), (-5, 1), (0, 2), (4, .5), (0, .5), (4, 2), (2, 1), (7, 5),
               (4, 1), (7, 2), (4, .5), (0, .5), (4, 2), (2, 1), (0, 2), (-3, 1), (-5, 2), (-5, 1), (0, 2), (4, .5), (0, .5), (4, 2), (2, 1), (0, 5)]


def chord(root, scale, step):
    """Bass, then three strings above it, all within reach of each other."""
    tones = [root + scale[(step + k) % 7] + 12 * ((step + k) // 7) for k in (0, 2, 4)]
    bass = tones[0] - 12 if tones[0] > 47 else tones[0]
    return [bass, *sorted(48 + (tone - 48) % 12 + (7 if (tone - 48) % 12 < 2 else 0) * 0 for tone in tones)]


def hymn(bed, beat, end):
    chords = [(43, 55, 59, 62), (43, 55, 59, 62), (48, 55, 60, 64), (43, 55, 59, 62), (43, 55, 59, 62), (43, 55, 59, 62), (50, 57, 62, 66), (50, 57, 62, 66),
              (43, 55, 59, 62), (43, 55, 59, 62), (48, 55, 60, 64), (43, 55, 59, 62), (40, 55, 59, 64), (43, 59, 62, 67), (43, 55, 59, 62), (43, 55, 59, 62)]
    start = 1.5
    while start + 12 * beat < end:
        for bar, c in enumerate(chords):
            at = start + (bar * 3 + 1) * beat
            if at + 3 * beat > end:
                break
            bed.put(strings([c[0] + 12, *c[1:]], 3 * beat + 0.7), at - 0.2, 0.0034, az=60 if bar % 2 else -60, room=0.3)
            bed.put(pluck(c[0], 3.2), at, 0.028, az=20, room=0.25)
            for k, n in enumerate((c[1], c[2], c[3], c[2], c[3])):
                bed.put(pluck(n), at + (k + 1) * beat / 2 + m.rng.uniform(-0.008, 0.008), 0.0136 * m.rng.uniform(0.8, 1.1), az=30 - 15 * k, room=0.3)
        at = start
        for step, beats in NEW_BRITAIN:
            if at + 2 < end:
                bed.put(pluck(67 + step, 2.8), at, 0.031, az=-15, room=0.35)
            at += beats * beat
        start = at


def band(bed, key, kind, beat, end, quiet):
    """Plays until [end]. [quiet] are the gaps nobody speaks in: the tune sings there."""
    progression, plucks, harp, pads, tune = PATTERN[kind]
    root = ROOT[key.rstrip("m")]
    scale = MINOR if key.endswith("m") else MAJOR
    bar, start = 0, 1.0
    length = 4 * beat
    line = 4
    while start + length < end - 1:
        c = chord(root, scale, progression[bar % len(progression)])
        bed.put(strings(c, length + 0.9, edge=0.9), start - 0.3, 0.0042 * pads, az=50 if bar % 2 else -50, room=0.35)
        for k, p in enumerate(plucks):
            if p != "-":
                n = int(p)
                bed.put(pluck(c[n], 3.2 if n == 0 else 2.4), start + k * beat / 2 + m.rng.uniform(-0.008, 0.008),
                        (0.026 if n == 0 else 0.0135) * harp * m.rng.uniform(0.8, 1.1), az=25 - 14 * n, room=0.3)
        for k in range(4):
            at = start + k * beat
            sings = any(a - 0.2 <= at < b - 0.3 for a, b in quiet)
            if sings and (k % 2 == 0 or m.rng.random() < 0.55):
                # The tune walks: mostly by a step, and lands on the chord on the first beat.
                line = int(np.clip(line + m.rng.choice([-2, -1, 1, 1, 2]), 0, 9))
                if k == 0:
                    line = min((progression[bar % len(progression)] % 7 + j + 7 * o for j in (0, 2, 4) for o in (0, 1)), key=lambda s: abs(s - line))
                note = root + 12 + scale[line % 7] + 12 * (line // 7)
                bed.put(pluck(note + (12 if note < 62 else 0), 2.8), at, 0.026 * tune, az=-18, room=0.4)
            if kind == "stars" and m.rng.random() < 0.5:
                bed.put(pluck(root + 36 + scale[int(m.rng.choice([0, 2, 4, 6]))], 2.2, 0.2), at + beat * m.rng.random(), 0.006, az=float(m.rng.uniform(-80, 80)), room=0.6)
            if kind == "dance":
                bed.put(boom(0.6, 70, 240, 0.11), at, 0.055 if k % 2 == 0 else 0.03, az=-10, room=0.2)
                for half in (0, 0.5):
                    bed.put(boom(0.2, 5000, 12000, 0.035), at + half * beat, 0.007 if half else 0.004, az=35, room=0.2)
        start += length
        bar += 1
    n = bed.n
    if kind == "river":
        for az in (-60, 60):
            bed.put(noise(n, 400, 3500) * sway(n, 0.7, 0.5, 1.1) * curve(n, [(0, 0), (3, 1), (end - 3, 1), (end, 0)]), 0, 0.006, az=az)
    if kind == "night":
        bed.put(noise(n, 80, 420) * sway(n, 3, 0.2, 1.1) * curve(n, [(0, 0), (3, 1), (end - 3, 1), (end, 0)]), 0, 0.008)


def main():
    lines, out = Path(sys.argv[1]), Path(sys.argv[2])
    chosen = sys.argv[3:]
    done = {}
    order = []
    with tempfile.TemporaryDirectory() as folder:
        text = kjv(folder, book_text.load())
        for (number, _, title, key, speed, kind), _ in groups("psalms.txt"):
            order.append(number)
            verses = [(n, words) for n, words in text("PSA", int(number)) if n]
            files = [lines / f"psalm-{number}-{n}.flac" for n, _ in verses]
            if (chosen and number not in chosen) or not all(f.exists() for f in files):
                continue
            m.seed(int(number))
            beat = 60 / int(speed)
            at = 1 + (6 if kind == "hymn" else 8) * beat
            made, quiet, before = [], [], 0.0
            for (n, words), file in zip(verses, files):
                sound = m.load(file, SLOWER.get(kind, 0.86))
                # On the beat, or close to it.
                at = 1 + np.ceil((at - 1) / beat) * beat
                quiet.append((before, at))
                shown = words.split()
                spoken = [w for w in shown if not re.fullmatch(r"Selah\W*", w)]
                found = iter(times(sound, spoken))
                starts, last = [], (0.0, 0.0)
                for w in shown:
                    if w in spoken or not re.fullmatch(r"Selah\W*", w):
                        last = next(found)
                        starts.append(round(float(at + last[0]), 2))
                    else:
                        starts.append(round(float(at + last[1]), 2))
                made.append((at, sound, {"v": n, "x": words, "at": round(float(at), 2), "w": starts}))
                before = at + len(sound) / R
                at = before + REST.get(kind, 1.5)
            end = before + 9
            quiet.append((before, end - 3))
            voice, bed = Mix(end, plain=True), Mix(end, plain=True)
            for start, sound, _ in made:
                voice.put(sound, start, 0.11, close=True, voice=True, room=0.1)
            if kind == "hymn":
                hymn(bed, beat, end - 3)
            else:
                band(bed, key, kind, beat, end - 1, quiet)
                if kind == "dance" and number == "150":
                    bed.put(choir((50, 57, 62, 66, 69, 74), 7), before - 0.6, 0.03, room=0.6)
            m.under(voice, bed, 0.35)
            save(voice.out(2.2, 5000)[0], out / f"psalm-{number}.mp3", 4, 1.1)
            done[number] = {"id": number, "ref": f"PSA {number}:1", "t": title, "end": round(float(end), 2), "lines": [line for *_, line in made]}
            print("psalm", number, round(float(end)), flush=True)
    m.add_json(OUT, done, order)


if __name__ == "__main__":
    main()
