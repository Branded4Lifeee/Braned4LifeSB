"""What build.py and episode.py share: getting recordings, and their loudness."""

import gzip
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
SITE = "https://branded4life.net/StudyBible/api/voice"
PICTURES = ROOT / "web/public/pictures"
CONTENT = ROOT / "web/src/rooms/content"
# The lines the station's own voice says (spots.json and weekly/), already recorded.
SAID = HERE / "said"
# 96 kbit/s at 48 kHz makes every frame 288 bytes, and without a reservoir no
# frame leans on the one before: files can be joined and cut at any frame.
MP3 = ("-ac", "1", "-ar", "48000", "-c:a", "libmp3lame", "-b:a", "96k", "-reservoir", "0", "-write_xing", "0", "-id3v2_version", "0", "-map_metadata", "-1", "-f", "mp3")
FRAME = 288
LOUD = -16
# The name of the weekly half hour.
WEEKLY = "The Rough Road"


def names():
    found = {b["code"]: b["name"] for b in json.loads((HERE / "names.json").read_text())}
    return {**found, "PSA": "Psalm"}


def spots():
    return json.loads((HERE / "spots.json").read_text())


def own():
    """The site's own recordings: {"psalm-23": (title, reference)}."""
    found = {}
    for kind, name in (("film", "films"), ("psalm", "psalms"), ("scene", "scenes3d")):
        for each in json.loads((CONTENT / f"{name}.json").read_text()):
            found[f"{kind}-{each['id']}"] = (each["t"], each["ref"])
    return found


def fetch(address, path):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + ".part")
        subprocess.run(["curl", "-sSfL", "--retry", "15", "--retry-delay", "12", "--retry-all-errors", "-o", str(part), address], check=True)
        part.rename(path)
    return path


def chapter(voice, code, number, kept):
    """The recording of a chapter, kept in the folder [kept]."""
    kind = "ogg" if voice == "cast" else "mp3"
    return fetch(f"{SITE}/{voice}/{code}/{number}.{kind}", kept / f"{voice}-{code}-{number}.{kind}")


def verses(voice, code, number, kept):
    """{place in the chapter, from 0: (first second, last second)}"""
    path = fetch(f"{SITE}/{voice}/{code}/{number}.times", kept / f"{voice}-{code}-{number}.times")
    return {v["o"]: (v["s"] / 100, v["e"] / 100) for v in json.loads(gzip.decompress(path.read_bytes()))["verses"]}


def gain(path, loud=LOUD, cut=()):
    """How many decibels bring a recording to [loud]."""
    told = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *cut, "-i", str(path), "-af", "ebur128", "-f", "null", "-"],
                          check=True, capture_output=True, text=True).stderr
    heard = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", told)[-1])
    # A line too short to measure says -70.
    return loud - heard if heard > -60 else 0.0


def even(path, loud=LOUD, cut=()):
    """The filter that brings it there without letting a peak break up."""
    return f"volume={gain(path, loud, cut):.2f}dB,alimiter=limit=0.84:level=0"
