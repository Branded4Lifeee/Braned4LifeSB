"""The sound workshop of "Sight and sound": every sound goes in once, with a
place around the listener, and comes out as a plain stereo mix and one for
headphones.

Wind, water, thunder and harps are made from noise and waves. Violins, violas,
cellos and basses, crowds, weeping, sheep and lions are recordings (real/, see
real/README.md). Nothing here imitates people singing: the owner found the
made-up choir cheap. The headphone mix is third-order
ambisonics through measured ears (hrir.npz, from the omnitone package,
Apache License 2.0, and the SADIE measurements of the University of York).
"""

import fcntl
import functools
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

R = 48000
HERE = Path(__file__).parent
_ears = None
_LEFT_RIGHT = {1, 4, 5, 9, 10, 11}  # the parts that change sign from left to right
rng = np.random.default_rng(11)


def seed(n):
    global rng
    rng = np.random.default_rng(n)


def load(path, slower=1.0, low=70):
    """A spoken line, levelled by its loud parts, a little slower if asked."""
    sound, rate = soundfile.read(path)
    if slower != 1:
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-af", f"atempo={slower}", "-f", "f32le", "-ac", "1", "pipe:1"],
                             check=True, capture_output=True).stdout
        sound = np.frombuffer(raw, "f4").astype(float)
    return level(band(resample_poly(sound, R // rate, 1), low, None))


def band(x, low, high, order=2):
    if low and high:
        s = butter(order, [low, high], "band", fs=R, output="sos")
    else:
        s = butter(order, low or high, "high" if low else "low", fs=R, output="sos")
    return sosfilt(s, x)


def noise(n, low=None, high=None):
    x = rng.standard_normal(n)
    return unit(band(x, low, high)) if low or high else x


def unit(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9)


def level(x):
    loud = np.abs(x)
    return x / (np.sqrt(np.mean(x[loud > 0.05 * loud.max()] ** 2)) + 1e-9)


def sway(n, period, low, high):
    """A slow, uneven rise and fall."""
    points = rng.uniform(low, high, int(n / R / period) + 4)
    at = np.arange(n) / R / period
    i = at.astype(int)
    f = (1 - np.cos(np.pi * (at - i))) / 2
    return points[i] * (1 - f) + points[i + 1] * f


def curve(n, points):
    return np.interp(np.arange(n) / R, [p[0] for p in points], [p[1] for p in points])


def note(m):
    return 440 * 2 ** ((m - 69) / 12)


def pluck(m, seconds=2.6, bright=0.5):
    """A harp string."""
    n = int(seconds * R)
    t = np.arange(n) / R
    y = sum(np.sin(2 * np.pi * note(m) * h * (1 + 0.0002 * h * h) * t + h) * np.exp(-t * (1.2 + 0.55 * h))
            * bright ** (h - 1) * (1 if h % 5 else 0.3) for h in range(1, 13))
    return y * np.minimum(t / 0.004, 1) * np.minimum(1, (seconds - t) / 0.1)


def strings(notes, seconds, soft=1.8, edge=0.7):
    """A chord of string players that comes and goes softly; [edge] seconds each way."""
    t = np.arange(int(seconds * R)) / R
    # As loud as the made-up strings that the pages were first balanced with.
    y = _chord(tuple(notes), len(t)) * np.sqrt(1.2 * len(notes)) * (1.8 / soft)
    return y * np.minimum(1, t / edge) * np.minimum(1, (seconds - t) / edge)


@functools.cache
def real(name):
    return soundfile.read(HERE / "real" / f"{name}.ogg")[0]


def cut(name, start, seconds, edge=0.15):
    """A piece of a recording, brought to one loudness, with soft edges; it goes round if it is too short."""
    whole, n = real(name), int(seconds * R)
    i = int(start * R) % len(whole)
    x = _held(whole[i:] if len(whole) - i > R else whole, n, 0.0)
    ramp = np.minimum(1, np.arange(n) / R / edge)
    return unit(x) * ramp * ramp[::-1]


def _held(x, n, bow=1.0):
    """A sound held for [n] samples: past its end it goes back to [bow] seconds in, one laid over the other."""
    over = min(int(0.7 * R), len(x) // 3)
    fade = np.sqrt(np.linspace(0, 1, over))
    out = x
    while len(out) < n:
        again = x[int(bow * R):]
        out = np.concatenate([out[:-over], out[-over:] * fade[::-1] + again[:over] * fade, again[over:]])
    return out[:n]


@functools.cache
def _bowed():
    return {(p.stem.split("-")[0], int(p.stem.split("-")[1])) for p in (HERE / "real").glob("*-[0-9]*.ogg")}


def players(notes, seconds, solo=False):
    """String players who strike a chord and let it die away."""
    n = int(seconds * R)
    y = _chord(tuple(notes), n, solo)
    t = np.arange(n) / R
    return y * np.minimum(1, t / 0.12) * np.minimum(1, (seconds - t) / min(2.5, seconds / 2)) * np.interp(t, [0, 1, seconds], [1, 0.85, 0.55])


def _chord(notes, n, solo=False):
    """Very high notes are played an octave lower, where strings are warm."""
    y = np.zeros(n)
    for m in notes:
        while m > 74:
            m -= 12
        for k, group in enumerate(("cello",) if solo else ("bass", "cello") if m < 46 else ("cello", "viola") if m < 60 else ("viola", "violin")):
            at = min((p for g, p in _bowed() if g == group), key=lambda p: abs(p - m))
            x = real(f"{group}-{at}")
            step = 2 ** ((m - at) / 12)
            x = np.interp(np.arange(0, len(x) - 1, step), np.arange(len(x)), x)
            y += unit(_held(x, n)) * (0.7 if k else 1) * (1 if m < 60 else 0.75)
    return unit(y)


def boom(seconds=6, low=25, high=160, fall=1.3):
    n = int(seconds * R)
    t = np.arange(n) / R
    return noise(n, low, high) * np.exp(-t / fall) * np.minimum(t / 0.02, 1)


def horn(m, seconds):
    """A ram's horn: rough, and a little under its note at first."""
    n = int(seconds * R)
    t = np.arange(n) / R
    bend = 1 - 0.06 * np.exp(-t / 0.12) + 0.004 * np.sin(2 * np.pi * 5.5 * t)
    turn = 2 * np.pi * np.cumsum(note(m) * bend) / R
    y = sum(np.sin(h * turn + h) / h ** 0.9 for h in range(1, 14)) + 0.12 * noise(n, 300, 3000)
    return unit(band(y, 180, 3200)) * np.minimum(1, t / 0.09) * np.minimum(1, (seconds - t) / 0.35)


def _around(az, el):
    x, y, z, s = np.cos(az) * np.cos(el), np.sin(az) * np.cos(el), np.sin(el) + 0 * az, np.sqrt
    return [1 + 0 * x, y, z, x, s(3) * x * y, s(3) * y * z, (3 * z * z - 1) / 2, s(3) * x * z, s(3) / 2 * (x * x - y * y),
            s(5 / 8) * y * (3 * x * x - y * y), s(15) * x * y * z, s(3 / 8) * y * (5 * z * z - 1), z * (5 * z * z - 3) / 2,
            s(3 / 8) * x * (5 * z * z - 1), s(15) / 2 * z * (x * x - y * y), s(5 / 8) * x * (x * x - 3 * y * y)]


class Mix:
    """`plain` for the stereo mix alone, which is quicker."""

    def __init__(self, seconds, plain=False):
        self.n = int(seconds * R)
        self.plain = plain
        self.stereo = np.zeros((self.n, 2))
        self.near = np.zeros((self.n, 2))
        self.room = np.zeros(self.n)
        self.voice = np.zeros(self.n)
        self.field = None if plain else np.zeros((self.n, 16), "f4")

    def put(self, x, at, loud=1.0, az=0.0, el=0.0, room=0.0, close=False, voice=False):
        """az and el in degrees, left is +; a number, or (from, to)."""
        i = max(0, int(at * R))
        m = min(len(x), self.n - i)
        if m <= 0:
            return
        x = x[:m] * loud
        turn = lambda a: np.radians(np.linspace(a[0], a[1], m)) if isinstance(a, tuple) else np.radians(a)
        a, e = turn(az), turn(el)
        left = (1 + np.sin(a) * np.cos(e) * 0.8) / 2
        self.stereo[i:i + m] += np.stack([x * np.sqrt(left), x * np.sqrt(1 - left)], 1)
        if not self.plain:
            if close:
                self.near[i:i + m] += x[:, None] * 0.707
            else:
                for k, part in enumerate(_around(a, e)):
                    self.field[i:i + m, k] += x * part
        self.room[i:i + m] += x * room
        if voice:
            self.voice[i:i + m] += np.abs(x)

    def out(self, seconds=1.4, high=4500):
        """(stereo, headphones or None)"""
        global _ears
        n = int(seconds * R)
        fall = np.exp(-6 * np.arange(n) / n)
        walls = [(lambda h: h / np.sqrt((h ** 2).sum()))(band(rng.standard_normal(n), 150, high) * fall) for _ in range(6)]
        far = np.stack([fftconvolve(self.room, h)[:self.n] for h in walls[:2]], 1)
        if self.plain:
            return self.stereo + far, None
        if _ears is None:
            _ears = np.load(HERE / "hrir.npz")["h"]

        def heard(field):
            parts = [fftconvolve(field[:, k], _ears[:, k])[:self.n] for k in range(16)]
            return np.stack([sum(parts), sum(-p if k in _LEFT_RIGHT else p for k, p in enumerate(parts))], 1)

        head = heard(self.field)
        head *= np.sqrt(np.mean(self.stereo ** 2) / (np.mean((head + self.near) ** 2) + 1e-12))
        # The room comes from four sides, as walls do.
        room = np.zeros((self.n, 16), "f4")
        for angle, h in zip((35, -35, 110, -110), walls[2:]):
            back = fftconvolve(self.room, h)[:self.n]
            for k, part in enumerate(_around(np.radians(angle), 0.0)):
                room[:, k] += back * part
        room = heard(room)
        room *= np.sqrt(np.mean(far ** 2) / (np.mean(room ** 2) + 1e-12))
        return self.stereo + far, head + self.near + room


def under(mix, bed, deep=0.42, most=0.34):
    """Lays the [bed] under the voices of [mix], quieter while someone speaks:
    where words are heard, it is at most [most] as loud as they are."""
    w = int(0.25 * R)
    ease = np.hanning(w) / np.hanning(w).sum()
    talk = fftconvolve(mix.voice, ease, "same")
    duck = 1 - deep * np.clip(talk / 0.06, 0, 1)
    # Loudness where speech is told apart, over a little more than a word.
    speech = butter(2, (300, 4000), "band", fs=R, output="sos")
    long = np.hanning(3 * w) / np.hanning(3 * w).sum()
    level = lambda x: np.sqrt(np.maximum(fftconvolve(sosfilt(speech, x) ** 2, long, "same"), 1e-12))
    said, heard = level(mix.stereo.mean(1)), level(bed.stereo.mean(1))
    talking = said > 0.12 * said.max()
    # A blast between two lines may be louder than the voice, but not hurt.
    limit = np.where(talking, most * said / heard, 1.7 * np.median(said[talking]) / heard)
    duck = np.minimum(duck, fftconvolve(np.clip(limit, 0.12, 1), ease, "same"))
    for name in ("stereo", "near", "field"):
        got = getattr(bed, name)
        if got is not None:
            setattr(mix, name, getattr(mix, name) + got * duck[:, None])
    mix.room += bed.room * duck


def save(sound, path, fade=3.0, drive=1.3, rate="96k"):
    n = len(sound)
    sound = sound * np.minimum(1, (n - np.arange(n)) / R / fade)[:, None]
    sound = sound / np.abs(sound).max() * 1.15
    sound = np.tanh(sound * drive) / np.tanh(drive * 1.15) * 0.92
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "f32le", "-ar", str(R), "-ac", str(sound.shape[1]), "-i", "pipe:0",
                    "-c:a", "libmp3lame", "-b:a", rate, str(path)], input=sound.astype("f4").tobytes(), check=True)


def write_json(path, data):
    Path(path).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


def add_json(path, made, order):
    """Puts what was [made], by its id, into the list at [path], in [order]. Several of these can run at once."""
    path = Path(path)
    with open(tempfile.gettempdir() + f"/{path.name}.lock", "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        old = {x["id"]: x for x in json.loads(path.read_text())} if path.exists() else {}
        old.update(made)
        write_json(path, [old[name] for name in order if name in old])
