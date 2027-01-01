"""Builds web/public/churches from OpenStreetMap (notes/CHURCHES.md).

  python3 tool/build_churches.py <folder with the scan> <us-atlas states-10m.json>

The folder holds what tool/churches (a small Rust program) read out of the whole
planet file. Needs shapely. OpenStreetMap's data is under the ODbL: say where it
is from wherever it is shown, and keep what is made from it open to anyone.
"""
import collections, json, math, re, shutil, sys, unicodedata
from pathlib import Path
from shapely import STRtree, Point
from shapely.geometry import Polygon

OUT = Path(__file__).resolve().parent.parent / 'web/public/churches'
ABBR = dict(x.split(':') for x in 'Alabama:AL,Alaska:AK,Arizona:AZ,Arkansas:AR,California:CA,Colorado:CO,Connecticut:CT,Delaware:DE,District of Columbia:DC,Florida:FL,Georgia:GA,Hawaii:HI,Idaho:ID,Illinois:IL,Indiana:IN,Iowa:IA,Kansas:KS,Kentucky:KY,Louisiana:LA,Maine:ME,Maryland:MD,Massachusetts:MA,Michigan:MI,Minnesota:MN,Mississippi:MS,Missouri:MO,Montana:MT,Nebraska:NE,Nevada:NV,New Hampshire:NH,New Jersey:NJ,New Mexico:NM,New York:NY,North Carolina:NC,North Dakota:ND,Ohio:OH,Oklahoma:OK,Oregon:OR,Pennsylvania:PA,Rhode Island:RI,South Carolina:SC,South Dakota:SD,Tennessee:TN,Texas:TX,Utah:UT,Vermont:VT,Virginia:VA,Washington:WA,West Virginia:WV,Wisconsin:WI,Wyoming:WY'.split(','))
# The kinds of church the page can be asked for, and how each is known: by the
# map's own denomination, and where it says none, by the church's name.
# The first that fits wins, so the narrower ones stand first.
KINDS = [
    ('adventist', r'adventist', r'adventist|\bsda\b'),
    ('orthodox', r'orthodox(?!_presb)|coptic|armenian_apostolic', r'\borthodox\b(?! presb)|\bcoptic\b'),
    ('nazarene', r'nazarene', r'nazarene'),
    ('churchofchrist', r'^church(es)?_of_christ$', r'(?<!united )\bchurch(es)? of christ\b(?!,? scien)'),
    ('disciples', r'disciples', r'disciples of christ|^first christian church'),
    ('ucc', r'united_church_of_christ|congregational', r'united church of christ|\bucc\b|congregational'),
    ('pentecostal', r'pentecost|assembl|church_of_god|apostolic|foursquare|charismatic|full_gospel', r'pentecost|assembl(y|ies) of god|church of god|apostolic|foursquare|full gospel|pentecostés|asambleas? de dios|\bcogic\b|holiness|deliverance|tabernacle of praise'),
    ('episcopal', r'^(episcopal|anglican)', r'(?<!methodist )\bepiscopal\b|\banglican\b'),
    ('methodist', r'methodist|wesleyan', r'methodist|wesleyan|\bumc\b|\bame\b|\ba\.?m\.?e\.?\b'),
    ('lutheran', r'lutheran', r'lutheran|\belca\b'),
    ('presbyterian', r'presbyterian', r'presbyterian'),
    ('reformed', r'reformed', r'reformed church|christian reformed'),
    ('mennonite', r'mennonite|amish|anabaptist|brethren|hutterite', r'mennonite|amish|brethren'),
    ('quaker', r'quaker', r'friends (church|meeting)|quaker|society of friends'),
    ('salvation', r'salvation_army', r'salvation army'),
    ('baptist', r'baptist', r'baptist|bautista'),
    ('catholic', r'catholic|maronite', r'\bcatholic\b|^(our lady|sacred heart|immaculate|blessed sacrament|holy rosary)\b'),
    ('nondenom', r'^(nondenominational|non.denominational|interdenominational|none)', r'non-?denominational|calvary chapel|vineyard|community church|bible church|bible fellowship'),
]
KINDS = [(k, re.compile(a), re.compile(b, re.I)) for k, a, b in KINDS]
# The owner leaves these out (2027-01-01): Latter-day Saints and Jehovah's Witnesses.
OUT_KIND = re.compile(r'mormon|latter.?day|^lds|;lds|jehovah', re.I)
OUT_NAME = re.compile(r"latt?er.?day|institute of religion|\bl\.?d\.?s\b|mormon|jehov|kingdom hall|sal[oó]n del reino|\bstake (center|centre|house)\b|\b(\d+(st|nd|rd|th)|first|second|third) ward\b|[uú]ltimos d[ií]as", re.I)
OUT_SITE = re.compile(r'churchofjesuschrist\.org|//(www\.)?(lds|jw)\.org|mormon\.org', re.I)
LANGS = [('es', re.compile(r'\biglesia\b|\btemplo\b|bautista|\bdios\b|hispan[ao]|\bcristo\b(?! rey)|español|asamblea', re.I)), ('ko', re.compile(r'korean|[\uac00-\ud7af]', re.I)), ('zh', re.compile(r'chinese|[\u4e00-\u9fff]', re.I)), ('vi', re.compile(r'vietnamese', re.I))]
CHURCH = re.compile(r"church|chapel|cathedral|iglesia|baptist|methodist|lutheran|presbyter|ministr|parish|worship|gospel|christ|catholic|assembly of god|capilla|basilica|^(saint|st\.?|our lady)\b", re.I)
NOT = re.compile(r'islam|masonic|mosque|masjid|synagogue|temple beth|congregation beth|buddh|hindu|unitarian|scientolog|\bformer\b|\(historical\)|\bcemetery$|\bruins?\b', re.I)


