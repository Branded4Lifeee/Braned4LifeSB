"""Radio Branded: every recording in one kind of MP3, and the list the site plays from.

    python build.py --out <folder> [--weekly <folder of finished episodes>] [--kept <folder>] [--only dawn]

shows.txt says what each show is made of. Writes <show>.mp3 files, each holding
many recordings end to end, and station.json, which says where each begins
(web/worker/station/clock.ts reads it). The workflow "Station" puts them on the
release radio-1. The website must be up: the readings come from there.
"""

import argparse
import json
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import sound as s

# When the weekly half hour is on, in station time; 0 is Sunday.
WEEKLY = {"name": "Outlaws Welcome", "under": "The half hour for people with a past", "on": [{"day": 0, "hour": 16}, {"day": 3, "hour": 19}]}


def shows():
    """[{id, from, name, under, voice, read: [(code, chapter)], own: [name]}]"""
    found = []
    for line in (s.HERE / "shows.txt").read_text().splitlines():
        line = line.strip()
        if not line or line[0] == "#":
            continue
        if line[0] == "@":
            key, hour, name, under, voice = [bit.strip() for bit in line[1:].split("|")]
            found.append({"id": key, "from": int(hour), "name": name, "under": under, "voice": voice, "read": [], "own": []})
        elif line[0] == "+":
            found[-1]["own"] += line[1:].split()
        else:
            code, chapters = line.split(":")
            found[-1]["read"] += [(code, int(c)) for c in chapters.split()]
    return found


def encoded(path):
    made = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-af", s.even(path), *s.MP3, "pipe:1"], check=True, capture_output=True).stdout
    if not made or len(made) % s.FRAME or any(made[at] != 0xFF for at in range(0, len(made), s.FRAME)):
        raise SystemExit(f"{path} did not come out in whole frames")
    return made


def pack(path, jobs, pool):
    """Writes the recordings of [(title, reference, make path)] end to end."""
    out = []
    at = 0
    with path.open("wb") as file:
        for (title, ref, _), made in zip(jobs, pool.map(lambda job: encoded(job[2]()), jobs)):
            file.write(made)
            out.append([title, ref, path.name, at, len(made)])
            at += len(made)
    return out


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--weekly", type=Path)
    parser.add_argument("--kept", type=Path, default=Path("kept"))
    parser.add_argument("--only", help="one show, to try it")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    names, own = s.names(), s.own()
    said = lambda key: s.SAID / f"station-{key}.ogg"
    listed = [show for show in shows() if args.only in (None, show["id"])]
    station = {"v": 1, "made": time.strftime("%Y%m%d%H%M", time.gmtime()), "shows": []}
    with ThreadPoolExecutor(8) as pool:
        for show in listed:
            jobs = [(f"{show['name']}", "", lambda: said(show["id"]))]
            jobs += [(f"{names[c]} {n}", f"{c} {n}:1", lambda c=c, n=n: s.chapter(show["voice"], c, n, args.kept)) for c, n in show["read"]]
            jobs += [(*own[key], lambda key=key: s.PICTURES / f"{key}.mp3") for key in show["own"]]
            made = pack(args.out / f"{show['id']}.mp3", jobs, pool)
            cut = 1 + len(show["read"])
            station["shows"].append({**{k: show[k] for k in ("id", "from", "name", "under")}, "opens": made[0], "read": made[1:cut], "own": made[cut:]})
            print(show["name"], len(show["read"]), "chapters,", round(sum(r[4] for r in made) / 12000 / 3600, 1), "hours", flush=True)
        quiet = args.out / "hush.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t", "60", str(quiet)], check=True)
        jobs = [("Radio Branded", "", lambda key=line["id"]: said(key)) for line in s.spots() if line["id"].startswith("id")]
        made = pack(args.out / "names.mp3", [*jobs, ("", "", lambda: quiet)], pool)
        quiet.unlink()
        station["names"], station["hush"] = made[:-1], made[-1]
        episodes = []
        for told in sorted((s.HERE / "weekly").glob("*.txt")):
            finished = args.weekly / f"{told.stem}.mp3" if args.weekly else None
            if finished and finished.exists():
                head = dict(line.split(" | ", 1) for line in told.read_text().splitlines() if line.startswith(("title | ", "ref | ")))
                episodes += pack(args.out / f"weekly-{told.stem}.mp3", [(head["title"], head["ref"], lambda: finished)], pool)
        station["weekly"] = {**WEEKLY, "episodes": episodes}
    (args.out / "station.json").write_text(json.dumps(station, ensure_ascii=False, separators=(",", ":")))
    print(len(station["names"]), "station names,", len(episodes), "weekly shows")


if __name__ == "__main__":
    main()
