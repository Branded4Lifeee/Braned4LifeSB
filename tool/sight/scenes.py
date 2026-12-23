"""Ten scenes to hear with headphones, with everyone and everything in its
place around the listener.

    python scenes.py <folder of spoken lines> <folder for the sound> [scene ...]

Reads scenes.txt; writes scene-<id>.mp3 (for loudspeakers), scene-<id>-h.mp3
(for headphones) and web/src/rooms/content/scenes3d.json.
Degrees are to the left of straight ahead; minus is to the right.
"""

import sys
from pathlib import Path

import numpy as np

import mix as m
from lines import book_text, groups, scene_pieces
from mix import R, Mix, band, boom, choir, curve, horn, noise, save, sway, unit
from words import times

OUT = Path(__file__).parents[2] / "web/src/rooms/content/scenes3d.json"
# Where people stand, and how much of the room is heard with them. More than 0.25 drowns the words.
PLACE = {
    "sea": {"Egyptians": (150, 0.12), "God": (0, 0.14)},
    "jericho": {"Joshua": (35, 0.12)},
    "carmel": {"Elijah": (0, 0.1), "People": (170, 0.14)},
    "furnace": {"Nebuchadnezzar": (-40, 0.08), "Advisers to king": (110, 0.08)},
    "lions": {"Darius": (0, 0.16), "Daniel": (15, 0.24)},
    "shepherds": {"Angel": (0, 0.1), "Great company of heavenly host": (0, 0.18), "Shepherds outside Bethlehem": (-70, 0.08)},
    "storm": {"Jesus": (0, 0.2), "Disciples": (100, 0.12)},
    "garden": {"Angels in white": (30, 0.1), "Mary Magdalene": (-25, 0.08), "Jesus": (150, 0.1)},
    "pentecost": {},
    "prison": {"Paul": (60, 0.3), "Jailer in Philippi": (-50, 0.22)},
}
UP = {"God": 50, "Angel": 40, "Great company of heavenly host": 45, "Darius": 55}
# Longer silences before a line, for what happens there.
WAIT = {("sea", 2): 3.4, ("sea", 11): 1.6, ("jericho", 2): 3.0, ("jericho", 4): 2.6, ("carmel", 4): 2.2, ("carmel", 5): 3.8, ("furnace", 2): 1.6,
        ("furnace", 6): 3.4, ("lions", 4): 3.6, ("lions", 5): 2.4, ("lions", 8): 2.6, ("shepherds", 2): 2.6, ("shepherds", 8): 1.6, ("shepherds", 9): 6.0,
        ("storm", 4): 3.8, ("storm", 5): 2.4, ("storm", 7): 1.2, ("storm", 11): 2.6, ("storm", 12): 3.0, ("storm", 15): 1.8, ("garden", 8): 1.6,
        ("garden", 9): 1.4, ("garden", 15): 1.8, ("garden", 16): 1.6, ("pentecost", 2): 1.6, ("pentecost", 3): 4.2, ("pentecost", 4): 2.4,
        ("pentecost", 5): 1.4, ("prison", 2): 2.4, ("prison", 3): 5.0, ("prison", 6): 1.4}
FIRST = {"shepherds": 3.4, "storm": 2.6, "garden": 3.6, "prison": 4.4, "sea": 3.0, "lions": 2.2, "jericho": 3.0}
RINGS = {"furnace": 0.16, "lions": 0.2, "prison": 0.25, "pentecost": 0.18}  # rooms of stone


def wind(b, points, loud, high=20):
    n = b.n
    for az in (20, 80, 150, -150, -80, -20):
        y = sum(noise(n, lo, hi) * g * sway(n, p, 0.2, 1.3) for lo, hi, g, p in ((70, 220, 0.9, 2.6), (220, 500, 0.7, 1.7), (500, 1100, 0.34, 1.1), (1100, 2800, 0.14, 0.8)))
        y += noise(n, 400 + abs(az), 420 + abs(az) * 1.05) * 0.2 * sway(n, 1.5, -0.6, 1).clip(0)
        b.put(unit(y) * curve(n, points) * loud, 0, az=az, el=high)


