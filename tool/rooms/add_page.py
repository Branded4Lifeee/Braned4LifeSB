"""Puts new pages of the rooms on every list that names them: the website's and
the app's list of rooms, the six doors, the screening room and the guide.

    python3 tool/rooms/add_page.py pages.json

pages.json holds a list of
  {"wing", "key", "title", "under", "also", "icon" (24 by 24), "dart" (Icons.x),
   "group" (its heading in the wing), "door" ("hard.clean"), "art" ("d8"),
   "help": [what for, how, an example]}
A page is put last in its group and its door. A heading that is not there yet
is made. Afterwards: UPDATE=1 npx vitest run tests/doors.test.ts in web/.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).parents[2]
HELP = ROOT / 'assets/guide/help.json'


def change(path, f):
    p = ROOT / path
    p.write_text(f(p.read_text()))


def q(s):
    assert "'" not in s, f'use ’ in {s}'
    return f"'{s}'"


def list_ts(s, p):
    line = f"  {p['wing']}('{p['key']}', msg({q(p['title'])}), msg({q(p['under'])}), {q(p['also'])}, {q(p['icon'])}),\n"
    at = [m.end() for m in re.finditer(rf"^  {p['wing']}\('.*\n", s, re.M)][-1]
    s = s[:at] + line + s[at:]
    a = s.index(f"\n  {p['wing']}: {{\n    title:")
    b = s.index('\n  },', a)
    wing = s[a:b]
    m = re.search(rf"(\[msg\({re.escape(q(p['group']))}\), \[[^\]]*)\]", wing)
    if m:
        wing = wing[:m.end() - 1] + f", '{p['key']}'" + wing[m.end() - 1:]
    else:
        end = wing.rindex('    ],')
        wing = wing[:end] + f"      [msg({q(p['group'])}), ['{p['key']}']],\n" + wing[end:]
    return s[:a] + wing + s[b:]


def rooms_dart(s, p):
    line = f"      _room('{p['key']}', msg({q(p['title'])}), msg({q(p['under'])}), Icons.{p['dart']}),\n"
    a = s.index(f"\n  '{p['wing']}': [")
    b = s.index('\n  ],', a) + 1
    wing = s[a:b]
    head = wing.find(f"(msg({q(p['group'])}), [")
    if head >= 0:
        end = wing.index('    ]),', head)
        wing = wing[:end] + line + wing[end:]
    else:
        wing += f"    (msg({q(p['group'])}), [\n{line}    ]),\n"
    return s[:a] + wing + s[b:]


def doors_ts(s, p):
    door, part = p['door'].split('.')
    a = s.index(f"    key: '{door}',")
    m = re.compile(rf"\{{ key: '{part}', .*?pages: \[(.*?)\]").search(s, a)
    return s[:m.end(1)] + f", '{p['wing']}/{p['key']}'" + s[m.end(1):]


def rows_ts(s, p):
    m = re.search(rf"^  {p['wing_row']}: .*?pages: \[(.*?)\]", s, re.M)
    s = s[:m.end(1)] + f", '{p['wing']}/{p['key']}'" + s[m.end(1):]
    at = s.index('\n};', s.index('export const PICTURE')) + 1
    return s[:at] + f"  '{p['wing']}/{p['key']}': '{p['art']}',\n" + s[at:]


def rows_dart(s, p):
    a = s.index(f"key: '{p['wing_row']}',")
    end = s.index('    ],', a)
    return s[:end] + f"      _p('{p['wing']}/{p['key']}', msg({q(p['title'])}), '{p['art']}', {q(p['also'])}),\n" + s[end:]


ROW = {'daily': 'daily', 'life': 'pray', 'world': 'then', 'make': 'church', 'home': 'family', 'sight': 'watch'}

if __name__ == '__main__':
    for p in json.loads(Path(sys.argv[1]).read_text()):
        p['wing_row'] = p.get('row') or ROW.get(p['wing'], p['wing'])
        change('web/src/rooms/list.ts', lambda s: list_ts(s, p))
        change('lib/rooms/rooms.dart', lambda s: rooms_dart(s, p))
        change('web/src/lib/doors.ts', lambda s: doors_ts(s, p))
        change('web/src/lib/room/rows.ts', lambda s: rows_ts(s, p))
        change('lib/room/rows.dart', lambda s: rows_dart(s, p))
        said = json.loads(HELP.read_text())
        said[f"{p['wing']}/{p['key']}"] = p['help']
        raw = HELP.read_text()
        HELP.write_text(json.dumps(said, ensure_ascii=False, indent=0 if raw[1:3] == '\n"' else (1 if raw[1:3] == '\n ' else None)) + ('\n' if raw.endswith('\n') else ''))
        print(p['wing'], p['key'])
