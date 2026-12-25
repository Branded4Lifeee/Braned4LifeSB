"""The weekly half hour, made from weekly/<name>.txt, ready for a station.

    python episode.py weekly/001-the-cave.txt --out <folder> [--kept <folder>] [--minutes 28.5]

Writes <name>.mp3 (28:30 to the second, stereo, 192 kbit/s, -16 LUFS) and
<name>.txt, the cue sheet a station asks for. A line of the script is one of:

    host | gravel          who says the lines from here on: gravel or roots (tool/voices/cast/)
    say | words             the host. Recorded as said/001-<n>.ogg, n counting these lines
    voice | file.m4a        a recording of a person, from said/, in place of the host
    read | hays LUK 15:11-32     verses, read by hays, souer, gilbert or cast
    own | psalm-23          one of the site's own recordings, station-<spot>, or a line of another
                            week, such as 001-33
    music | 6               the tune alone, for so many seconds
    music | fill            the tune, until the half hour is up; the last line

`python episode.py --lines` prints the host's lines that have no recording yet,
as the workflow "Cast" takes them.
"""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import sound as s

sys.path.insert(0, str(s.HERE.parent / "sight"))
import mix as m  # noqa: E402
from psalms import NEW_BRITAIN  # noqa: E402

R = m.R
# Verses the Berean Bible leaves out, so that the next one takes their place in the timings.
LEFT_OUT = {("MAT", 17): [21], ("MAT", 18): [11], ("MAT", 23): [14], ("MRK", 7): [16], ("MRK", 9): [44, 46], ("MRK", 11): [26], ("MRK", 15): [28],
            ("LUK", 17): [36], ("LUK", 23): [17], ("JHN", 5): [4], ("ACT", 8): [37], ("ACT", 15): [34], ("ACT", 24): [7], ("ACT", 28): [29], ("ROM", 16): [24]}
READERS = {"hays": "Barry Hays", "souer": "Bob Souer", "gilbert": "Jordan Gilbert", "cast": "a full cast of computer voices"}


def script(path):
    """[(what, rest)], with each of the host's lines given its number and voice."""
    out, said, host = [], 0, "gravel"
    for line in path.read_text().splitlines():
        if not line.strip() or line[0] == "#":
            continue
        what, rest = [bit.strip() for bit in line.split("|", 1)]
        if what == "host":
            host = rest
            continue
        if what == "say":
            said += 1
            rest = (f"{path.stem[:3]}-{said:02d}", host, rest)
        out.append((what, rest))
    return out


def recorded(name):
    return next((p for p in s.SAID.glob(f"{name}.*")), None)


def missing():
    lines = {f"station-{line['id']}": [line["voice"], line["say"]] for line in s.spots()}
    for path in sorted((s.HERE / "weekly").glob("*.txt")):
        lines.update({name: [voice, words] for what, rest in script(path) if what == "say" for name, voice, words in [rest]})
    return {name: line for name, line in lines.items() if not recorded(name)}


