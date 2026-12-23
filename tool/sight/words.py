"""When each word of a spoken line is heard, for the pages of "Sight and sound".

Needs a letter model in ONNX form (wav2vec2-base-960h) in ASR_MODEL, with its
vocab.json beside it. See notes/SIGHT.md.
"""

import json
import os
import re
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

_model = None


def _load():
    global _model
    if _model is None:
        import onnxruntime

        path = Path(os.environ["ASR_MODEL"])
        options = onnxruntime.SessionOptions()
        options.intra_op_num_threads = 2
        _model = onnxruntime.InferenceSession(str(path), options), json.loads(path.with_name("vocab.json").read_text())
    return _model


def times(sound, words):
    """[(start, end)] in seconds of each of the [words] in [sound], at 48 kHz."""
    session, ids = _load()
    x = resample_poly(sound, 1, 3)
    x = (x - x.mean()) / (x.std() + 1e-7)
    out = session.run(None, {session.get_inputs()[0].name: x[None].astype("f4")})[0][0]
    out = out - np.log(np.exp(out - out.max(1, keepdims=True)).sum(1, keepdims=True)) - out.max(1, keepdims=True)
    letters, owner = [], []
    for i, word in enumerate(words):
        plain = re.sub(r"[^A-Z']", "", word.upper().replace("’", "'"))
        if letters and plain:
            letters.append(ids["|"])
            owner.append(-1)
        letters += [ids[c] for c in plain]
        owner += [i] * len(plain)
    states = [0]
    for letter in letters:
        states += [letter, 0]
    states = np.array(states)
    count, size = len(out), len(states)
    skip = np.zeros(size, bool)
    skip[3::2] = states[3::2] != states[1:-2:2]
    score = np.full(size, -1e9)
    score[0], score[1] = out[0, 0], out[0, states[1]]
    back = np.zeros((count, size), "i4")
    for t in range(1, count):
        stay = score
        one = np.concatenate([[-1e9], score[:-1]])
        two = np.where(skip, np.concatenate([[-1e9, -1e9], score[:-2]]), -1e9)
        best = np.stack([stay, one, two])
        choice = best.argmax(0)
        back[t] = np.arange(size) - choice
        score = best.max(0) + out[t, states]
    j = size - 1 if score[-1] > score[-2] else size - 2
    first, last = {}, {}
    for t in range(count - 1, -1, -1):
        if j % 2:
            word = owner[(j - 1) // 2]
            first[word] = t
            last.setdefault(word, t)
        j = back[t, j]
    step = len(x) / 16000 / count
    found = []
    for i in range(len(words)):
        before = found[-1][1] if found else 0.0
        found.append((first[i] * step, (last[i] + 1) * step) if i in first else (before, before))
    return found
