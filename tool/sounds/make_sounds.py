#!/usr/bin/env python3
"""Makes assets/sounds/*.mp3: the sounds under the reading, the ancient
instruments, the workout beats and the study music. Everything is worked out
here from noise and simple waves, so there are no recordings to credit.

    pip install numpy scipy soundfile        (and ffmpeg)
    python3 tool/sounds/make_sounds.py [--voices FOLDER] [name ...]

The two crowds are many computer voices laid over each other; without a folder
of short spoken clips (m*.wav murmuring, s*.wav shouting, 24 kHz) they are left
as they are.

A loop is written with a little of its end before it and of its start after it.
Players repeat the middle, LEAD seconds in and as long as sounds.json says, so
the padding an MP3 adds never leaves a gap.
"""
import glob
import json
import os
import subprocess
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

import hymns

R = 44100
LEAD = 0.25
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'sounds')
VOICES = None
rng = np.random.default_rng(7)


# ---- tools ----------------------------------------------------------------
def band(x, lo=None, hi=None, order=2):
    if lo and hi:
        s = butter(order, [lo, hi], 'band', fs=R, output='sos')
    elif lo:
        s = butter(order, lo, 'high', fs=R, output='sos')
    else:
        s = butter(order, hi, 'low', fs=R, output='sos')
    return sosfilt(s, x, axis=0)


def noise(n):
    return rng.standard_normal((n, 2))


def unit(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-9)


def drift(n, period, lo, hi):
    """Slow, smooth, random movement between two levels."""
    points = rng.uniform(lo, hi, int(n / R / period) + 4)
    u = np.arange(n) / R / period
    i = u.astype(int)
    f = (1 - np.cos(np.pi * (u - i))) / 2
    return (points[i] * (1 - f) + points[i + 1] * f)[:, None]


def pan(x, p):
    return x[:, None] * np.array([np.sqrt(1 - p), np.sqrt(p)])


def add(to, x, at, gain=1.0, wrap=False):
    i = int(at * R)
    if wrap:
        np.add.at(to, (np.arange(len(x)) + i) % len(to), x * gain)
        return
    m = min(len(x), len(to) - i)
    if m > 0:
        to[i:i + m] += x[:m] * gain


def room(x, seconds, hi, wet):
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    n = int(seconds * R)
    h = band(noise(n), 120, hi) * np.exp(-6 * np.arange(n) / n)[:, None]
    h /= np.sqrt((h ** 2).sum(0))
    y = np.stack([fftconvolve(x[:, c], h[:, c]) for c in (0, 1)], 1) * wet
    y[:len(x)] += x
    return y


def seamless(x, seconds):
    """Lays the end of [x] over its start, for a loop of that length."""
    n = int(seconds * R)
    over = len(x) - n
    f = np.linspace(0, 1, over)[:, None]
    y = x[:n].copy()
    y[:over] = x[:over] * np.sqrt(f) + x[n:] * np.sqrt(1 - f)
    return y


def around(x, n):
    """Folds what rings on past the end back onto the start."""
    y = x[:n].copy()
    rest = x[n:]
    while len(rest):
        y[:len(rest[:n])] += rest[:n]
        rest = rest[n:]
    return y


# ---- places and weather ---------------------------------------------------
def wind_noise(n, rough):
    y = 0
    for lo, hi, g, p in ((70, 220, 1, 2.6), (220, 500, .7, 1.7), (500, 1100, .32, 1.1), (1100, 2600, .12, .8)):
        y = y + unit(band(noise(n), lo, hi)) * g * drift(n, p, .25 if rough else .5, 1.25 if rough else 1)
    if rough:
        for f in (410, 560, 760):
            y = y + unit(band(noise(n), f * .975, f * 1.025)) * .2 * drift(n, 1.5, -.6, 1).clip(0)
    return y


def storm():
    n = int(23 * R)
    y = unit(wind_noise(n, True)) + unit(band(noise(n), 35, 240)) * .7 * drift(n, 1.9, .3, 1.2)
    return seamless(y, 20)


