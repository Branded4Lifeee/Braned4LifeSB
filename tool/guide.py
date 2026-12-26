"""The words of the guide (assets/guide): the three lines of help on every page,
the tours, the tips and the first seven days. The website and the app read the
same files.

    python3 tool/guide.py lines            every English line, as a JSON list
    python3 tool/guide.py lines es         the ones that list has not got yet
    python3 tool/guide.py spoken [es]      what is said at each stop of the tours, and who says it
    python3 tool/guide.py add <dir>        put words-<code>*.json into words/<code>.json
"""

import json
import sys
from pathlib import Path

HERE = Path(__file__).parents[1] / "assets/guide"
KEYS = {"title", "body", "under"}


def walk(x):
    if isinstance(x, dict):
        for k, v in x.items():
            if isinstance(v, str):
                if k in KEYS:
                    yield v
            elif k not in {"pages", "at", "open", "first", "joined", "outside", "more"}:
                yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from [v] if isinstance(v, str) else walk(v)


def lines():
    out = []
    for name in ("help", "tours", "needs", "news", "doors"):
        f = HERE / f"{name}.json"
        if f.exists():
            out += walk(json.loads(f.read_text()))
    return list(dict.fromkeys(out))


def words(code):
    f = HERE / f"words/{code}.json"
    return json.loads(f.read_text()) if f.exists() else {}


if __name__ == "__main__":
    if sys.argv[1] == "lines":
        have = words(sys.argv[2]) if len(sys.argv) > 2 else {}
        print(json.dumps([x for x in lines() if x not in have], ensure_ascii=False))
    elif sys.argv[1] == "spoken":
        have = words(sys.argv[2]) if len(sys.argv) > 2 else {}
        out = {}
        for path in json.loads((HERE / "tours.json").read_text())["paths"]:
            for i, stop in enumerate(path["stops"], 1):
                said = " ".join(have.get(stop[k], stop[k]).rstrip(".") + "." for k in ("title", "body"))
                out[f"{path['key']}-{i}"] = ["gravel" if path["key"] in ("sober", "ride") else "roots", said.replace("“", "").replace("”", "")]
        print(json.dumps(out, ensure_ascii=False))
    else:
        want = lines()
        (HERE / "words").mkdir(exist_ok=True)
        for code in ("de", "es", "fr", "it", "vi"):
            have = json.loads((HERE.parents[1] / f"web/src/lib/i18n/lists/{code}.json").read_text()) | words(code)
            for f in sorted(Path(sys.argv[2]).rglob(f"words-{code}*.json")):
                have |= json.loads(f.read_text())
            (HERE / f"words/{code}.json").write_text(json.dumps({x: have[x] for x in want if have.get(x)}, ensure_ascii=False, indent=0) + "\n")
            print(code, len(want) - sum(1 for x in want if have.get(x)), "missing")
