"""The voice that walks through the paintings.

    python walks.py <folder of spoken lines> <folder for the sound> [painting ...]

Joins each painting's stops into painting-<id>.mp3 and writes into
web/src/rooms/content/paintings.json when each stop starts (`s`) and how long
it all is (`long`). paintings.py leaves these out, so run this after it.
"""

import json
import sys
from pathlib import Path

import mix as m
from mix import R, Mix, save, strings

FILE = Path(__file__).parents[2] / "web/src/rooms/content/paintings.json"
CHORDS = [(45, 52, 57, 60), (41, 48, 53, 57), (43, 50, 55, 59), (40, 47, 52, 55), (38, 45, 50, 53), (48, 55, 60, 64)]


def main():
    lines, out = Path(sys.argv[1]), Path(sys.argv[2])
    chosen = sys.argv[3:]
    paintings, made_now = json.loads(FILE.read_text()), {}
    for number, painting in enumerate(paintings):
        files = [lines / f"painting-{painting['id']}-{n}.flac" for n in range(1, len(painting["stops"]) + 1)]
        if (chosen and painting["id"] not in chosen) or not all(f.exists() for f in files):
            continue
        m.seed(number)
        at, made = 1.6, []
        for stop, file in zip(painting["stops"], files):
            sound = m.load(file, 0.93)
            stop["s"] = round(at, 2)
            made.append((at, sound))
            at += len(sound) / R + 1.5
        end = at + 1.6
        voice, bed = Mix(end, plain=True), Mix(end, plain=True)
        for start, sound in made:
            voice.put(sound, start, 0.11, close=True, voice=True, room=0.07)
        # Barely there: an empty room, and long low strings.
        step, k = 7.0, 0
        while k * step < end - 3:
            bed.put(strings(CHORDS[(number + k * (1 + number % 3)) % 6], min(step + 2.5, end - k * step), soft=2.2, edge=2.2), k * step, 0.0030, az=40 if k % 2 else -40, room=0.4)
            k += 1
        m.under(voice, bed, 0.3)
        painting["long"] = round(end, 2)
        made_now[painting["id"]] = painting
        save(voice.out(1.2, 4000)[0].mean(1, keepdims=True), out / f"painting-{painting['id']}.mp3", 2, rate="56k")
        print(painting["id"], round(end), flush=True)
    m.add_json(FILE, made_now, [p["id"] for p in paintings])


if __name__ == "__main__":
    main()
