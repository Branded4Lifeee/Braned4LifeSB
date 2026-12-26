"""Verse tracks: verses spoken in time over a beat, made to loop, with a space
left for the listener to say the second half (notes/HEART.md).

    python tracks.py --lines > lines.json      what the voice has to say; then
    python ../voices/cast.py lines --file lines.json --out <folder>
    python tracks.py <folder> <folder for the sound> [track ...]

The voice is a computer voice. Drums, bass and guitar are played by this file,
from waves and noise. Writes track-<id>.mp3, say-<id>.mp3 (the voice alone, for
Road drills) and web/src/rooms/content/tracks.json. Needs ASR_MODEL, as
tool/sight does.
"""

import json
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE.parent / "sight"), str(HERE.parent / "voices")]
OUT = ROOT / "web/src/rooms/content/tracks.json"
VOICE = "deep"
KEYS = {"C": 36, "D": 38, "E": 40, "F": 41, "G": 43, "A": 45}
# Chords by half steps from the key, one to a bar.
MINOR = [(0, "m"), (0, "m"), (8, "M"), (10, "M")]
MAJOR = [(0, "M"), (5, "M"), (0, "M"), (7, "M")]
# Sixteenths of a bar: kick, snare, hat.
DRUMS = {
    "road": ("x.....x...x.....", "....x.......x..o", "x.x.x.x.x.x.x.x."),
    "march": ("x...x...x...x...", "....x.oo....x.o.", "..x...x...x...x."),
    "clap": ("x.....x.x.......", "....x.......x...", "x..xx..xx..xx.x."),
    "slow": ("x.........x.....", "........x.......", "x...x...x...x.x."),
}
SMALL = set("a an and as at be but by for from has he her him his i if in is it me my no nor not of on or our so than that the them then this to under up us we who will with you your".split())


ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()


