"""Makes the files Gravel speaks from on a person's own device.

    pip install onnx==1.24.0 onnxruntime==1.32.0 soundfile==0.14.0 numpy==2.5.5
    python3 tool/voices/live/build.py <out-dir>

The workflow "Gravel" runs it and keeps the result on the release
"siege-gravel-1". The website serves them (web/worker/siege/hear.ts) and the
app fetches them (lib/siege/voice/gravel_store.dart). If any file changes,
raise the number in the release's name and in both places.

The engine is Pocket TTS by Kyutai (weights CC BY 4.0, to be named in the
credits), in the small form made for phones by the sherpa-onnx project. It
copies a voice from a clip: here the station's Gravel, which is not a real
person's. What it heard in the clip is kept in gravel.f32 beside this script, so
nobody has to fetch the 73 MB that listens, and every run gives the same files:
two computers hear the clip a hair apart. With --listen it is heard again.
"""
import hashlib
import json
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import soundfile
from onnx import TensorProto, helper, numpy_helper

root = Path(__file__).resolve().parents[3]
NAME = "sherpa-onnx-pocket-tts-int8-2026-01-26"
SOURCE = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{NAME}.tar.bz2"
SHA256 = "f4da7c7bd465f7b91e89191487fe90504396a51d6f0bcf94d0787633e2657293"
# As the owner heard and chose him: the first ten seconds of the clip.
SECONDS = 10
HEARD = Path(__file__).with_name("gravel.f32")


def fetch(folder):
    packed = folder / "model.tar.bz2"
    urllib.request.urlretrieve(SOURCE, packed)
    if hashlib.sha256(packed.read_bytes()).hexdigest() != SHA256:
        raise SystemExit("The model is not the one that was chosen.")
    with tarfile.open(packed) as tar:
        tar.extractall(folder, filter="data")
    return folder / NAME


def main_for_web(path):
    """The website carries only as much memory as a sentence needs, so the
    size of the memory is left open. The app's engine wants it fixed."""
    model = onnx.load(path)
    graph = model.graph
    for value in [*graph.input, *graph.output, *graph.value_info]:
        for size in value.type.tensor_type.shape.dim:
            if size.dim_value == 1000:
                size.ClearField("dim_value")
                size.dim_param = "room"
    return model.SerializeToString()


def always(voice):
    """Stands where the app's engine expects the part that listens to a clip,
    and answers with Gravel whatever it hears."""
    audio = helper.make_tensor_value_info("audio", TensorProto.FLOAT, [1, 1, "length"])
    latents = helper.make_tensor_value_info("latents", TensorProto.FLOAT, list(voice.shape))
    graph = helper.make_graph(
        [helper.make_node("Identity", ["gravel"], ["latents"])],
        "gravel", [audio], [latents], [numpy_helper.from_array(voice, "gravel")])
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 14)])
    model.ir_version = 8
    onnx.checker.check_model(model)
    return model.SerializeToString()


def listen(model):
    clip, rate = soundfile.read(root / "tool/voices/cast/gravel.flac", dtype="float32")
    assert rate == 24000
    ear = onnxruntime.InferenceSession(str(model / "encoder.onnx"))
    heard = ear.run(None, {"audio": clip[: SECONDS * rate].reshape(1, 1, -1)})[0]
    heard.astype("<f4").tofile(HEARD)


def build(out, model):
    voice = np.fromfile(HEARD, "<f4").reshape(1, -1, 1024)

    vocab = json.loads((model / "vocab.json").read_text(encoding="utf-8"))
    scores = json.loads((model / "token_scores.json").read_text(encoding="utf-8"))
    bits = [bit for bit, _ in sorted(vocab.items(), key=lambda each: each[1])]
    mouth = onnxruntime.InferenceSession(str(model / "decoder.int8.onnx"))
    info = {
        "vocab": [[bit, round(scores.get(bit, 0), 5)] for bit in bits],
        "decoder": {"inputs": [[i.name, i.shape, i.type] for i in mouth.get_inputs()][1:],
                    "outputs": [o.name for o in mouth.get_outputs()][1:]},
    }

    out.mkdir(parents=True, exist_ok=True)
    same = lambda name: (model / name).read_bytes()
    for name, data in {
        # Both.
        "words.onnx": same("text_conditioner.onnx"),
        "flow.onnx": same("lm_flow.int8.onnx"),
        "mouth.onnx": same("decoder.int8.onnx"),
        # The website.
        "main-web.onnx": main_for_web(model / "lm_main.int8.onnx"),
        "gravel.f32": voice.tobytes(),
        "info.json": json.dumps(info, ensure_ascii=False).encode(),
        # The app.
        "main-app.onnx": same("lm_main.int8.onnx"),
        "gravel.onnx": always(voice),
        "vocab.json": same("vocab.json"),
        "scores.json": same("token_scores.json"),
    }.items():
        (out / name).write_bytes(data)
        print(name, len(data), hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        given = [each for each in sys.argv[1:] if each != "--listen"]
        model = Path(given[1]) if given[1:] else fetch(Path(folder))
        if "--listen" in sys.argv:
            listen(model)
        build(Path(given[0]), model)