def bed_of(b, low, high, points, loud, az=0.0, el=0.0, period=1.5, least=0.4):
    b.put(noise(b.n, low, high) * sway(b.n, period, least, 1.2) * curve(b.n, points) * loud, 0, az=az, el=el)


def breaker(b, at, loud, side=1):
    """A wave that breaks on one side and washes over to the other."""
    n = int(4.5 * R)
    t = np.arange(n) / R
    y = noise(n, 40, 350) * 1.2 * np.exp(-t / 0.9) + noise(n, 350, 2500) * 0.8 * np.exp(-t / 1.1) + noise(n, 2500, 9000) * 0.35 * np.exp(-t / 1.6)
    b.put(y * np.minimum(t / 0.35, 1) ** 2, at, loud, az=(side * 100, -side * 70), el=(0, 25))


def lap(b, at, loud):
    n = int(3.2 * R)
    b.put(noise(n, 250, 1500) * np.sin(np.pi * np.linspace(0, 1, n)) ** 2, at, loud, az=float(m.rng.choice([-95, -50, 50, 95])), el=-15)


def thunder(b, at, loud, a=60.0, z=-60.0):
    n = int(6 * R)
    t = np.arange(n) / R
    y = noise(n, 25, 160) * np.exp(-t / 1.8) * sway(n, 0.22, 0.2, 1.6) + noise(n, 160, 1200) * 0.4 * np.exp(-t / 0.7) * sway(n, 0.09, 0.1, 1.5)
    b.put(y * np.minimum(t / 0.04, 1), at, loud, az=(a, z), el=(60, 45), room=0.2)


def crowd(b, at, seconds, loud, places=(-120, -40, 40, 120), high=2400):
    """Many people calling at once, too many to make out."""
    n = int(seconds * R)
    for az in places:
        y = sum(band(noise(n, f * 0.8, f * 1.25), 150, high) * sway(n, 0.17, 0.0, 1.3) / k for k, f in enumerate((330, 620, 1150, 1900), 1))
        b.put(unit(y) * curve(n, [(0, 0), (min(0.7, seconds / 4), 1), (seconds * 0.6, 0.8), (seconds, 0)]), at, loud, az=az, room=0.4)


def feet(b, a, z, loud, step=0.6, heavy=False):
    at = a
    while at < z:
        far = (at - a) / max(1, z - a)
        for _ in range(3):
            az = float(m.rng.uniform(60, 120) - 180 * far)
            b.put(boom(0.4, 60 if heavy else 180, 420 if heavy else 2200, 0.05), at + float(m.rng.uniform(0, 0.07)), loud * float(m.rng.uniform(0.6, 1.1)), az=az, el=-25)
        at += step


def crackle(b, points, loud, az=0.0, el=0.0, many=30):
    n = b.n
    hits = np.zeros(n)
    at = m.rng.integers(0, n, int(n / R * many))
    hits[at] = m.rng.exponential(1, len(at))
    hits = band(np.convolve(hits, np.exp(-np.arange(240) / 40), "same"), 900, 7500)
    b.put(unit(hits) * curve(n, points) * loud, 0, az=az, el=el)
    b.put(noise(n, 60, 800) * sway(n, 0.25, 0.5, 1.2) * curve(n, points) * loud * 0.9, 0, az=az, el=el)


def growl(b, at, seconds, loud, az, root=52.0):
    n = int(seconds * R)
    t = np.arange(n) / R
    turn = 2 * np.pi * np.cumsum(root * (1 + 0.12 * np.sin(np.pi * t / seconds)) * (1 + 0.03 * band(m.rng.standard_normal(n), None, 9) * 40)) / R
    y = sum(np.sin(h * turn + h * h) / h ** 0.7 for h in range(1, 26)) + 0.8 * noise(n, 120, 900)
    y = band(y * (0.55 + 0.45 * np.sin(turn / 2)), 70, 1400)
    b.put(unit(y) * np.sin(np.pi * t / seconds) ** 0.7, at, loud, az=az, el=-10, room=0.45)


