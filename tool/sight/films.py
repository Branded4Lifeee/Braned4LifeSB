"""The word films' sound, and when every word of them is heard.

    python films.py <folder of spoken lines> <folder for the sound> [film ...]

Reads films.txt; writes film-<id>.mp3 and web/src/rooms/content/films.json,
which web/src/rooms/films draws from.
"""

import re
import sys
from pathlib import Path

import numpy as np

import mix as m
from lines import groups
from mix import R, Mix, band, boom, choir, curve, horn, noise, save, strings, sway, unit
from words import times

HERE = Path(__file__).parent
OUT = HERE.parents[1] / "web/src/rooms/content/films.json"
SLOWER = 0.82
# Silence before a line, by what the line does.
WAIT = {"fade": 1.0, "hush": 3.2, "shatter": 1.3, "burn": 1.0, "gather": 1.2, "soar": 1.1, "tear": 1.8, "stand": 0.7}
WAIT_FOR = {("light", 5): 1.6, ("light", 6): 0.3, ("light", 7): 2.4, ("cross", 5): 3.4, ("wall", 7): 1.0, ("risen", 6): 1.8, ("risen", 7): 0.35, ("new", 7): 1.6, ("flood", 6): 2.6, ("sea", 7): 2.0, ("bones", 7): 1.8}


def marked(line):
    """[(word, size 0 to 2, row, is a moment)]"""
    out = []
    for row, words in enumerate(line.split("/")):
        for word in words.split():
            moment = "^" in word
            word = word.replace("^", "")
            size = 2 if word.startswith("**") else 1 if word.startswith("*") else 0
            out.append((word.replace("*", ""), size, row, moment))
    return out


def rain(bed, n, points, loud):
    for az in (-70, -20, 30, 80):
        bed.put(noise(n, 900, 9000) * sway(n, 1.2, 0.7, 1.1) * curve(n, points) * loud, 0, az=az, el=40)


def wind(bed, n, points, loud):
    for az in (-80, 0, 80):
        y = sum(noise(n, a, b) * g * sway(n, p, 0.2, 1.3) for a, b, g, p in ((70, 220, 0.9, 2.6), (220, 500, 0.7, 1.7), (500, 1100, 0.34, 1.1), (1100, 2800, 0.12, 0.8)))
        bed.put(unit(y) * curve(n, points) * loud, 0, az=az)


def waves(bed, n, points, loud):
    bed.put(noise(n, 40, 260) * sway(n, 2.4, 0.3, 1.2) * curve(n, points) * loud, 0)
    for az in (-60, 60):
        bed.put(noise(n, 260, 1800) * sway(n, 1.9, 0.0, 1.2) * curve(n, points) * loud * 0.45, 0, az=az)


def fire(bed, n, points, loud):
    crack = np.zeros(n)
    at = m.rng.integers(0, n, int(n / R * 26))
    crack[at] = m.rng.exponential(1, len(at))
    crack = band(np.convolve(crack, np.exp(-np.arange(240) / 40), "same"), 900, 7000)
    bed.put(unit(crack) * curve(n, points) * loud * 0.6, 0, az=30)
    bed.put(noise(n, 60, 700) * sway(n, 0.3, 0.6, 1.2) * curve(n, points) * loud, 0)


def drone(bed, n, points, loud, root=33):
    t = np.arange(n) / R
    y = sum(np.sin(2 * np.pi * m.note(root + d) * t + d) * g for d, g in ((0, 1), (0.08, 0.8), (7, 0.5), (12, 0.35), (-5, 0.4)))
    bed.put(unit(y) * curve(n, points) * loud, 0)


def hit(bed, at, loud=0.28):
    bed.put(boom(), at, loud)
    bed.put(boom(4, 400, 7000, 0.7), at, loud * 0.35, room=0.5)


def swell(bed, at, seconds=1.6, loud=0.11):
    """A breath drawn in before something happens."""
    n = int(seconds * R)
    bed.put(noise(n, 300, 7000) * (np.arange(n) / n) ** 4, at - seconds, loud, room=0.2)


def ring(bed, at, notes, seconds, loud=0.05):
    bed.put(choir(notes, seconds), at, loud, room=0.6)


