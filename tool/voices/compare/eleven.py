"""The lines of lines.json, spoken by ElevenLabs, to hear next to other voices.

    ELEVENLABS_API_KEY=... python eleven.py <folder>

Each line is said by a copy of the voice it belongs to (siege, gravel, roots) and
by one of the service's own voices. The copies are deleted from the account
afterwards. About 1,500 characters of the month's allowance. The log is public:
print no key and nothing about the account.
"""
import json
import os
import sys
from pathlib import Path

import requests

API = "https://api.elevenlabs.io/v1"
KEY = {"xi-api-key": os.environ.get("ELEVENLABS_API_KEY", "").strip()}
HERE = Path(__file__).parent
SAMPLES = {
    "siege": HERE / "siege.mp3",
    "gravel": HERE.parent / "cast" / "gravel.flac",
    "roots": HERE.parent / "cast" / "roots.flac",
}
# The service's own voices, the first one the account has.
OWN = {"siege": ["Brian", "Adam"], "gravel": ["Bill", "Callum"], "roots": ["Chris", "Eric"]}


def reason(r):
    try:
        d = r.json().get("detail")
        return d.get("status") or d.get("code") or d.get("message") if isinstance(d, dict) else str(d)[:300]
    except ValueError:
        return ""


def speak(voice, text):
    """The newest model that this account may use, and how it is asked."""
    form = {"output_format": "mp3_44100_128"}
    for model in ("eleven_v4", "eleven_v3"):
        for path, body in (
            (f"text-to-speech/{voice}", {"text": text, "model_id": model}),
            ("text-to-dialogue", {"inputs": [{"text": text, "voice_id": voice}], "model_id": model}),
        ):
            r = requests.post(f"{API}/{path}", headers=KEY, params=form, json=body, timeout=180)
            if r.ok:
                return r.content, model
            print("  no:", model, path.split("/")[0], r.status_code, reason(r))
            if r.status_code in (401, 402, 429):
                sys.exit("the service refused; nothing more is tried")
    sys.exit("no model answered")


def main(out):
    if not KEY["xi-api-key"]:
        sys.exit("The secret ELEVENLABS_API_KEY is not set in this repository.")
    out.mkdir(parents=True, exist_ok=True)
    r = requests.get(f"{API}/voices", headers=KEY, timeout=60)
    if not r.ok:
        sys.exit(f"voices: {r.status_code} {reason(r)}")
    ready = {v["name"].split(" ")[0]: v["voice_id"] for v in r.json()["voices"] if v.get("category") == "premade"}
    print("own voices:", ", ".join(sorted(ready)))
    copies, made = {}, {}
    try:
        for who, sample in SAMPLES.items():
            with sample.open("rb") as f:
                r = requests.post(f"{API}/voices/add", headers=KEY, data={"name": f"compare-{who}"},
                                  files={"files": (sample.name, f)}, timeout=180)
            if r.ok:
                copies[who] = r.json()["voice_id"]
            else:
                print("no copy of", who, r.status_code, reason(r))
        for name, (who, text) in json.loads((HERE / "lines.json").read_text()).items():
            own = next((n for n in OWN[who] if n in ready), None)
            for kind, voice in (("copy", copies.get(who)), ("own", ready.get(own))):
                if not voice or (name == "call" and kind == "own"):
                    continue
                audio, model = speak(voice, text)
                (out / f"{name}-{kind}.mp3").write_bytes(audio)
                made[f"{name}-{kind}"] = {"model": model, "voice": own if kind == "own" else who}
                print(name, kind, model, len(audio))
    finally:
        for who, voice in copies.items():
            r = requests.delete(f"{API}/voices/{voice}", headers=KEY, timeout=60)
            print("deleted the copy of", who, r.status_code)
        (out / "made.json").write_text(json.dumps(made))


main(Path(sys.argv[1]))