def spelled(n):
    if n >= 100:
        return f"{ONES[n // 100]} {spelled(n % 100) if n % 100 else 'hundred'}"
    return ONES[n] if n < 20 else TENS[n // 10] + (f" {ONES[n % 10]}" if n % 10 else "")


def rows():
    """[{id, ref, bpm, key, drums, phrases, half}]"""
    out = []
    for line in (HERE / "tracks.txt").read_text().splitlines():
        if not line.strip() or line[0] == "#":
            continue
        name, ref, bpm, key, drums, text = [bit.strip() for bit in line.split("|")]
        first, _, second = text.partition("//")
        cut = lambda part: [bit.strip() for bit in part.split("/") if bit.strip()]
        out.append(dict(id=name, ref=ref, bpm=int(bpm), key=key, drums=drums, phrases=cut(first) + cut(second), half=len(cut(first))))
    return out


def check(all_rows):
    """Stops when a track says anything the Bible in the app does not."""
    import tempfile

    import book_text

    with tempfile.TemporaryDirectory() as folder:
        db = book_text._open("bible.db", folder)
        for row in all_rows:
            code, chapter, verse = re.fullmatch(r"(\w+) (\d+):(\d+)", row["ref"]).groups()
            book, row["book"] = db.execute("SELECT id, name FROM book WHERE code=?", (code,)).fetchone()
            text = db.execute("SELECT english FROM verse WHERE book=? AND chapter=? AND CAST(label AS INTEGER)=?", (book, int(chapter), int(verse))).fetchone()[0]
            if " ".join(text.split()) != " ".join(row["phrases"]):
                raise SystemExit(f"{row['id']}: not the words of {row['ref']}:\n{' '.join(text.split())}")
            row["said"] = f"{row['book'].replace('1 ', 'First ').replace('2 ', 'Second ').replace('Psalms', 'Psalm')}, {spelled(int(chapter))}, {spelled(int(verse))}."


def lines(all_rows):
    def said(words):
        bare = re.sub(r"[“”‘]", "", words).replace("LORD", "Lord").rstrip(",;: ")
        return bare[0].upper() + bare[1:] + ("" if bare[-1] in ".!?" else ".")

    return {f"track-{row['id']}-{n}": [VOICE, said(words)] for row in all_rows for n, words in enumerate([row["said"], *row["phrases"]])}


def in_time(sound, words, found, beat, bars, rate):
    """The phrase, bent so that its weighty words fall on half beats. Returns
    (sound, [when each word starts]); the first beat of the bar is `lead`
    seconds in, where the first weighty word falls."""
    weighty = [i for i, w in enumerate(words) if re.sub(r"\W", "", w).lower() not in SMALL] or [0]
    first = weighty[0]
    step = beat / 2
    begin, end = found[0][0], found[-1][1]
    room = bars * 4 * beat - 0.35 * beat
    pace = min(1.1, max(0.86, room / (end - found[first][0])))
    points = [(begin, 0.0)]
    lead = (found[first][0] - begin) * pace
    if first:
        points.append((found[first][0], lead))
    last = 0.0
    for i in weighty[1:]:
        natural = points[-1][1] + (found[i][0] - points[-1][0]) * pace
        target = lead + round((natural - lead) / step) * step
        if target < last + step * 0.9:
            target = lead + last + step
        # A word is never hurried or dragged more than this.
        span = found[i][0] - points[-1][0]
        if span < 0.12 or not 0.72 < (target - points[-1][1]) / span < 1.5:
            continue
        points.append((found[i][0], target))
        last = target - lead
    points.append((end, points[-1][1] + (end - points[-1][0]) * min(1.12, pace * 1.05)))
    points.append((end + 0.12, points[-1][1] + 0.12))
    from_, to = np.array(points).T
    bent = stretch(sound, from_, to, rate)
    return bent, [float(np.interp(a, from_, to)) for a, _ in found], lead


def stretch(x, from_, to, rate, size=0.03):
    """Moves the moments [from_] of a voice to [to] without changing its pitch (WSOLA)."""
    n = int(size * rate) // 2 * 2
    hop, reach = n // 2, int(0.009 * rate)
    window = np.hanning(n + 1)[:n]
    length = int(to[-1] * rate)
    x = np.concatenate([np.zeros(n), x, np.zeros(2 * n)])
    out, weight = np.zeros(length + 2 * n), np.zeros(length + 2 * n)
    before = None
    for at in range(0, length, hop):
        want = int(np.interp(at / rate, to, from_) * rate) + n
        want = min(want, len(x) - 2 * n - reach)
        if before is not None:
            # The place near by that goes on best from the last piece.
            goal = x[before + hop:before + hop + n]
            low = max(0, want - reach)
            near = x[low:want + reach + n]
            if len(goal) == n and len(near) > n:
                want = low + int(np.argmax(np.correlate(near, goal, "valid")))
        out[at:at + n] += x[want:want + n] * window
        weight[at:at + n] += window
        before = want
    return out[:length] / np.maximum(weight[:length], 0.2)


def kick(m):
    t = np.arange(int(0.4 * m.R)) / m.R
    return np.tanh(2.2 * np.sin(2 * np.pi * (46 * t + 5.5 * (1 - np.exp(-t * 32)))) * np.exp(-t * 9)) + 0.25 * m.noise(len(t), 1500, 5000) * np.exp(-t * 260)


def snare(m, soft=False):
    t = np.arange(int(0.32 * m.R)) / m.R
    body = np.sin(2 * np.pi * 182 * t) * np.exp(-t * 24) + 0.5 * np.sin(2 * np.pi * 331 * t) * np.exp(-t * 30)
    return (0.45 if soft else 1) * (0.9 * body + 0.6 * m.noise(len(t), 900, 8000) * np.exp(-t * (30 if soft else 15))) * np.minimum(1, t / 0.001)


def clap(m):
    t = np.arange(int(0.3 * m.R)) / m.R
    hands = sum(np.where(t >= late, np.exp(-np.maximum(0, t - late) * fall), 0) for late, fall in ((0, 190), (0.011, 190), (0.023, 170), (0.034, 22)))
    return 0.75 * m.noise(len(t), 700, 5200) * hands


def shaker(m):
    t = np.arange(int(0.09 * m.R)) / m.R
    return m.noise(len(t), 5000, 14000) * np.minimum(1, t / 0.012) * np.exp(-t * 45)


def bass(m, tone, seconds):
    t = np.arange(int(seconds * m.R)) / m.R
    f = m.note(tone)
    y = sum(np.sin(2 * np.pi * f * h * t) / h ** 1.25 * np.exp(-t * (0.7 + 0.9 * h)) for h in range(1, 9))
    return np.tanh(1.5 * y) * np.minimum(1, t / 0.006) * np.minimum(1, (seconds - t) / 0.05)


def guitar(m, tone, seconds, beat):
    """An old electric guitar through a small, tired amplifier."""
    y = np.tanh(1.7 * m.pluck(tone, seconds, 0.66))
    t = np.arange(len(y)) / m.R
    return m.band(y, 110, 3400) * (1 - 0.38 * (0.5 + 0.5 * np.sin(2 * np.pi * 2 / beat * t)))


def play(m, bed, row, bars, full):
    """The band, for so many bars. [full] says, for each bar, how much of it plays: 0 to 2."""
    beat = 60 / row["bpm"]
    six = beat / 4
    minor = row["key"].endswith("m")
    root = KEYS[row["key"][0]]
    hits = {"k": kick(m), "s": clap(m) if row["drums"] == "clap" else snare(m), "o": snare(m, True), "h": shaker(m)}
    k, s, h = DRUMS[row["drums"]]
    for bar in range(bars):
        at = bar * 4 * beat
        much = full[bar]
        up, kind = (MINOR if minor else MAJOR)[bar % 4]
        third = 3 if kind == "m" else 4
        for n in range(16):
            # The off sixteenths come a little late, as hands do.
            when = at + n * six + (six * 0.16 if n % 2 else 0) + m.rng.uniform(-0.004, 0.004) * (n > 0)
            if k[n] == "x" and (much or n == 0):
                bed.put(hits["k"], when, 0.24)
            if s[n] != "." and much:
                bed.put(hits["s" if s[n] == "x" else "o"], when, 0.1, az=8, room=0.3)
            if h[n] == "x" and much:
                bed.put(hits["h"], when, 0.02 * (1 if n % 4 else 1.4) * m.rng.uniform(0.8, 1.1), az=-35)
        low = root + up - (12 if root + up > 45 else 0)
        for n, long, tone in ((0, 1.4, 0), (6, 0.45, 0), (8, 0.9, 7), (12, 0.5, 12), (14, 0.45, 10 if kind == "m" else 9)):
            if much or n == 0:
                bed.put(bass(m, low + tone, long * beat), at + n * six, 0.1)
        high = 52 + (root + up - 52) % 12
        for n, tone in ((0, 0), (3, 7), (6, 12), (8, third + 12), (11, 7), (14, 12)):
            if much == 2 or n in (0, 6, 11):
                bed.put(guitar(m, high + tone - (12 if tone >= 12 and high > 58 else 0), 1.6, beat), at + n * six + m.rng.uniform(0, 0.008), 0.028 * m.rng.uniform(0.8, 1.1), az=38, room=0.35)
        bed.put(m.strings([high, high + third, high + 7], 4 * beat + 0.6, edge=0.6), at - 0.1, 0.0035 * (1 + much / 2), az=-45, room=0.4)


def main():
    all_rows = rows()
    check(all_rows)
    if sys.argv[1:] == ["--lines"]:
        print(json.dumps(lines(all_rows), ensure_ascii=False, indent=0))
        return
    import mix as m
    from words import times

    made, folder, out = {}, Path(sys.argv[1]), Path(sys.argv[2])
    for row in all_rows:
        if sys.argv[3:] and row["id"] not in sys.argv[3:]:
            continue
        paths = [folder / f"track-{row['id']}-{n}.flac" for n in range(len(row["phrases"]) + 1)]
        if not all(p.exists() for p in paths):
            print(f"{row['id']}: not all spoken yet")
            continue
        m.seed(len(row["id"]) * 97 + row["bpm"])
        beat = 60 / row["bpm"]
        bar = 4 * beat
        spoken = []
        for path, text in zip(paths, [row["said"], *row["phrases"]]):
            raw = m.load(path)
            words = text.split()
            found = times(raw, words)
            long = found[-1][1] - found[0][0]
            bars = 1 if long * 0.88 < bar - 0.3 * beat else 2
            sound, starts, lead = in_time(raw, words, found, beat, bars, m.R)
            spoken.append(dict(x=text, bars=bars, sound=sound, w=starts, lead=lead, raw=raw))
        name, phrases = spoken[0], spoken[1:]
        half = row["half"]
        # The verse; half of it, then you; the verse; its first words, then you; the verse.
        order, spot = [], 1
        fulls = [0]
        def say(which, much, open_=False):
            nonlocal spot
            for p in which:
                order.append((spot, p, open_))
                spot += p["bars"]
                fulls.extend([much] * p["bars"])
        def rest(bars, much):
            nonlocal spot
            spot += bars
            fulls.extend([much] * bars)
        say([name], 1)
        say(phrases, 1)
        rest(1, 2)
        say(phrases[:half], 1)
        say(phrases[half:], 2, True)
        say(phrases[half:], 1)
        rest(1, 2)
        say(phrases, 2)
        say([name], 1)
        say(phrases[:1], 0)
        say(phrases[1:], 1, True)
        rest(1, 2)
        say(phrases, 2)
        say([name], 0)
        total = spot * bar
        voice, bed = m.Mix(total + 2, plain=True), m.Mix(total + 2, plain=True)
        shown = []
        for at, p, open_ in order:
            start = at * bar - p["lead"]
            if not open_:
                voice.put(p["sound"], start, 0.135, room=0.13, voice=True)
            shown.append(dict(x=p["x"], at=round(start, 2), end=round(at * bar + p["bars"] * bar - 0.2, 2), w=[round(start + w, 2) for w in p["w"]], **({"you": 1} if open_ else {})))
        play(m, bed, row, spot, fulls)
        m.under(voice, bed, deep=0.3, most=0.52)
        sound, _ = voice.out(1.1)
        # What rings on past the end is heard under the beginning: it goes round.
        n = int(total * m.R)
        tail = sound[n:]
        sound = sound[:n]
        sound[:len(tail)] += tail
        m.save(sound, out / f"track-{row['id']}.mp3", fade=0.004, rate="112k")
        # The voice by itself, as it was spoken.
        gap = np.zeros(int(0.22 * m.R))
        bits, marks, at = [], [], 0.0
        for p in spoken:
            marks.append(round(at, 2))
            bits += [p["raw"], gap]
            at += (len(p["raw"]) + len(gap)) / m.R
        alone = np.concatenate(bits)
        m.save(np.stack([alone, alone], 1), out / f"say-{row['id']}.mp3", fade=0.05, drive=0.9, rate="64k")
        made[row["id"]] = dict(id=row["id"], ref=row["ref"], bpm=row["bpm"], end=round(total, 2), lines=shown,
                               say=[marks[1], marks[1 + half], round(at, 2)])
        print(f"{row['id']}: {total:.0f}s, {spot} bars", flush=True)
    m.add_json(OUT, made, [row["id"] for row in all_rows])


if __name__ == "__main__":
    main()
