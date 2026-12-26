"""A first draft of the buttons' and pages' words that a language has none for,
by the same model as translate.py (.github/workflows/words.yml runs it).

    python3 tool/rooms/translate_ui.py <de|es|fr|it|vi> <lines.json> <out.json>

[lines.json] is a list of English lines. What the site already says in that
language is shown to the model with every batch, so that the new lines sound
like the old ones.
"""

import json
import re
import sys
from pathlib import Path

import translate

LISTS = Path(__file__).parents[2] / "web/src/lib/i18n/lists"
LANGUAGES = {
    "de": ("German", 'Speak to the reader as "du". Bible books take their German names (Psalm 23, Markus).'),
    "es": ("Latin American Spanish", 'Speak to the reader as "tú". Bible books take their Spanish names (Salmo 23, Marcos).'),
    "fr": ("French", 'Speak to the reader as "vous". Bible books take their French names (Psaume 23, Marc).'),
    "it": ("Italian", 'Speak to the reader as "tu". Bible books take their Italian names (Salmo 23, Marco).'),
    "vi": ("Vietnamese", 'Speak to the reader as "bạn". Bible books take their Vietnamese names (Thi Thiên 23, Mác).'),
}
RULES = """You translate the buttons, labels and short texts of a Bible study app from English into {name}.

- Plain, warm, short, the way one working person talks to another. {how}
- Translate the meaning, not word by word, and keep it about as long as the English. A button stays as short as a button.
- Copy everything in {{braces}} and every number exactly as it stands.
- Keep these names in English: Branded4Life, Branded 4 Life, Siege, Radio Branded, The Rough Road.
- "Station time" is the radio station's own clock. "The road" is a motorcycle and truck driver's road. "Inside" means in prison. "A ride" is a motorcycle ride.
- Use the same words for the same things as the examples do.
- Give only the translation, without notes."""


def words(text):
    return set(re.findall(r"[a-z]{4,}", text.lower()))


def main(code, lines, out):
    name, how = LANGUAGES[code]
    have = json.loads((LISTS / f"{code}.json").read_text())
    old = [(words(en), en, there) for en, there in have.items() if 8 < len(en) < 120]
    left, done = [x for x in json.loads(Path(lines).read_text()) if x not in have], {}
    rules = RULES.format(name=name, how=how)
    for size in (12, 1, 1):
        again = []
        for i in range(0, len(left), size):
            some = left[i:i + size]
            of = set().union(*map(words, some))
            like = sorted(old, key=lambda o: -len(o[0] & of) / (len(o[0]) + 3) if o[0] else 0)[:14]
            translate.RULES = rules + "\n\nHow the app already says things:\n" + "\n".join(f"{en} = {there}" for _, en, there in like)
            try:
                said = translate.ask("buttons and labels", some, name)
            except Exception as e:
                print("asking failed:", e, flush=True)
                said = [""] * len(some)
            for en, there in zip(some, said):
                if translate.good(en, there):
                    done[en] = there
                else:
                    again.append(en)
            Path(out).write_text(json.dumps(done, ensure_ascii=False, indent=0))
            print(f"{len(done)} done, {len(again)} to ask again", flush=True)
        left = again
    print("left out:", *left, sep="\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