def bird(b, at, loud, az, base=3200.0):
    for k in range(int(m.rng.integers(2, 6))):
        n = int(R * float(m.rng.uniform(0.06, 0.15)))
        t = np.linspace(0, 1, n)
        f = base * (1 + 0.25 * np.sin(np.pi * t * float(m.rng.uniform(0.7, 2.2))) + float(m.rng.uniform(-0.1, 0.1)))
        b.put(np.sin(2 * np.pi * np.cumsum(f) / R) * np.sin(np.pi * t) ** 2, at + k * 0.17, loud, az=az, el=35, room=0.12)


def cricket(b, points, loud, az, f=4300.0):
    n = b.n
    t = np.arange(n) / R
    chirp = (np.sin(2 * np.pi * 17 * t) > 0.1) * (np.mod(t + az / 100, 0.9) < 0.42)
    b.put(np.sin(2 * np.pi * f * t) * band(chirp.astype(float), None, 90) * curve(n, points), 0, loud, az=az, el=-20)


def sheep(b, at, loud, az):
    n = int(R * 0.8)
    t = np.arange(n) / R
    turn = 2 * np.pi * np.cumsum(330 * (1 + 0.05 * np.sin(2 * np.pi * 8 * t)) * np.linspace(1.05, 0.9, n)) / R
    y = band(sum(np.sin(h * turn) / h ** 0.6 for h in range(1, 14)), 500, 2600) * (0.6 + 0.4 * np.sin(2 * np.pi * 8 * t))
    b.put(unit(y) * np.sin(np.pi * t / 0.8) ** 0.6, at, loud, az=az, el=-8, room=0.2)


def chain(b, at, loud, az):
    for k in range(9):
        f = float(m.rng.uniform(1800, 5200))
        n = int(0.22 * R)
        t = np.arange(n) / R
        b.put((np.sin(2 * np.pi * f * t) + np.sin(2 * np.pi * f * 1.51 * t)) * np.exp(-t / 0.05), at + k * float(m.rng.uniform(0.03, 0.09)), loud, az=az, el=-20, room=0.4)


def grind(b, at, seconds, loud, a, z):
    """A great stone being rolled."""
    n = int(seconds * R)
    b.put(noise(n, 45, 420) * sway(n, 0.12, 0.3, 1.4) * curve(n, [(0, 0), (0.4, 1), (seconds - 0.5, 0.9), (seconds, 0)]), at, loud, az=(a, z), room=0.35)
    b.put(boom(3, 30, 200, 0.6), at + seconds - 0.4, loud * 1.6, az=z, room=0.4)


def water(b, n, points, loud):
    bed_of(b, 40, 300, points, loud, period=2.2, least=0.3)
    for az in (-90, 90):
        bed_of(b, 300, 2200, points, loud * 0.4, az=az, period=1.7, least=0.1)


def drops(b, a, z, loud):
    at = a
    while at < z:
        n = int(0.12 * R)
        t = np.arange(n) / R
        b.put(np.sin(2 * np.pi * (900 + 900 * t / 0.12) * t) * np.exp(-t / 0.03), at, loud, az=float(m.rng.uniform(-160, 160)), el=20, room=1.2)
        at += float(m.rng.uniform(1.2, 3.4))


