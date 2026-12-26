"""Radio Branded: every recording in one kind of MP3, and the list the site plays from.

    python build.py --out <folder> [--weekly <folder of finished episodes>] [--kept <folder>] [--only dawn] [--from station.json]

shows.txt says what each show is made of. Writes <show>.mp3 files, each holding
many recordings end to end, and station.json, which says where each begins
(web/worker/station/clock.ts reads it). The workflow "Station" puts them on the
release radio-1. The website must be up: the readings come from there.
With --from, the readings in that earlier list are left as they are (they take an
hour and a half) and only what the station itself says and the weekly shows are made.
"""

import argparse
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import sound as s

# When the weekly half hour is on, in station time; 0 is Sunday.
WEEKLY = {"name": s.WEEKLY, "under": "The half hour for people with a past", "on": [{"day": 0, "hour": 16}, {"day": 3, "hour": 19}],
          # The Sunday the first one was on, at five in the morning, station time. A new one every week.
          "since": 1798372800}
# A release takes files up to 2 GB.
BIG = 1_500_000_000


def shows():
    """[{id, from, name, under, voice, read: [(voice, code, chapter)], own: [name]}]"""
    found, books = [], []

    def close():
        if found:
            found[-1]["read"] = [(by or voice, code, n) for voice in found[-1]["voices"] for by, code, chapters in books for n in chapters]
            books.clear()

    for line in (s.HERE / "shows.txt").read_text().splitlines():
        line = line.strip()
        if not line or line[0] == "#":
            continue
        if line[0] == "@":
            close()
            key, hour, name, under, voices = [bit.strip() for bit in line[1:].split("|")]
            found.append({"id": key, "from": int(hour), "name": name, "under": under, "voices": voices.split(), "read": [], "own": []})
        elif line[0] == "+":
            found[-1]["own"] += line[1:].split()
        else:
            code, chapters = line.split(":")
            code, _, by = code.partition("@")
            numbers = []
            for bit in chapters.split():
                first, _, last = bit.partition("-")
                numbers += range(int(first), int(last or first) + 1)
            books.append((by, code, numbers))
    close()
    return found


def encoded(path):
    made = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-af", s.even(path), *s.MP3, "pipe:1"], check=True, capture_output=True).stdout
    if not made or len(made) % s.FRAME or any(made[at] != 0xFF for at in range(0, len(made), s.FRAME)):
        raise SystemExit(f"{path} did not come out in whole frames")
    return made


def pack(path, jobs, pool, keep=True):
    """Writes the recordings of [(title, reference, make path)] end to end, in more
    files than one if they are many. Without [keep] what they came from is deleted."""

    def make(job):
        came = job[2]()
        made = encoded(came)
        if not keep:
            came.unlink()
        return made

    out = []
    at = part = 0
    file = path.open("wb")
    # A few at a time, so that finished ones don't pile up in memory.
    for first in range(0, len(jobs), 64):
        some = jobs[first:first + 64]
        for (title, ref, _), made in zip(some, pool.map(make, some)):
            if at + len(made) > BIG:
                file.close()
                part += 1
                at = 0
                file = path.with_name(f"{path.stem}-{part + 1}.mp3").open("wb")
            file.write(made)
            out.append([title, ref, Path(file.name).name, at, len(made)])
            at += len(made)
    file.close()
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--weekly", type=Path)
    parser.add_argument("--kept", type=Path, default=Path("kept"))
    parser.add_argument("--only", help="one show, to try it")
    parser.add_argument("--from", dest="earlier", type=Path, help="a station.json whose readings to keep")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    names, own = s.names(), s.own()
    said = lambda key: s.SAID / f"station-{key}.ogg"
    listed = [show for show in shows() if args.only in (None, show["id"])]
    stamp = time.strftime("%Y%m%d%H%M", time.gmtime())
    # In the names of the files, so that whoever still has the last list hears what it says.
    named = lambda name: args.out / f"{name}-{stamp}.mp3"
    station = {"v": 1, "made": stamp, "shows": []}
    earlier = {show["id"]: show for show in json.loads(args.earlier.read_text())["shows"]} if args.earlier else {}
    with ThreadPoolExecutor(8) as pool:
        opens = dict(zip([show["id"] for show in listed], pack(named("opens"), [(show["name"], "", lambda key=show["id"]: said(key)) for show in listed], pool)))
        for show in listed:
            if show["id"] in earlier:
                read, mine = earlier[show["id"]]["read"], earlier[show["id"]]["own"]
            else:
                jobs = [(f"{names[c]} {n}", f"{c} {n}:1", lambda v=v, c=c, n=n: s.chapter(v, c, n, args.kept / show["id"])) for v, c, n in show["read"]]
                read = pack(named(show["id"]), jobs, pool, keep=False)
                mine = pack(named(f"{show['id']}-own"), [(*own[key], lambda key=key: s.PICTURES / f"{key}.mp3") for key in show["own"]], pool)
            station["shows"].append({**{k: show[k] for k in ("id", "from", "name", "under")}, "opens": opens[show["id"]], "read": read, "own": mine})
            print(show["name"], len(read), "chapters,", round(sum(r[4] for r in read) / 12000 / 3600, 1), "hours", flush=True)
        quiet = args.out / "hush.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "60", str(quiet)], check=True)
        jobs = [("Radio Branded", "", lambda key=line["id"]: said(key)) for line in s.spots() if line["id"].startswith("id")]
        made = pack(named("names"), [*jobs, ("", "", lambda: quiet)], pool)
        quiet.unlink()
        station["names"], station["hush"] = made[:-1], made[-1]
        episodes = []
        for told in sorted((s.HERE / "weekly").glob("*.txt")):
            finished = args.weekly / f"{told.stem}.mp3" if args.weekly else None
            if finished and finished.exists():
                head = dict(line.split(" | ", 1) for line in told.read_text().splitlines() if line.startswith(("title | ", "ref | ")))
                episodes += pack(named(f"weekly-{told.stem}"), [(head["title"], head["ref"], lambda: finished)], pool)
        station["weekly"] = {**WEEKLY, "episodes": episodes}
        # What people.py put there stays.
        if args.earlier:
            station |= {k: v for k, v in json.loads(args.earlier.read_text()).items() if k in ("blocks", "heard")}
    (args.out / "station.json").write_text(json.dumps(station, ensure_ascii=False, separators=(",", ":")))
    print(len(station["names"]), "station names,", len(episodes), "weekly shows")


if __name__ == "__main__":
    main()
