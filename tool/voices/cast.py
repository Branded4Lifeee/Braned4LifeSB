"""A book read by a cast: a voice for everyone who speaks, and a narrator.

    python cast.py plan MRK [4,5]                              >> "$GITHUB_OUTPUT"
    python cast.py make --book MRK --chapters 4:1/3 --out out  (the first third of it)
    python cast.py lines --file ../sight/lines.json --part 1/8 --out out
    python cast.py pack --book MRK --made made --out out --release audio-cast

Who speaks is what the app shows on the page (assets/page.db.gz). Which voice
that is, is in cast/<BOOK>.json: a voice from cast/said.json, then how many
half steps higher or lower, `hall` for an echo, and +voices that shout along.
The voices are made by Qwen3-TTS from the short recordings in cast/.
Needs ffmpeg and cast-requirements.txt.
"""

import argparse
import functools
import json
import os
import re
import sqlite3
import subprocess
import tempfile
import time
import zlib
from pathlib import Path

import book_text
from spoken import for_speech

HERE = Path(__file__).parent / "cast"
MODEL = "Qwen/Qwen3-TTS-12Hz-1.7B-Base"
RATE = 24000
VOICE = "cast"


def speakers(book_id, chapter):
    """{verse number: [(from, to, who)]} as the page has it."""
    with tempfile.TemporaryDirectory() as folder:
        db = book_text._open("page.db", folder)
        names = dict(db.execute("SELECT id, name FROM voice"))
        row = db.execute("SELECT data FROM page WHERE book=? AND chapter=?", (book_id, chapter)).fetchone()
        db.close()
    said = {}
    for verse, start, end, who in json.loads(row[0])["s"] if row else []:
        said.setdefault(verse, []).append((start, end, names[who]))
    return {verse: sorted(spans) for verse, spans in said.items()}


def pieces(text, spans):
    """[(words, who, or None for the narrator)] of one verse."""
    out, at = [], 0
    for start, end, who in spans:
        out += [(text[at:start], None), (text[start:end], who)]
        at = end
    out.append((text[at:], None))
    return [(for_speech(words), who) for words, who in out if for_speech(words)]


@functools.cache
def _model():
    import torch
    from qwen_tts import Qwen3TTSModel

    torch.set_num_threads(os.cpu_count())
    # Only some processors are quick with the short numbers.
    quick = "amx_bf16" in Path("/proc/cpuinfo").read_text()
    kind = torch.bfloat16 if quick else torch.float32
    model = Qwen3TTSModel.from_pretrained(os.environ.get("CAST_MODEL", MODEL), device_map="cpu", dtype=kind)
    return model, json.loads((HERE / "said.json").read_text())


@functools.cache
def _like(voice):
    model, said = _model()
    return model.create_voice_clone_prompt(ref_audio=str(HERE / f"{voice}.flac"), ref_text=said[voice])


def _trim(sound):
    """Without the silence around it, and with soft edges."""
    import torch

    loud = (sound.abs() > 0.012).nonzero()
    if not len(loud):
        return sound[:0]
    edge = round(0.04 * RATE)
    sound = sound[max(0, int(loud[0]) - edge):int(loud[-1]) + 2 * edge].clone()
    ramp = torch.linspace(0, 1, min(edge // 4, len(sound) // 2))
    sound[:len(ramp)] *= ramp
    sound[-len(ramp):] *= ramp.flip(0)
    return sound


def filtered(sound, chain):
    import torch

    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-af", chain,
         "-f", "f32le", "-ar", str(RATE), "-ac", "1", "pipe:1"],
        input=sound.numpy().tobytes(), check=True, capture_output=True).stdout
    return torch.frombuffer(bytearray(raw), dtype=torch.float32).clone()


def sureness(sound, words):
    import torchaudio
    from align import RATE as MATCH_RATE
    from align import align
    from make import silence

    padded = _cat([silence(0.2), sound, silence(0.2)])
    _, sure = align(torchaudio.functional.resample(padded, RATE, MATCH_RATE), [(0, words)])
    return sure[0] if sure else 0


def _cat(parts):
    import torch

    return torch.cat(parts)