def around(name, b, on, off, end):
    """Everything in a scene but the people who speak. on[k] and off[k] are when line k starts and ends."""
    n = b.n
    rand = lambda lo, hi: float(m.rng.uniform(lo, hi))
    if name == "sea":
        wind(b, [(0, 0.3), (on[1], 0.6), (off[1] - 2, 1.2), (on[2] - 0.5, 0.35), (on[11], 0.4), (end, 0)], 0.036)
        # A wall of water on each side, from the moment they walk through.
        for az in (85, -85):
            bed_of(b, 50, 900, [(0, 0.15), (off[1] - 1.5, 0.3), (on[2] - 1.5, 1), (on[11], 1), (off[11] - 1, 1.4), (end - 3, 0.2), (end, 0)], 0.05, az=az, el=20, period=0.6, least=0.6)
            bed_of(b, 900, 6000, [(0, 0), (on[2] - 1.5, 0.8), (on[11], 0.9), (off[11] - 1, 1.2), (end - 2, 0), (end, 0)], 0.014, az=az, el=35, period=0.4, least=0.5)
        b.put(boom(5, 25, 200, 1.4), off[1] + 0.2, 0.3)
        feet(b, on[2] - 0.6, off[2] + 0.4, 0.03, 0.3)
        for k in np.arange(on[3], on[9], 0.21):  # horses and wheels, behind
            b.put(boom(0.3, 60, 700, 0.05), k + rand(0, 0.06), 0.07 * min(1, (k - on[3]) / 3 + 0.2), az=rand(140, 220), el=-20, room=0.1)
        thunder(b, on[4] - 0.6, 0.2)
        thunder(b, on[10] - 0.8, 0.2, -60, 40)
        for k, side in enumerate((1, -1, 1, -1, 1)):
            breaker(b, on[11] + 1.6 + k * 1.1, 0.13, side)
        b.put(boom(7, 25, 260, 2), off[11] - 2.0, 0.34)
        for _ in range(4):
            lap(b, off[11] + rand(1.5, 4.5), 0.02)
    elif name == "jericho":
        feet(b, 0.3, on[2] - 1.2, 0.055, 0.56, heavy=True)
        feet(b, 0.5, on[2] - 1.2, 0.03, 0.56)
        wind(b, [(0, 0.2), (end, 0.15)], 0.012)
        for k, az in enumerate((120, 70, 20, -30, -80, -130, 180)):
            b.put(horn(50 + (7 if k % 3 == 0 else 0), 3.0), on[2] - 2.6 + k * 0.05, 0.03, az=az, room=0.4)
            b.put(horn(50 + (7 if k % 2 else 0), 4.2), on[4] - 1.2 + k * 0.07, 0.034, az=az, room=0.4)
        crowd(b, off[3] + 0.1, 3.4, 0.05, (-150, -90, -30, 30, 90, 150))
        crowd(b, on[4] + 1.4, off[4] - on[4], 0.032, (-150, -90, -30, 30, 90, 150))
        fall = off[4] - 4.0
        b.put(boom(8, 24, 200, 2.2), fall, 0.42)
        for _ in range(90):
            b.put(boom(0.7, 50, rand(300, 2200), 0.09), fall + float(m.rng.exponential(1.4)), rand(0.03, 0.12), az=rand(-80, 80), el=rand(-10, 60), room=0.25)
        feet(b, off[4] - 0.6, end - 1.5, 0.04, 0.17)
    elif name == "carmel":
        wind(b, [(0, 0.5), (on[4] - 1.4, 0.4), (on[4] - 0.4, 0), (on[6], 0.1), (end, 0.2)], 0.024)
        crowd(b, 0.2, on[1] + 2.5, 0.010)
        b.put(boom(7, 25, 220, 2), on[4] - 1.5, 0.4, el=80)
        crash = int(2.4 * R)
        b.put(noise(crash, 300, 9000) * np.exp(-np.arange(crash) / R / 0.5), on[4] - 1.5, 0.16, el=(85, 0), room=0.4)
        crackle(b, [(0, 0), (on[4] - 1.4, 0), (on[4] - 1.0, 1.2), (off[4], 1), (off[4] + 2.5, 0.35), (end, 0.2)], 0.05, el=10, many=44)
        hiss = int(3 * R)
        b.put(noise(hiss, 3000, 11000) * curve(hiss, [(0, 0), (0.3, 1), (3, 0)]), off[4] - 0.9, 0.03, el=-10, room=0.3)  # the water in the trench
        crowd(b, off[4] + 0.5, 3.6, 0.028, (110, 150, 200, 250))
        crowd(b, off[6] - 0.8, 4.5, 0.035, (90, 130, 180, 230, 270))
        thunder(b, on[4] + 0.6, 0.18)
    elif name == "furnace":
        crackle(b, [(0, 0.35), (off[1], 0.5), (on[2], 0.9), (off[4], 1.1), (off[5], 1.3), (on[6] - 1, 0.55), (end, 0.4)], 0.045, az=0, many=36)
        bed_of(b, 30, 240, [(0, 0.4), (off[5], 1.1), (on[6], 0.6), (end, 0.3)], 0.05, period=0.5)
        for k in (on[2] + 1, on[3] + 1.5, off[3] - 0.4):
            chain(b, k, 0.010, -70)
        for k in np.arange(0.5, off[1], 1.35):  # bellows
            p = int(1.1 * R)
            b.put(noise(p, 200, 2400) * np.sin(np.pi * np.linspace(0, 1, p)) ** 2, k, 0.028, az=65, room=0.2)
        b.put(boom(4, 30, 260, 0.9), off[5] - 0.2, 0.26)
        whoosh = int(2.2 * R)
        b.put(noise(whoosh, 150, 3500) * np.exp(-np.arange(whoosh) / R / 0.6), off[5] - 0.2, 0.10, room=0.3)
        b.put(choir((57, 64, 69), max(3, end - on[10] - 1)), on[10] + 0.6, 0.011, room=0.8)
        feet(b, on[12] + 0.4, end - 1, 0.010, 0.75)
    elif name == "lions":
        drops(b, 0.4, end - 1, 0.011)
        bed_of(b, 40, 160, [(0, 0.4), (end, 0.4)], 0.012)
        grind(b, on[3] - 0.6, min(5.0, off[3] - on[3]), 0.09, 60, 0)
        for k, az, s in ((off[1] - 2.0, 120, 2.6), (on[4] - 3.2, -140, 3.0), (on[4] + 1.2, 90, 2.4), (off[4] - 1.8, 170, 2.8), (off[4] + 0.2, -80, 2.2), (off[7] + 0.4, 130, 1.6)):
            growl(b, k, s, 0.055, az, rand(46, 58))
        for k in np.arange(on[4], on[5], 1.6):  # breathing in the dark
            p = int(1.2 * R)
            b.put(noise(p, 150, 900) * np.sin(np.pi * np.linspace(0, 1, p)) ** 2, k, 0.018, az=-150 + 60 * np.sin(k), el=-15)
        feet(b, on[5] + 0.4, on[6], 0.025, 0.3)
        for k in np.arange(on[5] - 1.4, on[6] + 1, 0.8):
            bird(b, k + rand(0, 0.5), 0.006, rand(-90, 90))
        b.put(choir((50, 57, 62, 66), end - on[9] + 0.5), on[9] - 0.5, 0.010, room=0.9)
    elif name == "shepherds":
        for az, f in ((120, 4300), (-100, 4650), (40, 3900)):
            cricket(b, [(0, 1), (on[2] - 0.6, 1), (on[2], 0), (off[8] + 5, 0), (on[9] + 1, 0.7), (end, 0.8)], 0.0045, az, f)
        crackle(b, [(0, 1), (end, 0.8)], 0.010, az=-60, el=-15, many=9)
        for k in (0.8, 2.6, off[1] - 1.2, off[1] + 0.5, on[9] + 0.8, off[10] + 0.8):
            sheep(b, k, 0.012, rand(-150, 150))
        glow = int(4 * R)
        b.put(noise(glow, 700, 9000) * np.linspace(0, 1, glow) ** 3 * np.minimum(1, np.arange(glow)[::-1] / R / 0.8), on[2] - 2.2, 0.04, el=80, room=0.6)
        b.put(choir((50, 57, 62, 66), off[7] - on[2] + 1), on[2] - 0.4, 0.016, el=60, room=0.9)
        for k, (notes, az) in enumerate((((50, 57, 62), 90), ((66, 69, 74), 30), ((62, 69, 78), -30), ((57, 66, 74), -90), ((74, 78, 81), 180))):
            b.put(choir(notes, off[8] - on[7] + 6), on[7] + 0.5 + k * 0.3, 0.026, az=az, el=50, room=0.8)
        b.put(boom(5, 30, 160, 1.5), on[2] - 0.3, 0.12)
    elif name == "storm":
        still, calm = on[8] + 0.2, off[10] + 0.5
        points = [(0, 0), (on[4] - 3.6, 0.05), (on[4] - 0.4, 0.6), (on[4] + 2, 1), (off[5], 0.9), (on[6], 0.7), (on[7], 1.1), (still, 1.1), (calm, 0.12), (calm + 2, 0), (end, 0)]
        wind(b, points, 0.036)
        bed_of(b, 35, 200, points, 0.05, period=1.9)
        k, side = on[4] - 2, 1
        while k < still - 0.4:
            breaker(b, k, 0.09 * float(np.interp(k, [on[4] - 2, on[4] + 2, still], [0.4, 1, 1.2])), side)
            side = -side
            k += rand(1.8, 2.9)
        for k, a, z in ((on[4] - 2.6, 60, -60), (off[4] + 0.3, -90, 60), (on[7] - 0.6, 120, -20)):
            thunder(b, k, 0.18, a, z)
        for k in np.arange(0.3, on[4] - 3, 1.9):
            lap(b, k + rand(0, 0.5), 0.022)
        for k in np.arange(calm + 0.8, end - 3, 2.0):
            lap(b, k + rand(0, 0.6), 0.022)
    elif name == "garden":
        for k in np.arange(0.3, end - 1, 1.7):
            if rand(0, 1) < 0.75:
                bird(b, k + rand(0, 1), 0.0065, rand(-160, 160), rand(2600, 4200))
        bed_of(b, 300, 2600, [(0, 0.6), (end, 0.6)], 0.004, az=80, el=20, period=2.4, least=0.0)
        for k in (0.6, 2.4, off[1] - 1.4):  # weeping, close and a little to the right
            for j in range(3):
                p = int(0.3 * R)
                b.put(noise(p, 500, 2600) * np.sin(np.pi * np.linspace(0, 1, p)) ** 2, k + j * 0.36, 0.010, az=-25)
        b.put(choir((62, 69), 4), on[2] + 1.2, 0.007, room=0.9)
        for k in np.arange(on[8] + 0.5, off[8] - 0.6, 0.62):  # steps on the path, behind
            b.put(boom(0.3, 300, 2600, 0.05), k, 0.022, az=165, el=-25)
        b.put(choir((50, 57, 62, 66, 69), end - off[15]), off[15] + 0.2, 0.024, room=0.8)
    elif name == "pentecost":
        crowd(b, 0.1, on[2] - 0.8, 0.007, high=1500)
        points = [(0, 0), (on[2] - 1.4, 0), (on[2] + 0.4, 0.5), (off[2], 1.3), (on[3] - 1.6, 1.4), (on[3] + 0.4, 0.4), (on[4] + 1, 0.15), (end, 0.05)]
        wind(b, points, 0.05, 45)
        bed_of(b, 30, 200, points, 0.04, el=60)
        for k in range(12):  # a flame over each of them, all the way round
            a = on[3] + 0.4 + k * 0.42
            crackle(b, [(0, 0), (a, 0), (a + 0.15, 1.6), (a + 0.8, 0.6), (off[4], 0.5), (on[5] + 1, 0), (end, 0)], 0.010, az=k * 30 - 165, el=30, many=14)
        crowd(b, on[4] + 1.6, off[4] - on[4] + 2.2, 0.016, (-150, -100, -50, 0, 50, 100, 150))
        crowd(b, on[5] + 0.8, end - on[5] - 2, 0.020, (-160, -120, -80, 80, 120, 160))
        b.put(choir((48, 55, 60, 64, 67), off[4] - on[4] + 3), on[4] - 0.4, 0.028, room=0.8)
    elif name == "prison":
        drops(b, 0.3, on[2] - 2.6, 0.012)
        # Two men singing low, on the other side of the wall.
        for k, (note, long) in enumerate(((50, 1.6), (53, 0.8), (55, 0.8), (57, 1.6), (55, 0.8), (53, 0.8), (52, 1.6), (50, 2.4))):
            at = 0.4 + sum((1.6, 0.8, 0.8, 1.6, 0.8, 0.8, 1.6, 2.4)[:k])
            for d, az in ((0, 60), (-5, 45)):
                b.put(band(choir((note + d,), long + 0.3), 90, 900), at, 0.022, az=az, room=0.7)
        shake = on[2] - 2.2
        quake = [(0, 0), (shake, 0), (shake + 0.5, 1.2), (off[2], 0.9), (off[2] + 2, 0), (end, 0)]
        for az in (0, 120, -120):
            b.put(noise(n, 22, 150) * sway(n, 0.13, 0.2, 1.5) * curve(n, quake), 0, 0.10, az=az, el=-30)
        b.put(boom(6, 24, 180, 1.8), shake + 0.2, 0.36)
        for _ in range(36):
            b.put(boom(0.5, 80, rand(500, 2600), 0.07), shake + 0.4 + float(m.rng.exponential(1.6)), rand(0.02, 0.07), az=rand(-170, 170), el=rand(0, 70), room=0.3)
        for k, az in enumerate((100, -100, 160, -40, 40, -160)):
            b.put(boom(1.4, 70, 900, 0.16), off[2] - 2.4 + k * 0.28, 0.13, az=az, room=0.6)
            chain(b, off[2] - 0.7 + k * 0.25, 0.014, az + 20)
        feet(b, on[6] + 0.5, on[6] + 3.2, 0.035, 0.24)
        crackle(b, [(0, 0), (on[6], 0), (on[6] + 1, 1), (end, 0.7)], 0.010, az=-50, many=10)
        b.put(choir((50, 57, 62, 66), end - on[10]), on[10] - 0.3, 0.013, room=0.8)