def text(s, most=120):
    return re.sub(r'\s+', ' ', unicodedata.normalize('NFC', s or '').replace('|', '/')).strip()[:most]


def states(path):
    t = json.load(open(path))
    (sx, sy), (tx, ty) = t['transform']['scale'], t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        x = y = 0
        line = []
        for dx, dy in a:
            x += dx; y += dy
            line.append((x * sx + tx, y * sy + ty))
        arcs.append(line)
    def ring(ids):
        out = []
        for i in ids:
            part = arcs[i] if i >= 0 else arcs[~i][::-1]
            out += part if not out else part[1:]
        return out
    shapes, names = [], []
    for g in t['objects']['states']['geometries']:
        st = ABBR.get(g['properties']['name'])
        if not st: continue
        for p in g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]:
            # A little over the edge, for piers and islands the lines leave out.
            shapes.append(Polygon(ring(p[0]), [ring(h) for h in p[1:]]).buffer(0)); names.append(st)
    return STRtree(shapes), shapes, names


def kind_of(t, name):
    d = t.get('denomination', '').lower().replace(' ', '_').replace('-', '_')
    for k, a, _ in KINDS:
        if d and any(a.search(x) for x in d.split(';')): return k
    if d and d not in ('protestant', 'evangelical', 'christian', 'united', 'yes', 'other'): return 'other'
    for k, _, b in KINDS:
        if b.search(name): return k
    return ''