def score(name, bed, n, end, on, c, off):
    """What is heard under the words. `on` and `off` are when each line starts
    and ends, `c` the moments marked in films.txt."""
    if name == "light":
        light, parted = c
        drone(bed, n, [(0, 0), (3, 0.5), (on[2], 0.8), (on[3], 0.35), (on[4], 0.7), (light - 0.6, 1.5), (light - 0.05, 0), (end, 0)], 0.035)
        waves(bed, n, [(0, 0), (on[1], 0), (on[1] + 3, 1), (on[2] + 4, 0.8), (on[3], 0.15), (light, 0), (end, 0)], 0.045)
        swell(bed, light, 1.6, 0.12)
        hit(bed, light, 0.3)
        ring(bed, light, (50, 57, 62, 66, 69, 74), 8.5, 0.075)
        ring(bed, parted, (43, 55, 59, 62, 67), 7.5, 0.03)
        ring(bed, on[7] + 1.8, (45, 57, 61, 64), 5.5, 0.028)
        ring(bed, on[8], (38, 50, 57, 62, 66), end - on[8], 0.034)
    elif name == "flood":
        drone(bed, n, [(0, 0), (2, 0.7), (off[4], 1), (on[5], 0.25), (end, 0.2)], 0.03, 31)
        hit(bed, c[0], 0.3)
        swell(bed, c[1])
        rain(bed, n, [(0, 0), (c[1] - 0.1, 0), (c[1] + 0.8, 1), (off[2], 1), (on[4], 0.7), (off[4], 0.5), (on[5] - 0.6, 0), (end, 0)], 0.022)
        waves(bed, n, [(0, 0), (c[1], 0), (on[3], 0.8), (off[4], 1.3), (on[5] - 0.4, 0.25), (end, 0.2)], 0.05)
        for k in (c[1] + 0.3, on[4] - 1.2):
            bed.put(boom(6, 25, 200, 1.7) * sway(6 * R, 0.2, 0.2, 1.5), k, 0.16, az=(60, -60), room=0.2)
        ring(bed, c[3], (50, 57, 62, 66), 7, 0.045)
        wind(bed, n, [(0, 0), (on[6], 0), (on[6] + 1.5, 0.5), (end - 1, 0.3), (end, 0)], 0.022)
        ring(bed, on[6] + 0.6, (43, 55, 59, 62, 67), end - on[6] - 0.6, 0.045)
    elif name == "sea":
        waves(bed, n, [(0, 0.3), (on[1], 0.8), (c[0], 1.2), (c[0] + 1.5, 0.3), (c[1] - 0.5, 0.3), (c[1] + 1, 1.5), (off[5], 1.3), (on[6], 0.25), (end, 0.2)], 0.05)
        wind(bed, n, [(0, 0), (on[1], 0.4), (on[1] + 2, 1.1), (c[0], 1.2), (c[0] + 2, 0.2), (end, 0)], 0.034)
        drone(bed, n, [(0, 0), (3, 0.8), (off[5], 1), (on[6], 0), (end, 0)], 0.028, 33)
        swell(bed, c[0], 2)
        hit(bed, c[0], 0.3)
        ring(bed, c[0] + 0.1, (45, 57, 61, 64, 69), off[4] - c[0], 0.036)
        hit(bed, c[1], 0.26)
        ring(bed, on[6], (50, 57, 62, 66, 69), end - on[6], 0.06)
    elif name == "wall":
        for k in np.arange(0.4, off[1] + 0.4, 0.62):  # an army walking
            bed.put(boom(0.7, 45, 260, 0.09), k, 0.10 * min(1, 0.4 + k / 8), room=0.2)
            bed.put(boom(0.5, 500, 3000, 0.05), k + 0.02, 0.03, az=float(m.rng.uniform(-70, 70)))
        drone(bed, n, [(0, 0), (3, 0.6), (c[2] - 0.05, 1.2), (c[2] + 0.1, 0), (end, 0)], 0.026, 31)
        for k, (p, az) in enumerate(((50, -60), (50, 60), (57, 0))):
            bed.put(horn(p, 3.4), c[0] - 0.1 + k * 0.12, 0.035, az=az, room=0.5)
            bed.put(horn(p, 4.2), c[1] - 0.1 + k * 0.1, 0.045, az=az, room=0.5)
        crowd = noise(int(5 * R), 250, 2600) * sway(int(5 * R), 0.13, 0.5, 1.4)
        bed.put(crowd * curve(int(5 * R), [(0, 0), (0.8, 1), (3, 0.8), (5, 0)]), c[1] - 0.2, 0.05, room=0.5)
        hit(bed, c[2], 0.4)
        for _ in range(60):  # stones
            k = c[2] + 0.1 + m.rng.exponential(1.1)
            bed.put(boom(0.6, 60, float(m.rng.uniform(300, 1800)), 0.08), k, float(m.rng.uniform(0.02, 0.10)), az=float(m.rng.uniform(-90, 90)), room=0.3)
        bed.put(boom(5, 30, 220, 1.5), c[2] + 0.6, 0.2)
        ring(bed, c[2] + 2.4, (43, 55, 59, 62), max(3, end - c[2] - 2.4), 0.03)
    elif name == "whisper":
        wind(bed, n, [(0, 0), (on[1], 0.5), (c[0], 1.3), (off[1], 1.2), (on[2] + 0.2, 0.05), (on[2] + 1, 0), (end, 0)], 0.05)
        swell(bed, c[0], 1.4, 0.09)
        quake = noise(n, 22, 130) * sway(n, 0.16, 0.2, 1.5)
        bed.put(quake * curve(n, [(0, 0), (c[1] - 0.6, 0), (c[1], 1.2), (off[3] + 0.8, 0.9), (on[4] + 0.6, 0), (end, 0)]), 0, 0.12)
        hit(bed, c[1], 0.3)
        fire(bed, n, [(0, 0), (c[2] - 0.5, 0), (c[2] + 0.3, 1.2), (off[5] + 0.6, 1), (on[6] + 0.8, 0), (end, 0)], 0.045)
        hit(bed, c[2], 0.2)
        # Then nothing at all, until after the last word.
        ring(bed, off[7] + 0.4, (62, 69, 74), end - off[7] - 0.4, 0.012)
    elif name == "bones":
        wind(bed, n, [(0, 0.2), (off[3], 0.35), (on[5], 0.4), (c[1], 1.4), (off[5] + 1, 0.9), (on[6] + 1, 0.2), (end, 0.1)], 0.036)
        drone(bed, n, [(0, 0), (3, 0.6), (c[2] - 0.1, 1), (c[2], 0), (end, 0)], 0.024, 28)
        k = c[0] - 0.4
        while k < off[4] + 0.6:  # rattling
            bed.put(boom(0.25, 700, 3800, 0.018), k, float(m.rng.uniform(0.03, 0.09)), az=float(m.rng.uniform(-90, 90)), room=0.25)
            k += float(m.rng.uniform(0.03, 0.14))
        hit(bed, c[0], 0.2)
        swell(bed, c[1], 1.4)
        ring(bed, c[2], (45, 52, 57, 60, 64), 6, 0.05)
        ring(bed, on[7], (48, 55, 60, 64, 67, 72), end - on[7], 0.06)
        for k in np.arange(on[7], end - 1.2, 0.9):
            bed.put(boom(1.2, 40, 220, 0.16), k, 0.12, room=0.3)
    elif name == "eagles":
        wind(bed, n, [(0, 0.2), (on[3], 0.25), (c[0] - 1, 0.3), (c[0] + 1, 1), (off[6], 0.8), (end, 0.2)], 0.028)
        bed.put(strings((45, 52, 57), on[3] - 0.5, edge=2), 0.5, 0.010, room=0.3)
        bed.put(strings((41, 48, 53, 56), off[3] - on[3] + 1.5, edge=1), on[3] - 0.4, 0.010, room=0.3)
        bed.put(strings((45, 52, 57, 61), off[4] - on[4] + 1.8, edge=1), on[4] - 0.4, 0.012, room=0.3)
        swell(bed, c[0], 1.8)
        ring(bed, c[0], (50, 57, 62, 66, 69, 74), off[5] - c[0] + 1.2, 0.065)
        ring(bed, on[6], (43, 55, 59, 62, 67), off[6] - on[6] + 1, 0.05)
        ring(bed, on[7], (50, 57, 62, 66), end - on[7], 0.045)
    elif name == "cross":
        drone(bed, n, [(0, 0), (3, 0.8), (c[1] - 0.3, 1.1), (c[1] + 0.5, 0), (c[2] - 2, 0), (c[2], 0.9), (on[5], 0.2), (end, 0)], 0.032, 28)
        bed.put(boom(7, 25, 170, 1.9) * sway(7 * R, 0.24, 0.2, 1.5), c[0], 0.17, az=(-70, 70), room=0.2)
        bed.put(strings((40, 47, 52, 55), off[2] - on[1] + 1.5, edge=1.5), on[1] - 0.5, 0.010, room=0.4)
        rip = int(1.8 * R)
        bed.put(noise(rip, 500, 7000) * sway(rip, 0.03, 0.1, 1.6) * curve(rip, [(0, 0.3), (0.5, 1), (1.5, 0.9), (1.8, 0)]), c[2] - 0.1, 0.09, room=0.4)
        hit(bed, c[2], 0.34)
        ring(bed, c[3] - 0.2, (43, 50, 55, 59, 62), end - c[3] + 0.2, 0.05)
    elif name == "risen":
        bed.put(strings((45, 52, 57), on[2], edge=2.5), 0.3, 0.009, room=0.4)
        hit(bed, c[0], 0.34)
        quake = noise(n, 24, 140) * sway(n, 0.15, 0.2, 1.5)
        bed.put(quake * curve(n, [(0, 0), (c[0] - 0.4, 0), (c[0], 1), (off[2] + 1, 0.5), (off[2] + 2.5, 0), (end, 0)]), 0, 0.10)
        roll = int(3.4 * R)
        bed.put(noise(roll, 50, 420) * sway(roll, 0.12, 0.3, 1.4) * curve(roll, [(0, 0), (0.5, 1), (2.8, 0.8), (3.4, 0)]), c[1] - 1.2, 0.12, az=(-50, 70), room=0.4)
        swell(bed, c[2], 2.2, 0.12)
        hit(bed, c[2], 0.2)
        ring(bed, c[2], (50, 57, 62, 66, 69, 74), 8.5, 0.08)
        ring(bed, on[7], (43, 55, 59, 62, 67), end - on[7], 0.045)
    elif name == "new":
        bed.put(strings((48, 55, 60, 64), off[0], edge=2), 0.4, 0.010, room=0.4)
        waves(bed, n, [(0, 0), (on[1], 0.7), (off[1], 0), (end, 0)], 0.03)
        bed.put(strings((45, 52, 57, 60), off[2] - on[2] + 2, edge=1.2), on[2] - 0.4, 0.010, room=0.4)
        bed.put(strings((41, 48, 53, 57), off[4] - on[3] + 1, edge=1.2), on[3], 0.010, room=0.4)
        swell(bed, c[0], 2.2, 0.12)
        hit(bed, c[0], 0.2)
        ring(bed, c[0], (48, 55, 60, 64, 67, 72), end - c[0], 0.08)


