"""Makes the pictures and words of "Walk the painting" from paintings.txt:
the Metropolitan Museum's open pictures, and web/src/rooms/content/paintings.json.

    python3 tool/sight/paintings.py <folder for the pictures>     (needs Pillow)

Every painting must be public domain in the museum's own list, MetObjects.csv
(github.com/metmuseum/openaccess), kept as <folder>/MetObjects.csv.
"""
import csv
import io
import json
import math
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageCms, ImageStat

HERE = Path(__file__).parent
CONTENT = HERE.parent.parent / 'web/src/rooms/content/paintings.json'
LONG = 2200


def read():
    out = []
    for line in (HERE / 'paintings.txt').read_text().splitlines():
        if line.startswith('@'):
            number, ref, title, by, year, frame = (x.strip() for x in line[1:].split('|'))
            crop = [float(x) for x in frame.split(',')] if frame else [0, 0, 1, 1]
            out.append({'id': number, 'ref': ref, 't': title, 'by': by, 'year': year, 'crop': crop, 'stops': []})
        elif line and line[0] != '#':
            at, words = line.split('|', 1)
            words = words.strip()
            added = at.startswith('+')
            x, y, w = map(float, at.lstrip('+').split())
            left, top, right, bottom = out[-1]['crop']
            # Places are given on the whole picture, frame and all.
            if frame and w < 1:
                x, y, w = (x - left) / (right - left), (y - top) / (bottom - top), w / (right - left)
            stop = {'at': [round(x, 3), round(y, 3), round(min(1, w), 3)], 'x': words}
            out[-1]['stops'].append(stop | ({'added': True} if added else {}))
    return out


def picture(p, folder):
    f = folder / f'painting-{p["id"]}.webp'
    if not f.exists():
        kept = folder / 'met' / f'{p["id"]}.jpg'
        if not kept.exists():
            kept.parent.mkdir(exist_ok=True)
            with urllib.request.urlopen(f'https://storage.googleapis.com/gcs-public-data--met/{p["id"]}/0.jpg', timeout=300) as r:
                kept.write_bytes(r.read())
        im = Image.open(kept)
        profile = im.info.get('icc_profile')
        im = im.convert('RGB')
        if profile:
            im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'))
        left, top, right, bottom = p['crop']
        im = im.crop((int(left * im.width), int(top * im.height), int(right * im.width), int(bottom * im.height)))
        # Some were photographed very dark; those are lightened enough to see on a phone.
        light = ImageStat.Stat(im.convert('L').resize((200, 200))).mean[0]
        if light < 44:
            power = max(0.62, math.log(44 / 255) / math.log(light / 255))
            im = im.point([round(255 * (v / 255) ** power) for v in range(256)] * 3)
        im.thumbnail((LONG, LONG), Image.LANCZOS)
        im.save(f, quality=80, method=6)
    p['size'] = Image.open(f).size


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    paintings = read()
    with (folder / 'MetObjects.csv').open(encoding='utf-8-sig') as f:
        free = {r['Object ID'] for r in csv.DictReader(f) if r['Is Public Domain'] == 'True'}
    wrong = [p['id'] for p in paintings if p['id'] not in free]
    if wrong:
        raise SystemExit(f'Not public domain: {wrong}')
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda p: picture(p, folder), paintings))
    for p in paintings:
        del p['crop']
    CONTENT.write_text(json.dumps(paintings, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(len(paintings), 'paintings,', sum(len(p['stops']) for p in paintings), 'stops')


if __name__ == '__main__':
    main()
