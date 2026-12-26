"""A first Spanish draft of the rooms' words, by a language model on this
machine (.github/workflows/spanish.yml runs it in parts; notes/SPANISH.md).

    python3 tool/rooms/translate.py <part> <of> <out.json>

llama-server must be answering on port 8080. Every line is checked against its
English: the same {placeholders}, the same numbers, a likely length. A line
that fails twice is left out, and spanish.py check lists it.
"""

import json
import re
import sys
import time
import urllib.request

import spanish

RULES = """You translate a Bible study website from English into Spanish for Latin American readers in the United States and Mexico.

How it should sound: plain, warm, short sentences, the way one working person talks to another. Speak to the reader as "tú". Many readers are new to the Bible, in recovery, grieving, or home from prison, so never sound stiff or like an advertisement.

Rules:
- Translate the meaning, not word by word. Keep it about as long as the English.
- Use the Bible names and wording of the Reina-Valera: Jehová only where the text itself quotes the LORD, otherwise "el Señor" or "Dios". Jesús, Pedro, Juan, Jacobo, Pablo, Moisés, Josué, Isaías, Ezequiel.
- The Bible books take their Spanish names (Psalms = Salmos, Acts = Hechos, Kings = Reyes).
- Copy everything in {braces}, every number, \\n and every * or _ mark exactly as it stands. BC is a. C., AD is d. C.
- Keep these names in English: Branded4Life, Branded 4 Life, Siege.
- "sober" is "sobrio", "recovery" is "recuperación", "the road" is "el camino", "church" is "iglesia", "small group" is "grupo pequeño".
- Lines from one page follow each other, so read them together. A short line may be a label on a map or a button.
- Give only the translation, without notes."""


def ask(where, lines, tongue="Spanish"):
    keys = [str(i) for i in range(1, len(lines) + 1)]
    body = {
        "messages": [
            {"role": "system", "content": RULES},
            {"role": "user", "content": f'These lines are from the part called "{where}". Answer with the {tongue} of each line under its number.\n\n'
             + json.dumps(dict(zip(keys, lines)), ensure_ascii=False, indent=0)},
        ],
        "temperature": 0.2,
        "cache_prompt": True,
        "chat_template_kwargs": {"enable_thinking": False},
        "response_format": {"type": "json_schema", "json_schema": {"name": "lines", "strict": True, "schema": {
            "type": "object", "properties": {k: {"type": "string"} for k in keys}, "required": keys,
            "additionalProperties": False}}},
    }
    request = urllib.request.Request("http://127.0.0.1:8080/v1/chat/completions", json.dumps(body).encode(),
                                     {"content-type": "application/json"})
    with urllib.request.urlopen(request, timeout=1500) as answer:
        said = json.loads(json.load(answer)["choices"][0]["message"]["content"])
    return [said[k].strip() for k in keys]


def good(en, es):
    marks = lambda x: sorted(re.findall(r"\{\w+\}", x))
    numbers = lambda x: sorted(re.findall(r"\d+", x.replace(",", "").replace(".", "")))
    return (es and marks(en) == marks(es) and numbers(en) == numbers(es)
            and en.count("\n") == es.count("\n") and len(es) < 2.2 * len(en) + 25 and len(es) > 0.4 * len(en) - 6)


def batches():
    """About 1200 letters at a time, never two files in one."""
    have = json.loads(spanish.OUT.read_text()) if spanish.OUT.exists() else {}
    for name in spanish.names():
        now, size = [], 0
        for text in spanish.texts(name):
            if spanish.mark(text) in have:
                continue
            if now and (size + len(text) > 1200 or len(now) == 24):
                yield name, now
                now, size = [], 0
            now.append(text)
            size += len(text)
        if now:
            yield name, now


def main(part, of, out):
    mine = [b for i, b in enumerate(batches()) if i % int(of) == int(part)]
    done, failed, start = {}, 0, time.time()
    for n, (name, lines) in enumerate(mine, 1):
        left = lines
        for size in (len(lines), 1, 1):
            again = []
            for i in range(0, len(left), size):
                some = left[i:i + size]
                try:
                    said = ask(name, some)
                except Exception as e:
                    print("asking failed:", e, flush=True)
                    said = [""] * len(some)
                for en, es in zip(some, said):
                    if good(en, es):
                        done[spanish.mark(en)] = es
                    else:
                        again.append(en)
            left = again
            if not left:
                break
        failed += len(left)
        with open(out, "w") as f:
            json.dump(done, f, ensure_ascii=False, indent=0)
        print(f"{n} of {len(mine)} {name}, {len(done)} lines, {failed} failed, {time.time() - start:.0f} s", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