def say(words, voice, step=0):
    """One line in one voice. A take that is too long, too short or unclear is made again."""
    import torch

    model, _ = _model()
    best = None
    for take in range(4):
        torch.manual_seed(zlib.crc32(f"{voice}{words}{take}".encode()))
        out, rate = model.generate_voice_clone(
            text=words, language="English", voice_clone_prompt=_like(voice),
            max_new_tokens=120 + 4 * len(words))
        assert rate == RATE
        sound = _trim(torch.from_numpy(out[0]).float())
        pace = len(sound) / RATE / (len(words) + 8)
        sure = sureness(sound, words) if len(sound) > RATE / 4 else 0
        # Letters take 0.05 to 0.1 of a second each in these voices.
        off = max(0.0, 0.035 - pace, pace - 0.13) * 20
        if best is None or sure - off > best[0]:
            best = (sure - off, sound)
        if best[0] > 0.72:
            break
    sound = best[1] * (0.09 / float(best[1].pow(2).mean().sqrt() + 1e-6))
    if step:
        up = 2 ** (step / 12)
        sound = filtered(sound, f"asetrate={round(RATE * up)},aresample={RATE},atempo={1 / up:.5f}")
    return sound.clamp(-0.97, 0.97), best[0]


def part(words, how):
    """A line as the cast list has it: "m2 -4 +a3 hall"."""
    voices, hall = [], False
    for bit in how.split():
        if bit == "hall":
            hall = True
        elif re.fullmatch(r"-?\d+", bit):
            voices[-1][1] = int(bit)
        else:
            voices.append([bit.lstrip("+"), 0])
    sound, sure = say(words, *voices[0])
    # Others join in a shout, but nobody reads a speech in chorus.
    if len(words) < 90:
        import torch

        for n, (voice, step) in enumerate(voices[1:], 1):
            other, _ = say(words, voice, step)
            pace = min(1.35, max(0.75, len(other) / len(sound)))
            other = filtered(other, f"atempo={pace:.4f}")
            late = round(0.055 * n * RATE)
            both = torch.zeros(max(len(sound), late + len(other)))
            both[:len(sound)] += sound
            both[late:late + len(other)] += 0.55 * other
            sound = both
        sound = sound * min(1, 0.95 / float(sound.abs().max()))
    if hall:
        sound = filtered(sound, "aecho=0.9:0.75:70|130|210:0.28|0.18|0.1,apad=pad_dur=0.3")
    return sound, sure