def wind():
    return seamless(wind_noise(int(23 * R), False), 20)


def waves():
    n = 22 * R
    y = band(noise(n), 40, 300) * .25
    x = 0.0
    while x < 21:
        m = int(4.5 * R)
        t = np.arange(m) / R
        rise = (np.minimum(t / .35, 1) ** 2)[:, None]
        crash = (unit(band(noise(m), 40, 350)) * 1.2 * np.exp(-t / .9)[:, None]
                 + unit(band(noise(m), 350, 2500)) * .8 * np.exp(-t / 1.1)[:, None]
                 + unit(band(noise(m), 2500, 9000)) * .35 * np.exp(-t / 1.6)[:, None])
        p = rng.uniform(.25, .75)
        add(y, crash * rise * np.array([np.sqrt(1 - p), np.sqrt(p)]) * 1.4, x, wrap=True)
        x += rng.uniform(1.9, 3.1)
    return y


def lapping():
    n = 20 * R
    y = band(noise(n), 100, 500) * .05
    x = 0.0
    while x < 19:
        m = int(3.2 * R)
        u = np.linspace(0, 1, m)
        add(y, unit(band(noise(m), 250, 1500)) * (np.sin(np.pi * u) ** 2)[:, None] * rng.uniform(.6, 1), x, wrap=True)
        x += rng.uniform(1.9, 2.7)
    return y


def drops(n, rate, lo, hi, shortest, longest, tail=2.6):
    y = np.zeros((n, 2))
    for _ in range(int(rate * n / R)):
        m = int(rng.uniform(shortest, longest) * R)
        s = rng.standard_normal(m) * np.exp(-5 * np.arange(m) / m)
        add(y, pan(s, rng.uniform(.1, .9)), rng.uniform(0, n / R), rng.pareto(tail) * .35, wrap=True)
    return band(np.clip(y, -3, 3), lo, hi)


def rain():
    n = 22 * R
    y = unit(band(noise(n), 900, 9000)) * .8 * drift(n, 3, .8, 1.1) + unit(band(noise(n), 200, 900)) * .35
    return seamless(y + unit(drops(n, 160, 1200, 8000, .002, .008)) * .5, 20)


def fire():
    n = 22 * R
    y = (unit(band(noise(n), 40, 420)) * drift(n, .16, .45, 1.3)
         + unit(band(noise(n), 420, 1800)) * .3 * drift(n, .1, .2, 1.3)
         + unit(drops(n, 38, 700, 9000, .002, .014)) * .55)
    return seamless(y, 20)


def river():
    n = 22 * R
    y = unit(band(noise(n), 300, 1400)) * drift(n, .5, .7, 1.1) + unit(band(noise(n), 1400, 6000)) * .35 * drift(n, .3, .6, 1.2)
    for _ in range(260):
        m = int(rng.uniform(.03, .09) * R)
        t = np.arange(m) / R
        f = rng.uniform(380, 1100)
        add(y, pan(np.sin(2 * np.pi * (f * t + f * 1.6 * t * t)) * np.hanning(m), rng.uniform(.15, .85)),
            rng.uniform(0, 21), rng.uniform(.2, .7))
    return seamless(y, 20)


def night():
    n = 20 * R
    y = band(noise(n), 100, 600) * .02
    for f, period, p, g in ((4300, .62, .25, 1), (4750, .8, .8, .7), (3900, 1.12, .55, .5)):
        for k in range(int(20 / period)):
            if rng.random() < .12:
                continue
            for pulse in range(3):
                m = int(.028 * R)
                add(y, pan(np.sin(2 * np.pi * f * np.arange(m) / R) * np.hanning(m), p), k * period + pulse * .045, .22 * g, wrap=True)
    return y