def main():
    lines, out = Path(sys.argv[1]), Path(sys.argv[2])
    chosen = sys.argv[3:]
    books = book_text.load()
    done = {}
    order = []
    for head, rows in groups("scenes.txt"):
        name, ref, title = head
        order.append(name)
        spoken = scene_pieces(head, rows, books)
        files = [lines / f"scene-{name}-{k}.flac" for k in range(1, len(spoken) + 1)]
        if (chosen and name not in chosen) or not all(f.exists() for f in files):
            continue
        m.seed(sum(map(ord, name)))
        at, before, made = FIRST.get(name, 1.4), None, []
        for k, ((verse, words, _, who), file) in enumerate(zip(spoken, files), 1):
            sound = m.load(file, 0.95 if who else 0.92, 70)
            if k > 1:
                at += WAIT.get((name, k), 0.35 if who != before else 0.7)
            starts = [round(at + a, 2) for a, _ in times(sound, words.split())]
            made.append((at, sound, who, {"v": verse, **({"who": who} if who else {}), "x": words, "at": round(at, 2), "w": starts}))
            at += len(sound) / R
            before = who
        end = at + 7
        voice, bed = Mix(end), Mix(end)
        stone = RINGS.get(name, 0.05)
        for start, sound, who, _ in made:
            if who:
                az, room = PLACE[name][who]
                voice.put(sound, start, 0.13, az=az, el=UP.get(who, 0) if name != "lions" or who == "Darius" else 0, room=room, voice=True)
            else:
                voice.put(sound, start, 0.105, close=True, room=stone / 2, voice=True)
        on = {k: x[0] for k, x in enumerate(made, 1)}
        off = {k: x[0] + len(x[1]) / R for k, x in enumerate(made, 1)}
        around(name, bed, on, off, end)
        m.under(voice, bed, 0.4, 0.2)
        plain, head_mix = voice.out(2.0 if stone > 0.1 else 1.4)
        save(plain, out / f"scene-{name}.mp3", rate="112k")
        save(head_mix, out / f"scene-{name}-h.mp3", rate="160k")
        done[name] = {"id": name, "ref": ref.split("-")[0].split(",")[0], "t": title, "end": round(end, 2), "lines": [x[3] for x in made]}
        print(name, round(end), flush=True)
    m.add_json(OUT, done, order)


if __name__ == "__main__":
    main()
