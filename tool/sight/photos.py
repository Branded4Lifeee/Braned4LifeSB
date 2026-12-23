"""Makes the pictures of "Then and now" from the Library of Congress's scans,
and web/src/rooms/content/then.json from photos.txt.

    python3 tool/sight/photos.py <folder for the pictures>     (needs Pillow)

It reads each photograph's own record for its year and its rights, and stops
at one that is not free to use. Pictures already made are left as they are.
"""
import io
import json
import re
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageOps

HERE = Path(__file__).parent
CONTENT = HERE.parent.parent / 'web/src/rooms/content/then.json'
LOC = 'https://www.loc.gov/pictures'
WIDE = 1500
PARTS = {'F': (0.035, 0.05, 0.965, 0.95), 'L': (0.035, 0.07, 0.485, 0.95), 'R': (0.525, 0.07, 0.965, 0.95), 'K': (0.1, 0.1, 0.9, 0.9)}


def get(url):
    for wait in (3, 10, 30, 60, None):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'study-app-research/1.0'}), timeout=300) as r:
                return r.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            if wait is None or getattr(e, 'code', 0) == 404:
                raise
            time.sleep(wait)


def record(number, made):
    """The photograph's year as people write it, its page and its rights."""
    f = made / f'{number}.json'
    if not f.exists():
        found = json.loads(get(f'{LOC}/search/?q=matpc.{number}&fo=json'))['results']
        pk = next(r['pk'] for r in found if number in ((r.get('image') or {}).get('full') or ''))
        f.write_bytes(get(f'{LOC}/item/{pk}/?fo=json'))
        time.sleep(1)
    item = json.loads(f.read_text())['item']
    rights = item.get('rights_information') or ''
    if not rights.startswith('No known restrictions'):
        raise SystemExit(f'{number}: rights are {rights!r}')
    dated = item.get('date') or item.get('created_published_date') or ''
    years = [int(y) for y in re.findall(r'1[89]\d\d', dated)]
    if not years:
        raise SystemExit(f'{number}: no year in {dated!r}')
    return min(years), max(years), 'approx' in dated


def tidy(im):
    """Without the plate's black edges and the paper strips along them."""
    box = [0, 0, im.width, im.height]
    for side in range(4):
        tall = side in (1, 3)
        reach = round((im.height if tall else im.width) * 0.07)
        cut = 0
        for step in range(reach):
            at = step if side < 2 else (im.height if tall else im.width) - 1 - step
            line = im.crop((0, at, im.width, at + 1) if tall else (at, 0, at + 1, im.height)).histogram()
            count = sum(line)
            if sum(line[:16]) > 0.45 * count or tall and sum(line[251:]) > 0.25 * count:
                cut = step + 2
        box[side] += cut if side < 2 else -cut
    return im.crop(box)


def picture(number, part, folder):
    out = folder / f'then-{number}.webp'
    if out.exists():
        return
    im = Image.open(io.BytesIO(get(f'https://tile.loc.gov/storage-services/master/pnp/matpc/{number[:3]}00/{number}u.tif')))
    if im.mode.startswith('I;16'):
        im = im.point(lambda v: v / 256)
    im = im.convert('L')
    left, top, right, bottom = PARTS.get(part) or map(float, part.split(','))
    im = im.crop((int(left * im.width), int(top * im.height), int(right * im.width), int(bottom * im.height)))
    im.thumbnail((WIDE, WIDE), Image.LANCZOS)
    tidy(ImageOps.autocontrast(im, cutoff=(0.4, 0.4))).save(out, quality=74, method=6)


def main():
    folder = Path(sys.argv[1])
    made = folder / 'records'
    made.mkdir(parents=True, exist_ok=True)
    rows = [line.split('|') for line in (HERE / 'photos.txt').read_text().splitlines() if line and line[0] != '#']
    dates = [record(r[0], made) for r in rows]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda r: picture(r[0], r[1], folder), rows))
    out = []
    for (number, _, place, at, ref, title, text), (first, last, about) in zip(rows, dates):
        size = Image.open(folder / f'then-{number}.webp').size
        out.append({'id': number, 'place': place, 'at': [float(x) for x in at.split(',')] if at else None, 'ref': ref, 't': title, 'x': text, 'from': first, 'to': last, 'about': about, 'size': size})
    CONTENT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(out), 'photographs')


main()