def birds():
    n = 20 * R
    y = wind_noise(n + 2 * R, False)
    y = unit(seamless(y, 20)) * .10
    for _ in range(26):
        at, base, p, g = rng.uniform(0, 20), rng.uniform(2300, 4600), rng.uniform(.1, .9), rng.uniform(.15, .6)
        for k in range(rng.integers(2, 7)):
            m = int(rng.uniform(.05, .13) * R)
            t = np.arange(m) / m
            f = base * (1 + rng.uniform(-.12, .12) + rng.uniform(-.25, .25) * t)
            add(y, pan(np.sin(2 * np.pi * np.cumsum(f) / R) * np.hanning(m), p), at + k * rng.uniform(.1, .17), g, wrap=True)
    return y


def rumble():
    n = int(18 * R)
    y = unit(band(noise(n), 22, 110)) * drift(n, .3, .4, 1.3) + unit(band(noise(n), 110, 500)) * .3 * drift(n, .12, 0, 1.2)
    return seamless(y, 16)


def march():
    n = 16 * R
    y = np.zeros((n, 2))
    for k in range(32):
        for _ in range(26):
            m = int(rng.uniform(.05, .12) * R)
            s = rng.standard_normal(m) * np.exp(-6 * np.arange(m) / m)
            add(y, pan(s, rng.uniform(.05, .95)), k * .5 + abs(rng.normal(0, .035)), rng.uniform(.2, 1), wrap=True)
    y = band(y, 60, 1400)
    return unit(y) + unit(drops(n, 9, 2500, 8000, .02, .06)) * .18


def drone():
    n = 20 * R
    t = np.arange(n) / R
    y = np.zeros((n, 2))
    # Whole turns in the loop, so it meets itself.
    for f, g in ((73.4, 1), (73.9, .8), (110, .7), (146.8, .5), (147.6, .4), (220.3, .25), (293.7, .12)):
        f = round(f * 20) / 20
        y += np.stack([np.sin(2 * np.pi * f * t + f), np.sin(2 * np.pi * f * t + 2.1 * f)], 1) * g
    return y


def heaven():
    n = 20 * R
    t = np.arange(n) / R
    y = np.zeros((n, 2))
    for f in (146.8, 220, 293.7, 370, 440, 587.3, 740, 880):
        for k in range(5):
            g = round(f * (1 + rng.uniform(-.004, .004)) * 20) / 20
            slow = .6 + .4 * np.sin(2 * np.pi * rng.integers(1, 4) * t / 20 + rng.uniform(0, 7))
            y += pan(np.sin(2 * np.pi * g * t + rng.uniform(0, 7)) * slow, rng.uniform(.1, .9)) * (200 / f) ** .7
    return y


def crowd(kind, n, spread, rates):
    import soundfile as sf
    y = np.zeros((n, 2))
    for path in sorted(glob.glob(os.path.join(VOICES, kind + '*.wav'))):
        a, _ = sf.read(path)
        a = resample_poly(a, 147, 80)
        for r in rates:
            r = r * rng.uniform(.95, 1.05)
            b = unit(np.interp(np.arange(0, len(a) - 1, r), np.arange(len(a)), a))
            # Half are turned round, so that no words can be made out.
            if rng.random() < .5:
                b = b[::-1]
            add(y, pan(b, rng.uniform(.05, .95)), rng.uniform(0, spread), rng.uniform(.35, 1), wrap=True)
    return unit(around(room(band(y, 160, 4200), 1.6, 3500, .8), n))


def murmur():
    return crowd('m', 20 * R, 20, (.86, .93, 1, 1.07, 1.14, .9, 1.1))


def shout():
    return crowd('s', 16 * R, 16, (.8, .84, .88, .92, .96, 1, 1.04, 1.08, 1.12, 1.16, .9, 1.02, .86, 1.1))


# ---- once, at a word ------------------------------------------------------
def fade(x, seconds=.4):
    m = int(seconds * R)
    x[-m:] *= np.linspace(1, 0, m)[:, None]
    return x


def thunder():
    n = 6 * R
    t = np.arange(n) / R
    y = (unit(band(noise(n), 25, 160)) * np.exp(-t / 1.8)[:, None] * drift(n, .22, .2, 1.6)
         + unit(band(noise(n), 160, 900)) * .45 * np.exp(-t / .6)[:, None] * drift(n, .09, .1, 1.5))
    return fade(y * np.minimum(t / .04, 1)[:, None])


