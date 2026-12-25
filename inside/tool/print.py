"""The paths on paper, for places where no tablet is allowed.

    python3 inside/tool/print.py --out <folder>        needs tool/gather.py first

One PDF a path, US Letter, black on white, nothing that needs color or
staples: print on both sides and fold, or keep it flat. The same words as in
the app (inside/paths/), with every verse written out and lines to write on.
"""

import argparse
import gzip
import html
import json
import sqlite3
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).parent.parent
BROWSER = "/opt/pw-browsers/chromium"

STYLE = """
@page { size: letter; margin: 0.7in 0.75in 0.75in; @bottom-center { content: counter(page); font: 10pt Atkinson; } }
@page :first { margin: 0; @bottom-center { content: none; } }
* { box-sizing: border-box; margin: 0; }
body { font: 13pt/1.45 Atkinson; color: #000; }
.cover { height: 11in; position: relative; break-after: page; background: #000; color: #fff; }
.cover img { width: 100%; height: 6.9in; object-fit: cover; object-position: 50% 30%; filter: grayscale(1) contrast(1.1); }
.cover div { padding: 0.45in 0.75in; }
h1 { font: 600 58pt/1 Spectral; }
.cover p { font-size: 16pt; margin-top: 0.2in; max-width: 5.6in; }
.cover small { position: absolute; bottom: 0.5in; left: 0.75in; font-size: 11pt; }
.start { break-after: page; }
.start h2 { font: 600 28pt/1.1 Spectral; margin-bottom: 0.2in; }
.start p { margin-bottom: 0.16in; }
.first { border: 2.5pt solid #000; padding: 0.18in; font-weight: 700; }
.step { break-inside: avoid; padding-bottom: 0.3in; margin-bottom: 0.3in; border-bottom: 1pt solid #000; }
.each { font-weight: 700; }
h3 { font: 600 24pt/1.1 Spectral; margin: 0.03in 0 0.1in; }
.verse { font: 15pt/1.4 Spectral; }
.ref { font-weight: 700; margin: 0.03in 0 0.1in; }
.ask { font-weight: 700; margin-top: 0.1in; }
.line { border-bottom: 0.75pt solid #777; height: 0.34in; }
.end p { margin-bottom: 0.14in; }
.end small { font-size: 9.5pt; line-height: 1.35; display: block; margin-top: 0.4in; }
"""


def page(path, verse, name):
    tidy = html.escape
    each, steps = path["each"], path["steps"]
    # Two steps a page where a step asks something; the short readings of grief sit three to one.
    lines = 4 if steps[0].get("do") else 3
    out = [
        f"<!doctype html><meta charset=utf-8><title>{tidy(path['title'])}</title><style>",
        *(f"@font-face{{font-family:{family};font-weight:{weight};src:url({(HERE / 'assets/fonts' / file).as_uri()}.ttf)}}" for family, weight, file in (
            ("Spectral", 400, "Spectral-Regular"), ("Spectral", 600, "Spectral-SemiBold"),
            ("Atkinson", 400, "AtkinsonHyperlegible-Regular"), ("Atkinson", 700, "AtkinsonHyperlegible-Bold"))),
        STYLE, "</style>",
        f"<section class=cover><img src='{(HERE / 'assets/art' / format(path['art'], '03')).as_uri()}.webp'>"
        f"<div><h1>{tidy(path['title'])}</h1><p>{tidy(path['about'])}</p></div><small>Branded 4 Life. Free. Copy it and pass it on.</small></section>",
        "<section class=start><h2>Before you start</h2>",
        f"<p class=first>{tidy(path['first'])}</p>" if path["first"] else "",
        "<p>Each part has a verse, a few words"
        + (", and one thing to do." if steps[0].get("do") else " and room to write.")
        + " Go at your own pace. If you miss some, carry on where you are. Nothing is lost.</p>"
        "<p>This is paper. Other people may read it, and the people who run this place may have a right to. Do not write anything here that could be used against you or anyone else. You can say those parts to God out loud.</p>"
        "<p>You do not have to be sure about God to begin.</p></section>",
    ]
    for i, step in enumerate(steps, 1):
        out.append(
            f"<section class=step><div class=each>{each} {i}</div>"
            + (f"<h3>{tidy(step['t'])}</h3>" if step.get("t") else "")
            + f"<p class=verse>{tidy(verse(step['ref']))}</p><p class=ref>{name(step['ref'])}</p><p>{tidy(step['x'])}</p>"
            + (f"<p class=ask>{tidy(step['do'])}</p>" if step.get("do") else "")
            + "<div class=line></div>" * lines + "</section>")
    out.append(
        "<section class=end><p>You reached the end. Hand this on, or go round again.</p>"
        "<small>Scripture from the Berean Standard Bible, public domain. Cover: engraving by Gustave Doré, public domain. "
        "Typefaces Spectral and Atkinson Hyperlegible, SIL Open Font License. This book may be copied and given away freely.</small></section>")
    return "".join(out)


def main():
    options = argparse.ArgumentParser()
    options.add_argument("--out", type=Path, required=True)
    out = options.parse_args().out
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        data = Path(folder) / "inside.db"
        data.write_bytes(gzip.decompress((HERE / "assets/inside.db.gz").read_bytes()))
        db = sqlite3.connect(data)

        def place(ref):
            code, at = ref.split()
            book, name = db.execute("select id, name from book where code = ?", (code,)).fetchone()
            return book, "Psalm" if code == "PSA" else name, at

        def verse(ref):
            book, _, at = place(ref)
            return db.execute("select text from verse where book = ? and chapter = ? and number = ?", (book, *at.split(":"))).fetchone()[0]

        for file in sorted((HERE / "paths").glob("*.json")):
            path = json.loads(file.read_text())
            source = Path(folder) / f"{path['id']}.html"
            source.write_text(page(path, verse, lambda ref: " ".join(place(ref)[1:])))
            made = out / f"{path['title'].lower().replace(' ', '-')}.pdf"
            subprocess.run([BROWSER, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", f"--print-to-pdf={made.resolve()}", source.as_uri()], check=True, capture_output=True)
            print(made.name)


if __name__ == "__main__":
    main()
