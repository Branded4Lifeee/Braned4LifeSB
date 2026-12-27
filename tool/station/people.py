"""What comes to Radio Branded between two buildings of the station: prayers,
stories and welcomes that listeners sent and the owner let through, and the
hours in Spanish. The workflow "On the air" runs it every evening, before the
prayer hour.

    python people.py --out <folder> --station station.json

Writes the recordings that are new and the changed station.json into the folder;
nothing at all when nothing changed. What was taken down on the site is gone from
the station the next evening.
"""

import argparse
import hashlib
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import sound as s
from build import pack

GIVE = "https://branded4life.net/StudyBible/api/give"
# How many seconds of each are let on the air.
LONGEST = {"prayer": 75, "story": 330, "hello": 25, "song": 420}
# Speech is cleaned of hum and hiss; music is only brought to one loudness, or it would sound thin.
SPEECH = "highpass=f=75,afftdn=nf=-28,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,adelay=300,apad=pad_dur=0.7"
MUSIC = "loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur=1.5"
SPANISH = "es_alex"


def sent(kind, kept):
    """[(id, name, file)] that may be heard, the oldest first."""
    listed = kept / f"{kind}.json"
    subprocess.run(["curl", "-sSfL", "--retry", "5", "-o", str(listed), f"{GIVE}/sent/{kind}"], check=True)
    out = []
    for each in reversed(json.loads(listed.read_text())["all"]):
        path = s.fetch(f"{GIVE}/sent/{each['id']}/file", kept / each["id"])
        short = path.with_suffix(".wav")
        # No longer than it may be.
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(path), "-vn", "-af", MUSIC if kind == "song" else SPEECH,
                        "-t", str(LONGEST[kind]), "-ac", "1", "-ar", "48000", str(short)], check=True)
        name = each["data"].get("name", "")
        out.append((each["id"], f"{each['data']['title']}, {name}" if kind == "song" else name, short))
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--station", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    kept = args.out / "kept"
    kept.mkdir(exist_ok=True)
    station = json.loads(args.station.read_text())
    before = json.dumps([station.get("blocks"), station.get("heard")])
    stamp = time.strftime("%Y%m%d%H%M", time.gmtime())
    said = lambda key: s.SAID / f"station-{key}.ogg"
    have = {key: said(key).exists() for key in ("prayers", "prayed", "stories", "songs", "spanish")}
    old = {b["id"]: b for b in station.get("blocks", [])}
    blocks = []

    with ThreadPoolExecutor(4) as pool:
        came = {kind: sent(kind, kept) for kind in LONGEST}
        # What the people's file was made of, so that an evening without news changes nothing.
        heard = hashlib.sha256(json.dumps([[x[:2] for x in came[k]] for k in LONGEST] + [have]).encode()).hexdigest()[:16]
        if heard == station.get("heard"):
            blocks += [old[k] for k in ("prayers", "stories", "songs") if k in old]
        else:
            lines = [(key, "", lambda key=key: said(key)) for key in ("prayers", "prayed", "stories", "songs") if have[key]]
            jobs = lines + [(f"{name}", "", lambda path=path: path) for kind in LONGEST for _, name, path in came[kind]]
            made = pack(args.out / f"people-{stamp}.mp3", jobs, pool) if any(came.values()) else []
            line = {row[0]: row for row in made[:len(lines)]}
            rest = iter(made[len(lines):])
            of = {kind: [next(rest) for _ in came[kind]] for kind in LONGEST} if made else {}
            spoken = lambda key, title: [title, *line[key][1:]] if key in line else None
            if of.get("prayer"):
                blocks.append({"id": "prayers", "name": "The prayer hour", "under": "Prayers people left, prayed over together", "hour": 22,
                               "opens": spoken("prayers", "The prayer hour"), "items": of["prayer"], "closes": spoken("prayed", "The prayer hour"), "most": 20})
            if of.get("story") or of.get("hello"):
                # A welcome goes before the stories.
                stories = [*of.get("hello", []), *of.get("story", [])]
                blocks.append({"id": "stories", "name": "Road stories", "under": "What God brought them through, in their own voices", "hour": 17, "days": [0, 6],
                               "opens": spoken("stories", "Road stories"), "items": stories, "closes": None, "most": 6})
            if of.get("song"):
                # Songs the owner picked (onair/sendsong). Nothing is there until one is.
                blocks.append({"id": "songs", "name": "The song hour", "under": "Songs their writers sent in", "hour": 21, "days": [5, 6],
                               "opens": spoken("songs", "The song hour"), "items": of["song"], "closes": None, "most": 14})
            station["heard"] = heard

        # The Spanish hours, made again when more chapters have been recorded.
        index = subprocess.run(["curl", "-sfL", f"{s.RELEASES}/audio-{SPANISH}/index.json"], capture_output=True, text=True).stdout
        books = json.loads(index)["books"] if index else {}
        chapters = [(code, int(n)) for code in books for n in sorted(books[code]["chapters"], key=int)]
        mark = f"spanish-{len(chapters)}-{int(have['spanish'])}"
        if chapters and not any(r[2].startswith(f"{mark}-") for r in old.get("spanish-am", {"items": []})["items"][:1]):
            names = json.loads((s.HERE / "names-es.json").read_text())
            jobs = [("Radio Branded en español", "", lambda: said("spanish"))] if have["spanish"] else []
            jobs += [(f"{names[c]} {n}", f"{c} {n}:1", lambda c=c, n=n: s.packed(SPANISH, c, n, kept / "es", False)) for c, n in chapters]
            made = pack(args.out / f"{mark}-{stamp}.mp3", jobs, pool, keep=False) if not have["spanish"] else None
            if made is None:
                made = pack(args.out / f"{mark}-{stamp}.mp3", jobs, pool)
            opens = made.pop(0) if have["spanish"] else None
            for key, hour, first in (("spanish-am", 6, 0), ("spanish-pm", 20, len(made) // 2)):
                old[key] = {"id": key, "name": "La Biblia en español", "under": "Reina-Valera, leída en voz alta", "hour": hour, "opens": opens, "items": made[first:] + made[:first], "closes": None, "most": 7}
        blocks += [old[k] for k in ("spanish-am", "spanish-pm") if k in old]

    station["blocks"] = blocks
    if json.dumps([station.get("blocks"), station.get("heard")]) != before:
        (args.out / "station.json").write_text(json.dumps(station, ensure_ascii=False, separators=(",", ":")))
        print("changed:", {b["id"]: len(b["items"]) for b in blocks})
    else:
        print("nothing new")


if __name__ == "__main__":
    main()