def rush():
    """Fire or wind arriving all at once: loudest 1.5 seconds in."""
    n = int(4.5 * R)
    u = np.arange(n) / R
    low = np.where(u < 1.5, (u / 1.5) ** 3, np.exp(-(u - 1.5) / 1.1))
    high = np.where(u < 1.5, (u / 1.5) ** 4, np.exp(-(u - 1.5) / .5))
    return fade(unit(band(noise(n), 60, 900)) * low[:, None] + unit(band(noise(n), 900, 6000)) * .45 * high[:, None])


def stone():
    n = int(3.6 * R)
    t = np.arange(n) / R
    grind = unit(band(noise(n), 60, 420)) * (np.minimum(t / .4, 1) * (t < 2.9))[:, None] * drift(n, .09, .3, 1.3)
    m = int(.7 * R)
    thud = np.sin(2 * np.pi * 52 * np.arange(m) / R) * np.exp(-np.arange(m) / R / .16)
    add(grind, pan(thud, .5), 2.85, 5)
    return fade(room(band(grind, 35, 2500), 1.2, 2000, .5))


def splash():
    n = int(2.4 * R)
    t = np.arange(n) / R
    y = unit(band(noise(n), 200, 5000)) * (np.minimum(t / .02, 1) * np.exp(-t / .45))[:, None]
    return fade(y + unit(drops(n, 60, 900, 6000, .01, .03)) * .3 * np.exp(-t / .8)[:, None])