def heard(path, first=None, last=None):
    """A recording as stereo at the loudness of the rest."""
    cut = () if first is None else ("-ss", f"{first:.2f}", "-to", f"{last:.2f}")
    raw = subprocess.run(["ffmpeg", "-v", "error", *cut, "-i", str(path), "-af", s.even(path, cut=cut), "-f", "f32le", "-ar", str(R), "-ac", "2", "pipe:1"],
                         check=True, capture_output=True).stdout
    sound = np.frombuffer(raw, "f4").reshape(-1, 2).copy()
    edge = min(len(sound) // 2, round(0.02 * R))
    ramp = np.linspace(0, 1, edge, dtype="f4")[:, None]
    sound[:edge] *= ramp
    sound[-edge:] *= ramp[::-1]
    return sound


def verses(told, kept):
    voice, code, place = told.split()
    chapter, _, part = place.partition(":")
    path = s.chapter(voice, code, int(chapter), kept)
    if not part:
        return heard(path)
    first, last = (int(n) for n in (part.split("-") * 2)[:2])
    gone = LEFT_OUT.get((code, int(chapter)), [])
    at = lambda verse: verse - 1 - sum(verse > g for g in gone)
    times = s.verses(voice, code, int(chapter), kept)
    # A breath before the first word and after the last, but never a neighbour's.
    start = max(times[at(first)][0] - 0.25, times[at(first) - 1][1] if at(first) else 0)
    end = min(times[at(last)][1] + 0.35, times.get(at(last) + 1, (1e9,))[0] - 0.05)
    return heard(path, start, end)


def tune(seconds):
    """New Britain (1829), better known as Amazing Grace, picked low and slow
    over a drone. Plays round and round for as long as it is needed."""
    beat = 0.86
    n = round((seconds + 8) * R)
    out = np.zeros((n, 2), "f4")

    def put(sound, at, loud, side):
        a = round(at * R)
        sound = sound[: max(0, n - a)]
        out[a:a + len(sound), 0] += sound * loud * (1 - side)
        out[a:a + len(sound), 1] += sound * loud * (1 + side)

    m.seed(29)
    at = 0.0
    while at < seconds + 4:
        for step, beats in NEW_BRITAIN:
            put(m.pluck(55 + step, 3.4, 0.62), at + m.rng.uniform(0, 0.012), 0.5, -0.15)
            # The thumb, on the first beat of a long note, then a strum of two.
            if beats >= 2:
                put(m.pluck(43 if step in (0, 4, 7, -5) else 38 if step == 2 else 36, 4.2, 0.5), at + 0.01, 0.42, 0.2)
                put(m.pluck(50, 2.6, 0.45), at + beat, 0.16, 0.35)
            at += beats * beat
        at += beat
    return out / np.abs(out).max() * 0.5


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("script", type=Path, nargs="?")
    parser.add_argument("--lines", action="store_true")
    parser.add_argument("--out", type=Path, default=Path("."))
    parser.add_argument("--kept", type=Path, default=Path("kept"))
    parser.add_argument("--minutes", type=float, default=28.5)
    args = parser.parse_args()
    if args.lines:
        return print(json.dumps(missing(), ensure_ascii=False, indent=1))
    waiting = [rest[0] for what, rest in script(args.script) if what == "say" and not recorded(rest[0])]
    if waiting:
        return print(f"{args.script} is left out: {len(waiting)} of its lines have not been recorded")
    args.out.mkdir(parents=True, exist_ok=True)
    names, own = s.names(), s.own()
    whole = round(args.minutes * 60 * R)
    music = tune(args.minutes * 60 / 4)
    out = np.zeros((whole, 2), "f4")
    cues, head = [], {}
    at = played = 0

    def picked(length, before, after):
        """The next stretch of the tune, coming in and going out gently."""
        nonlocal played
        if played + length > len(music):
            played = 0
        got = music[played:played + length].copy()
        played += length
        got[:before] *= np.linspace(0, 1, before)[:, None] ** 1.5
        got[-after:] *= np.linspace(1, 0, after)[:, None] ** 1.5
        return got

    def cue(words):
        secs = round(at / R)
        cues.append(f"{secs // 60:02d}:{secs % 60:02d}  {words}")

    for what, rest in script(args.script):
        if what in ("title", "ref"):
            head[what] = rest
            continue
        if what == "music":
            if rest == "fill":
                room = whole - at
                if not 4 * R <= room <= 100 * R:
                    raise SystemExit(f"{room / R:.0f} seconds are left for the last music; add or take out {'a line' if room < 0 else 'something'}")
                out[at:] += picked(room, R, 5 * R) * 0.8
                cue("Music: New Britain (Amazing Grace), 1829. No copyright; played by the station.")
                at = whole
                break
            # It starts under the last word and is still there under the next.
            length, lap = round(float(rest) * R), round(1.4 * R)
            got = picked(length + 2 * lap, lap, lap * 2) * 0.8
            start = max(0, at - lap)
            out[start:start + len(got)] += got[: whole - start]
            at += length
            continue
        gap = 0.55
        if what == "say":
            sound = heard(recorded(rest[0]))
        elif what == "voice":
            sound = heard(s.SAID / rest)
        elif what == "read":
            sound, gap = verses(rest, args.kept), 1.0
            voice, code, place = rest.split()
            cue(f"Reading: {names[code]} {place}, Berean Standard Bible, read by {READERS[voice]}")
        elif what == "own":
            path = recorded(rest) or s.PICTURES / f"{rest}.mp3"
            sound, gap = heard(path), 0.9
            if rest == "station-weekly":
                cue("Opening")
            elif rest in own:
                cue(f"{own[rest][0]} ({own[rest][1]}), King James Bible; made by the station")
        else:
            raise SystemExit(f"What is {what}?")
        if at + len(sound) > whole:
            raise SystemExit(f"Too long: {(at + len(sound) - whole) / R:.0f} seconds over at {rest}")
        out[at:at + len(sound)] += sound
        at += len(sound) + round(gap * R)
    if at < whole:
        raise SystemExit("The last line has to be: music | fill")
    path = args.out / f"{args.script.stem}.mp3"
    raw = np.clip(out, -0.97, 0.97).tobytes()
    title = f"{s.WEEKLY}: {head['title']}"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(R), "-ac", "2", "-i", "pipe:0", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "192k",
                    "-metadata", f"title={title}", "-metadata", "artist=Radio Branded", "-metadata", f"album={s.WEEKLY}", str(path)], input=raw, check=True)
    length = f"{int(args.minutes)}:{round(args.minutes % 1 * 60):02d}"
    sheet = [title, f"{head['ref']} and others. {length}. Radio Branded. help@branded4life.net", "", *cues, "",
             "The host and some readers are computer voices.",
             "Everything in it may be broadcast without a fee: the readings and the Bible texts are free of copyright in the United States, and the rest was made by the station.",
             "No advertising, no asking for money, nothing for or against anyone in an election."]
    (args.out / f"{args.script.stem}.txt").write_text("\n".join(sheet) + "\n")
    print(path, length)


if __name__ == "__main__":
    main()