def film(name, rows, lines):
    """(seconds, [(line, start, [(word start)])], cues, sound of each line)"""
    at, made, cues = 1.6, [], []
    for i, (kind, text) in enumerate(rows, 1):
        words = marked(text)
        sound = m.load(lines / f"film-{name}-{i}.flac", SLOWER)
        found = times(sound, [w[0] for w in words])
        at += WAIT_FOR.get((name, i), WAIT.get(kind, 0.8)) if i > 1 else 0
        made.append({"fx": kind, "at": at, "to": at + len(sound) / R, "sound": sound,
                     "w": [[w[0], w[1], w[2], round(at + s, 2)] for w, (s, _) in zip(words, found)]})
        cues += [round(at + s, 2) for w, (s, _) in zip(words, found) if w[3]]
        at += len(sound) / R
    return at + 5.5, made, cues


def main():
    lines, out = Path(sys.argv[1]), Path(sys.argv[2])
    chosen = sys.argv[3:]
    done = {}
    order = []
    for (name, ref, title), rows in groups("films.txt"):
        order.append(name)
        if (chosen and name not in chosen) or not all((lines / f"film-{name}-{i}.flac").exists() for i in range(1, len(rows) + 1)):
            continue
        m.seed(sum(map(ord, name)))
        end, made, cues = film(name, rows, lines)
        sound = Mix(end, plain=True)
        for i, line in enumerate(made):
            hush = line["fx"] == "hush"
            sound.put(line["sound"], line["at"], 0.055 if hush else 0.11, close=True, voice=True, room=0.3 if line["fx"] in ("burn", "hush") else 0.14)
        bed = Mix(end, plain=True)
        score(name, bed, bed.n, end, [x["at"] for x in made], cues, [x["to"] for x in made])
        m.under(sound, bed)
        save(sound.out(2.4, 6000)[0], out / f"film-{name}.mp3")
        done[name] = {"id": name, "ref": ref, "t": title, "end": round(end, 2), "cues": cues,
                      "lines": [{"fx": x["fx"], "at": round(x["at"], 2), "to": round(x["to"], 2), "w": x["w"]} for x in made]}
        print(name, round(end, 1), cues, flush=True)
    m.add_json(OUT, done, order)


if __name__ == "__main__":
    main()