def blown(notes, breath, parts, wobble=5.0):
    """A horn or pipe: (seconds, hertz) one after another, sliding between."""
    f = np.concatenate([np.full(int(s * R), float(h)) for s, h in notes])
    k = int(.05 * R)
    f = np.convolve(np.pad(f, (k // 2, k - k // 2 - 1), 'edge'), np.ones(k) / k, 'valid')
    n = len(f)
    t = np.arange(n) / R
    f = f * (1 + .006 * np.sin(2 * np.pi * wobble * t) * np.minimum(t, 1) + .004 * drift(n, .15, -1, 1)[:, 0])
    at = 2 * np.pi * np.cumsum(f) / R
    on = np.minimum(t / .06, 1) * np.minimum((t[-1] - t) / .12, 1)
    y = sum(np.sin(h * at) * g * on ** (1 + .25 * h) for h, g in enumerate(parts, 1))
    y = y + band(rng.standard_normal(n), 500, 5000) * breath * on
    return room(y, 2.2, 4000, .45)


def shofar():
    parts = [1, .85, .8, .6, .5, .35, .25, .16, .1, .06]
    return blown([(.35, 262), (1.9, 392), (.45, 523)], .35, parts, 6)


def trumpet():
    parts = [.6, .9, 1, .9, .7, .55, .4, .3, .2, .14, .1]
    return blown([(.16, 440), (.16, 440), (.5, 587), (.16, 440), (1.3, 659)], .08, parts, 5)


def flute():
    notes = [(.4, 587), (.25, 659), (.45, 698), (.3, 659), (.3, 587), (.5, 523), (.9, 587)]
    return blown(notes, .30, [1, .28, .12, .05], 5.5)


def pluck(f, seconds, bright=.5, damp=.996):
    """A plucked string (Karplus and Strong), tuned by reading between samples."""
    period = R / f
    m = int(period)
    row = band(rng.uniform(-1, 1, m * 4), None, 1500 + 7000 * bright)[-m:]
    n = int(seconds * R)
    rows = [row]
    for _ in range(n // m + 1):
        last = rows[-1]
        rows.append(damp * (.5 * last + .5 * np.roll(last, 1)))
    y = np.concatenate(rows)
    # Each turn is m + 1/2 long; play it back at the wanted pitch.
    y = np.interp(np.arange(0, len(y) - 1, f * (m + .5) / R)[:n], np.arange(len(y)), y)
    y = y * np.minimum(np.arange(len(y)) / 60, 1)
    y[-2000:] *= np.linspace(1, 0, 2000)
    return y - y.mean()


D_MINOR = [293.7, 329.6, 349.2, 392, 440, 466.2, 523.3, 587.3]


def lyre():
    y = np.zeros((int(4.2 * R), 2))
    for k, i in enumerate((0, 2, 4, 7, 6, 4, 2, 3, 0)):
        add(y, pan(pluck(D_MINOR[i] / 1, 2, .5), .35 + .04 * k), k * .27, .8)
    return fade(room(y, 1.2, 4000, .3))


def harp():
    y = np.zeros((int(4.5 * R), 2))
    scale = [f / 2 for f in D_MINOR[:7]] + D_MINOR
    for k, f in enumerate(scale):
        add(y, pan(pluck(f, 2.6, .35, .998), .15 + .05 * k), k * .1, .8)
    return fade(room(y, 1.8, 4000, .4))


def tambourine():
    y = np.zeros((int(3 * R), 2))
    for k, g in ((0, 1), (.36, .5), (.54, .6), (.72, 1), (1.08, .5), (1.26, .6), (1.44, 1.1)):
        m = int(.3 * R)
        t = np.arange(m) / R
        add(y, pan(np.sin(2 * np.pi * 150 * t) * np.exp(-t / .05), .5), k, 1.2 * g)
        jingle = sum(np.sin(2 * np.pi * f * t + f) for f in (5200, 6350, 7480, 8900, 10100)) * np.exp(-t / .07)
        add(y, pan(jingle + rng.standard_normal(m) * 2 * np.exp(-t / .02), .6), k, .22 * g)
    return fade(room(y, .9, 7000, .25))


def cymbals():
    n = int(4 * R)
    t = np.arange(n) / R
    y = sum(np.sin(2 * np.pi * f * t + f) * np.exp(-t / (1.6 - f / 9000)) for f in
            (412, 587, 845, 1130, 1498, 1911, 2473, 3155, 3920, 4811, 5733, 6700))
    y = y + band(rng.standard_normal(n), 3000, 12000) * 4 * np.exp(-t / .35)
    return fade(room(y * np.minimum(t / .003, 1), 1.5, 8000, .3))


def bells():
    y = np.zeros((int(3.6 * R), 2))
    for _ in range(26):
        m = int(.9 * R)
        t = np.arange(m) / R
        f = rng.choice([1865, 2093, 2349, 2794, 3136])
        s = sum(np.sin(2 * np.pi * f * h * t) * g * np.exp(-t / (.32 / h)) for h, g in ((1, 1), (2.76, .5), (5.4, .2)))
        add(y, pan(s, rng.uniform(.2, .8)), rng.uniform(0, 2.4), rng.uniform(.2, .7))
    return fade(room(y, 1, 8000, .3))


# ---- drums and music ------------------------------------------------------
def kick(f=52, seconds=.32):
    m = int(seconds * R)
    t = np.arange(m) / R
    return np.sin(2 * np.pi * (f * t + 5 * (1 - np.exp(-t / .02)))) * np.exp(-t / (seconds / 3))


def snare(seconds=.2):
    m = int(seconds * R)
    t = np.arange(m) / R
    return (band(rng.standard_normal(m), 900, 7000) * .7 + np.sin(2 * np.pi * 190 * t) * .5) * np.exp(-t / (seconds / 4))


def hat(seconds=.05):
    m = int(seconds * R)
    return band(rng.standard_normal(m), 7000) * np.exp(-5 * np.arange(m) / m)


def keys(f, seconds):
    """A soft electric piano."""
    t = np.arange(int(seconds * R)) / R
    y = np.sin(2 * np.pi * f * t + 1.2 * np.exp(-t / .5) * np.sin(2 * np.pi * f * t)) * np.exp(-t / 1.6)
    y = y + .12 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t / .12)
    return y * np.minimum(t / .006, 1) * np.minimum((t[-1] - t) / .05, 1)


def pad(f, seconds):
    t = np.arange(int(seconds * R)) / R
    y = sum(np.sin(2 * np.pi * f * d * t) for d in (.997, 1, 1.004)) + .3 * np.sin(4 * np.pi * f * t)
    return y * np.minimum(t / 1.2, 1) * np.minimum((t[-1] - t) / 1.2, 1) / 3


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


def workout(bpm):
    beat = 60 / bpm
    n = int(round(32 * beat * R))
    y = np.zeros((n, 2))
    roots = [38, 38, 34, 36, 38, 38, 41, 36]
    for b in range(32):
        add(y, pan(kick(), .5), b * beat, 1.1, wrap=True)
        if b % 2:
            add(y, pan(snare(), .5), b * beat, .55, wrap=True)
        for e in range(4):
            add(y, pan(hat(), .62), (b + e / 4) * beat, (.10, .16, .28, .16)[e], wrap=True)
        for e in (.5, .75):
            f = note(roots[b // 4])
            t = np.arange(int(beat * .24 * R)) / R
            s = np.tanh(2 * np.sin(2 * np.pi * f * t) + np.sin(4 * np.pi * f * t)) * np.exp(-t / .12)
            add(y, pan(s, .5), (b + e) * beat, .5, wrap=True)
        if b % 4 == 0:
            for k in (0, 7, 12, 15 if roots[b // 4] in (38,) else 16):
                s = pad(note(roots[b // 4] + 24 + k), 4 * beat)
                add(y, pan(s, .3 + .03 * k), b * beat, .16, wrap=True)
    return y


# Each place: beats a minute, chords (from the root up), the notes a tune may
# use, what plays it, how busy the drums are, and the sound of the place.
PLACES = {
    'galilee': (72, [[50, 57, 61, 66], [47, 54, 57, 62], [43, 50, 54, 59], [45, 52, 55, 61]], [62, 64, 66, 69, 71, 74], 'keys', 1, 'lapping'),
    'bethany': (66, [[43, 50, 55, 59], [40, 47, 55, 59], [48, 55, 59, 64], [50, 54, 57, 60]], [67, 69, 71, 74, 76, 79], 'pluck', .6, 'night'),
    'jordan': (78, [[40, 47, 55, 62], [48, 55, 59, 62], [43, 50, 59, 62], [50, 57, 60, 66]], [64, 67, 69, 71, 74, 76], 'keys', 1, 'river'),
    'jerusalem': (84, [[38, 45, 50, 57], [39, 46, 51, 55], [38, 45, 50, 57], [36, 43, 48, 51]], [62, 63, 66, 67, 69, 70, 74], 'oud', 1.2, 'wind'),
    'patmos': (56, [[41, 48, 57, 64], [40, 47, 55, 62], [38, 45, 53, 60], [36, 43, 55, 59]], [72, 74, 76, 79, 81], 'bell', 0, 'waves'),
    'carmel': (90, [[45, 52, 57, 60], [41, 48, 57, 60], [36, 43, 55, 64], [43, 50, 55, 59]], [69, 72, 74, 76, 79], 'pluck', 1.4, 'birds'),
}


def place(name):
    bpm, chords, scale, lead, drums, around_it = PLACES[name]
    beat = 60 / bpm
    bars = 12 if bpm < 60 else 16
    n = int(round(bars * 4 * beat * R))
    y = np.zeros((n, 2))
    soft = np.zeros((n, 2))
    at, last = 0, 2
    for bar in range(bars):
        chord = chords[bar % 4]
        for k, c in enumerate(chord):
            s = pad(note(c + 12), 4.6 * beat) if lead in ('bell', 'oud') else keys(note(c + 12), 4 * beat)
            add(soft, pan(s, .25 + .16 * k), bar * 4 * beat + (0 if lead in ('bell', 'oud') else k * .018), .5, wrap=True)
        t = np.arange(int(1.8 * beat * R)) / R
        for b, g in ((0, 1), (2.5, .7)):
            s = np.sin(2 * np.pi * note(chord[0] if chord[0] >= 38 else chord[0] + 12) * t) * np.exp(-t / .5) * np.minimum(t / .01, 1)
            add(y, pan(s, .5), (bar * 4 + b) * beat, .55 * g if drums else .3 * g, wrap=True)
        # The tune wanders by step, resting often, and comes home each fourth bar.
        for e in range(8):
            if rng.random() > (.34 if bar % 4 != 3 else .22):
                continue
            last = int(np.clip(last + rng.integers(-2, 3), 0, len(scale) - 1))
            if e == 0 and bar % 4 == 0:
                last = 0
            f = note(scale[last])
            if lead == 'keys':
                s = keys(f, 1.6)
            elif lead == 'oud':
                s = pluck(f / 2, 1.4, .7, .994)
            elif lead == 'bell':
                t2 = np.arange(int(3 * R)) / R
                s = (np.sin(2 * np.pi * f * t2) + .3 * np.sin(2 * np.pi * f * 2.76 * t2) * np.exp(-t2 / .3)) * np.exp(-t2 / .9) * .6
            else:
                s = pluck(f / 2, 2, .3, .997)
            swing = .06 * beat if e % 2 else 0
            add(soft, pan(s, rng.uniform(.35, .65)), (bar * 4 + e / 2) * beat + swing, .55, wrap=True)
        if drums:
            hand = lead == 'oud'
            for b in ((0, 1.5, 2.5) if hand else (0, 2.5) if bar % 2 else (0, 2)):
                add(y, pan(kick(70 if hand else 48, .3), .5), (bar * 4 + b) * beat, .65 * min(drums, 1.1), wrap=True)
            for b in (1, 3):
                add(y, pan(band(snare(.18), None, 3500), .45), (bar * 4 + b) * beat + .012, .3 * drums, wrap=True)
            for e in range(8):
                add(y, pan(hat(.04), .65), (bar * 4 + e / 2) * beat + (.06 * beat if e % 2 else 0), .06 * drums * rng.uniform(.6, 1), wrap=True)
    y += around(room(soft, 1.8, 3500, .35), n)
    y = band(y, 30, 9000)
    tape = around_it and globals()[around_it]()
    reps = int(np.ceil(n / len(tape))) + 1
    long = np.concatenate([tape] * reps)[:n + R]
    y = unit(y) + unit(seamless(long, n / R)) * (.16 if around_it in ('wind', 'waves', 'river') else .13)
    return y


def organ(f, seconds):
    t = np.arange(int(seconds * R)) / R
    y = sum(np.sin(2 * np.pi * f * h * t + h) * g for h, g in ((1, 1), (2, .45), (3, .16), (4, .12), (6, .03)))
    y = y + .5 * np.sin(2 * np.pi * f * 1.003 * t)
    return y * np.minimum(t / .05, 1) * np.minimum((t[-1] - t) / .09, 1)


def hymn(name):
    """A hymn tune on a small organ, with plain chords found for it."""
    key, minor, bpm, pickup, bar, lines = hymns.TUNES[name]
    beat = 60 / bpm
    tune, at = [], 0
    for line in lines:
        got = hymns.notes(line, key, minor)
        for k, (n, b) in enumerate(got):
            tune.append((at, b, n, k == len(got) - 1))
            at += b
    # A breath, then round again from the pickup.
    total = at + bar - (at - pickup) % bar + (0 if pickup else bar) - pickup if (at - pickup) % bar or not pickup else at + bar
    n = int(round(total * beat * R))
    y = np.zeros((n, 2))
    for t0, b, note_, last in tune:
        s = organ(note(note_), (b - (.18 if last else .04)) * beat)
        add(y, pan(s, .5), t0 * beat, .8, wrap=True)
        add(y, pan(organ(note(note_ - 12), (b - (.18 if last else .04)) * beat), .4), t0 * beat, .2, wrap=True)
    # A chord every two beats (or each three), the one the tune fits best.
    step = 3 if bar in (3, 6) else 2
    scale = [0, 2, 3, 5, 7, 8, 10] if minor else [0, 2, 4, 5, 7, 9, 11]
    chords = {}
    for i, like in ((0, .5), (3, .3), (4, .4), (5, .05), (1, 0)) if not minor else ((0, .5), (3, .2), (4, .3), (2, .15), (5, .1), (6, .2)):
        tones = [scale[(i + k) % 7] for k in (0, 2, 4)]
        if minor and i == 4:
            tones[1] = 11
        chords[i] = (tones, like)
    x, before = pickup - step if pickup else 0, None
    end = tune[-1][0] + tune[-1][1]
    while x < end:
        here = [(max(t0, x), min(t0 + b, x + step), m) for t0, b, m, _ in tune if t0 < x + step and t0 + b > x]
        if here:
            def fit(i):
                tones, like = chords[i]
                got = sum((b - a) * (1.6 if a == max(x, here[0][0]) else 1) * (1 if (m - key) % 12 in tones else -.8) for a, b, m in here)
                return got + like + (-.15 if i == before else 0)
            best = 0 if x + step >= end else max(chords, key=fit)
            before = best
            tones = chords[best][0]
            low = key + tones[0]
            while low > 53:
                low -= 12
            a, b = max(x, 0), min(x + step, end)
            for m, g in [(low, .55), (low - 12, .25)] + [(key - 12 + q + (12 if key - 12 + q < 52 else 0), .2) for q in tones]:
                add(y, pan(organ(note(m), (b - a) * beat * .985), .5), a * beat, g, wrap=True)
        x += step
    return band(around(room(y, 2.4, 3200, .4), n), 40, 7000)


# name: (what makes it, whether it repeats, how loud, kilobits a second)
SOUNDS = {
    **{n: (globals()[n], True, .08, 64) for n in (
        'storm', 'wind', 'waves', 'lapping', 'rain', 'fire', 'river', 'night', 'birds', 'rumble', 'march',
        'drone', 'heaven', 'murmur', 'shout')},
    **{n: (globals()[n], False, .11, 80) for n in (
        'thunder', 'rush', 'stone', 'splash', 'shofar', 'trumpet', 'flute', 'lyre', 'harp', 'tambourine', 'cymbals', 'bells')},
    **{f'beat-{b}': (lambda b=b: workout(b), True, .11, 80) for b in (110, 140, 165)},
    **{f'hymn-{h}': (lambda h=h: hymn(h), True, .10, 56) for h in hymns.TUNES},
    **{f'place-{p}': (lambda p=p: place(p), True, .10, 80) for p in PLACES},
}


def make(name):
    global rng
    make_it, loop, level, rate = SOUNDS[name]
    if name in ('murmur', 'shout') and not VOICES:
        return name, None
    rng = np.random.default_rng(zlib.crc32(name.encode()))
    y = unit(make_it()) * level
    # Round off the few loudest moments rather than turn everything down.
    y = np.tanh(y / .8) * .8
    seconds = len(y) / R
    if loop:
        lead = int(LEAD * R)
        y = np.concatenate([y[-lead:], y, y[:lead]])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '2', '-i', 'pipe:0',
                    '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{rate}k', os.path.join(OUT, name + '.mp3')],
                   check=True, input=y.astype('<f4').tobytes())
    return name, {'loop': round(seconds, 4)} if loop else {}


def main():
    global VOICES
    args = sys.argv[1:]
    if '--voices' in args:
        i = args.index('--voices')
        VOICES = args[i + 1]
        del args[i:i + 2]
    os.makedirs(OUT, exist_ok=True)
    listing = os.path.join(OUT, 'sounds.json')
    known = json.load(open(listing)) if os.path.exists(listing) else {'lead': LEAD, 'sounds': {}}
    with ProcessPoolExecutor() as pool:
        for name, about in pool.map(make, args or SOUNDS):
            if about is not None:
                known['sounds'][name] = about
                print(name, about, os.path.getsize(os.path.join(OUT, name + '.mp3')) // 1024, 'KB', flush=True)
    known['sounds'] = {n: known['sounds'][n] for n in SOUNDS if n in known['sounds']}
    with open(listing, 'w') as f:
        json.dump(known, f, separators=(',', ':'))


if __name__ == '__main__':
    main()