def chapter_sound(book, chapter, cast, n=1, of=1):
    """(sound at 24 kHz, timed verses), as make.spoken_chapter gives them, of
    the [n]th part of [of] of a chapter. Parts are laid end to end by joined()."""
    import torchaudio
    from align import RATE as MATCH_RATE
    from align import align
    from make import silence, title

    said = speakers(book.id, chapter)
    parts = []
    if n == 1:
        first, _ = say(for_speech(title(book, chapter)), cast["narrator"])
        parts = [silence(0.25), first, silence(0.7)]
    length = sum(map(len, parts))
    timed, before = [], None
    verses = book.chapters[chapter]
    for verse in verses[len(verses) * (n - 1) // of:len(verses) * n // of]:
        spans = said.get(int(re.match(r"\d*", verse.label)[0] or 0), [])
        lines = pieces(verse.text, spans)
        if not lines:
            continue
        if verse.heading and (timed or n > 1):
            parts.append(silence(0.45))
            length += len(parts[-1])
        sounds, sures = [], []
        for words, who in lines:
            if sounds:
                sounds.append(silence(0.16))
            how = cast["who"].get(who, cast["else"]) if who else cast["narrator"]
            sound, sure = part(words, how)
            sounds.append(sound)
            sures.append(round(sure, 2))
        sound = _cat(sounds)
        padded = _cat([silence(0.2), sound, silence(0.2)])
        matched, _ = align(torchaudio.functional.resample(padded, RATE, MATCH_RATE), [(verse.ord, verse.text)])
        shift = round((length / RATE - 0.2) * 100)
        for entry in matched:
            entry["s"] = max(0, entry["s"] + shift)
            entry["e"] = max(entry["s"], entry["e"] + shift)
        timed += matched
        # A little longer when someone else takes over.
        rest = silence(0.32 if lines[-1][1] == before else 0.45)
        before = lines[-1][1]
        parts += [sound, rest]
        length += len(sound) + len(rest)
        print(f"{book.code} {chapter}:{verse.label} {len(sound) / RATE:.1f}s {[w or '-' for _, w in lines]} {sures}", flush=True)
    return _cat(parts), timed


def joined(folder, book, chapter):
    """(ogg, timed verses) of a chapter from its files in [folder], or None if it is not all there."""
    whole = folder / f"{book}-{chapter}.json"
    if whole.exists():
        return whole.with_suffix(".ogg").read_bytes(), json.loads(whole.read_text())
    parts = {}
    for path in folder.glob(f"{book}-{chapter}_*.json"):
        n, of = map(int, path.stem.split("_")[1].split("-"))
        parts.setdefault(of, {})[n] = path
    for of, paths in parts.items():
        if len(paths) != of:
            continue
        raw, timed = b"", []
        for n in range(1, of + 1):
            shift = round(len(raw) / 2 / RATE * 100)
            for entry in json.loads(paths[n].read_text()):
                timed.append({**entry, "s": entry["s"] + shift, "e": entry["e"] + shift})
            raw += subprocess.run(["ffmpeg", "-v", "error", "-i", str(paths[n].with_suffix(".flac")), "-f", "s16le", "-ar", str(RATE), "-ac", "1", "pipe:1"],
                                  check=True, capture_output=True).stdout
        made = subprocess.run(["ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-c:a", "libopus", "-b:a", "40k", "-f", "ogg", "pipe:1"],
                              input=raw, check=True, capture_output=True).stdout
        return made, timed
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("what", choices=["plan", "make", "lines", "pack"])
    parser.add_argument("chosen", nargs="*")
    parser.add_argument("--book")
    parser.add_argument("--chapters")
    parser.add_argument("--file", type=Path)
    parser.add_argument("--part", default="1/1")
    parser.add_argument("--made", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--release")
    args = parser.parse_args()
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)

    if args.what == "plan":
        book = book_text.load()[args.chosen[0]]
        chosen = args.chosen[1].split(",") if len(args.chosen) > 1 and args.chosen[1] else map(str, sorted(book.chapters))
        # A dozen verses to a job: a machine may be taken away within the hour.
        jobs = []
        for chapter in chosen:
            if ":" in chapter:
                jobs.append(chapter)
                continue
            of = max(1, round(len(book.chapters[int(chapter)]) / 12))
            jobs += [f"{chapter}:{n}/{of}" for n in range(1, of + 1)]
        print("chapters=" + json.dumps(jobs))
    elif args.what == "make":
        from make import encode

        book = book_text.load()[args.book]
        cast = json.loads((HERE / f"{args.book}.json").read_text())
        for job in args.chapters.split(","):
            began = time.time()
            chapter, _, piece = job.partition(":")
            n, of = map(int, (piece or "1/1").split("/"))
            sound, timed = chapter_sound(book, int(chapter), cast, n, of)
            name = f"{args.book}-{chapter}_{n}-{of}"
            encode(sound, args.out / f"{name}.flac", ("-c:a", "flac", "-sample_fmt", "s16"))
            (args.out / f"{name}.json").write_text(json.dumps(timed))
            print(f"{args.book} {job}: {len(sound) / RATE:.0f}s of sound in {time.time() - began:.0f}s", flush=True)
    elif args.what == "lines":
        from make import encode

        # {name: [voice, words]}; every so many of them, so that jobs end together.
        lines = sorted(json.loads(args.file.read_text()).items(), key=lambda line: -len(line[1][1]))
        n, of = map(int, args.part.split("/"))
        for name, (how, words) in lines[n - 1::of]:
            sound, sure = part(for_speech(words), how)
            encode(sound, args.out / f"{name}.flac", ("-c:a", "flac", "-sample_fmt", "s16"))
            print(f"{name} {len(sound) / RATE:.1f}s {sure:.2f}", flush=True)
    else:
        import pack
        from make import assets, gh

        chapters = {c: joined(args.made, args.book, c) for c in book_text.load()[args.book].chapters}
        missing = {c for c, made in chapters.items() if not made}
        if missing:
            raise SystemExit(f"No sound for chapters {sorted(missing)}")
        paths = pack.write(args.out, args.book, chapters)
        if subprocess.run(["gh", "release", "view", args.release], capture_output=True).returncode:
            gh("release", "create", args.release, "--prerelease", "--latest=false", "--title", "Voice: The cast",
               "--notes", "Computer voice: a voice for everyone who speaks. The app downloads these files itself.")
        gh("release", "upload", args.release, *map(str, paths), "--clobber")
        with tempfile.TemporaryDirectory() as folder:
            gh("release", "download", args.release, "--dir", folder, "--pattern", "*.json", "--clobber")
            listings = {p.stem: p.read_text() for p in Path(folder).glob("*.json") if p.name != "index.json"}
        listing = args.out / "index.json"
        listing.write_text(pack.index(VOICE, listings))
        gh("release", "upload", args.release, str(listing), "--clobber")
        print(f"{len(chapters)} chapters of {args.book}, {paths[0].stat().st_size >> 20} MB; {len(assets(args.release))} files there")


if __name__ == "__main__":
    main()