def main(scan, atlas):
    scan = Path(scan)
    tree, shapes, names = states(atlas)
    def state(la, lo):
        p = Point(lo, la)
        for i in tree.query(p, predicate='intersects'): return names[i]
        near = tree.query_nearest(p, max_distance=0.03)
        return names[near[0]] if len(near) else None
    at = {}
    for l in open(scan / 'coords.tsv'):
        i, a, b = l.split(); at[int(i)] = (float(a), float(b))
    ways = {}
    for l in open(scan / 'ways.tsv'):
        i, a, b = l.split(); ways[int(i)] = [int(a), int(b)]
    towns = collections.defaultdict(list)
    raw = []
    def box(la, lo): return 18 < la < 72 and (-180 <= lo < -66 or lo > 172)
    for l in open(scan / 'nodes.jsonl'):
        x = json.loads(l)
        la, lo = x['a']
        if not box(la, lo): continue
        if x['k'] == 'p':
            if x['t'].get('name') and x['t']['place'] in ('city', 'town', 'village', 'borough'):
                towns[(math.floor(la * 4), math.floor(lo * 4))].append((la, lo, text(x['t'].get('name:en') or x['t']['name'], 60), x['t']['place']))
            continue
        raw.append(('n', x['i'], la, lo, x['t']))
    for l in open(scan / 'upper.jsonl'):
        x = json.loads(l)
        ps = [at[n] for n in (x.get('n') or ways.get(x.get('w'), [])) if n in at]
        if not ps: continue
        la, lo = sum(p[0] for p in ps) / len(ps), sum(p[1] for p in ps) / len(ps)
        if box(la, lo): raw.append((x['k'], x['i'], la, lo, x['t']))

    def town(la, lo):
        best = None
        a, b = math.floor(la * 4), math.floor(lo * 4)
        for i in range(a - 1, a + 2):
            for j in range(b - 1, b + 2):
                for (x, y, n, p) in towns.get((i, j), ()):
                    d = math.hypot(x - la, (y - lo) * math.cos(math.radians(la))) * 111
                    # A city reaches further than a village.
                    d /= {'city': 2.5, 'town': 1.5}.get(p, 1)
                    if best is None or d < best[0]: best = (d, n)
        return best[1] if best and best[0] < 20 else ''

    tiles, count, seen = collections.defaultdict(list), collections.Counter(), {}
    # Buildings before points, so that of two for one church the fuller one stays.
    raw.sort(key=lambda r: (-len(r[4]), r[0]))
    for k, i, la, lo, t in raw:
        name = text(t.get('name:en') or t.get('name'))
        rel = t.get('religion')
        if not name or NOT.search(name) or (rel and rel != 'christian') or (not rel and not CHURCH.search(name) and t.get('building') not in ('church', 'chapel', 'cathedral')): count['not a named church'] += 1; continue
        if t.get('historic') in ('ruins', 'memorial', 'wayside_shrine', 'wayside_cross') or t.get('ruins') == 'yes' or t.get('disused') == 'yes' or t.get('abandoned') == 'yes' or t.get('access') in ('private', 'no') or t.get('building') in ('ruins', 'wayside_shrine', 'shrine') or t.get('place_of_worship') in ('wayside_shrine', 'lourdes_grotto', 'cross', 'monastery'): count['closed, or not a congregation'] += 1; continue
        if OUT_KIND.search(t.get('denomination', '')) or any(OUT_NAME.search(t.get(f, '')) for f in ('name', 'name:en', 'alt_name', 'official_name', 'operator', 'brand')) or any(OUT_SITE.search(t.get(f, '')) for f in ('website', 'contact:website', 'url')): count['left out by the owner'] += 1; continue
        st = state(la, lo)
        if not st: count['outside the 50 states'] += 1; continue
        key = re.sub(r'[^a-z0-9]', '', name.lower())
        if any(abs(a - la) < 0.003 and abs(b - lo) < 0.004 for a, b in seen.get(key, ())): count['twice'] += 1; continue
        seen.setdefault(key, []).append((la, lo))
        street = text(' '.join(filter(None, [t.get('addr:housenumber'), t.get('addr:street')])) if t.get('addr:street') else '', 80)
        said = text(t.get('addr:city'), 60)
        site = next((text(t[f], 200) for f in ('website', 'contact:website', 'url') if t.get(f)), '')
        if site and not re.match(r'https?://', site): site = 'https://' + site
        if re.search(r"[\s\"'<>;]", site) or '.' not in site: site = ''
        phone = text((t.get('phone') or t.get('contact:phone') or '').split(';')[0], 24)
        phone = re.sub(r'^\+?1[\s.-]*\(?(\d{3})\)?[\s.-]*(\d{3})[\s.-]*(\d{4})$', r'(\1) \2-\3', phone)
        if not re.match(r'^[+()\d\s.x-]{7,}$', phone): phone = ''
        langs = {c for c, r in LANGS if t.get(f'language:{c}') == 'yes' or r.search(t.get('name', ''))}
        tile = f'{math.floor(la)}_{math.floor(lo)}'
        row = [f'{k}{i}', name, f'{la:.4f}', f'{lo:.4f}', kind_of(t, name), street, (said.title() if said.isupper() else said) or town(la, lo), st, text(t.get('addr:postcode'), 5) if re.match(r'\d{5}', t.get('addr:postcode', '')) else '', phone, site, text(t.get('service_times') or t.get('opening_hours') if 'service_times' in t or 'opening_hours' in t else '', 160), 'w' if t.get('wheelchair') == 'yes' else '', ','.join(sorted(langs))]
        tiles[tile].append('|'.join(row).rstrip('|'))
        count['kept'] += 1; count[f'kind {row[4]}'] += 1
        for f, n in ((5, 'street'), (6, 'town'), (9, 'phone'), (10, 'site'), (11, 'times'), (12, 'wheelchair'), (13, 'language')): count[f'has {n}'] += bool(row[f])
    # Churches the public map does not have, written in by hand, in the lines' own form.
    for l in (Path(__file__).parent / 'churches/added.txt').read_text(encoding='utf-8').splitlines():
        f = l.split('|')
        tiles[f'{math.floor(float(f[2]))}_{math.floor(float(f[3]))}'].append(l); count['kept'] += 1; count['added by hand'] += 1
    shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True)
    for t, rows in tiles.items(): (OUT / f'{t}.txt').write_text('\n'.join(sorted(rows, key=lambda r: r.split('|')[0])) + '\n', encoding='utf-8')
    for k, n in count.most_common(): print(f'{n:8} {k}')
    print(len(tiles), 'tiles, the largest', max(map(len, tiles.values())), 'churches')


main(*sys.argv[1:])
