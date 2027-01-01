"""Builds web/public/churches from OpenStreetMap (notes/CHURCHES.md).

  python3 tool/build_churches.py <folder with the scan> <us-atlas states-10m.json> [<overture us.jsonl>]

The folder holds what tool/churches (a small Rust program) read out of the whole
planet file. Needs shapely. OpenStreetMap's data is under the ODbL: say where it
is from wherever it is shown, and keep what is made from it open to anyone.
The last file is what tool/churches/overture.py read out of Overture Maps'
places (CDLA Permissive 2.0): churches the map lacks, and phone numbers and
websites for those it has.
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
OUT_SITE = re.compile(r'churchofjesuschrist\.org|[/.](lds|jw)\.org|mormon(channel|news)?\.org|latterdaysaints', re.I)
LANGS = [('es', re.compile(r'\biglesia\b|\btemplo\b|bautista|\bdios\b|hispan[ao]|\bcristo\b(?! rey)|español|asamblea', re.I)), ('ko', re.compile(r'korean|[\uac00-\ud7af]', re.I)), ('zh', re.compile(r'chinese|[\u4e00-\u9fff]', re.I)), ('vi', re.compile(r'vietnamese', re.I))]
CHURCH = re.compile(r"church|chapel|cathedral|iglesia|baptist|methodist|lutheran|presbyter|ministr|parish|worship|gospel|christ|catholic|assembly of god|capilla|basilica|^(saint|st\.?|our lady)\b", re.I)
NOT = re.compile(r'islam|masonic|mosque|masjid|synagogue|temple beth|congregation beth|buddh|hindu|unitarian|scientolog|\bformer\b|\(historical\)|\bcemetery$|reading room|\bruins?\b', re.I)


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


# From here to main: the second source.
GENERIC = set('the of church churches inc and in at a an for iglesia de la el los las del ministries ministry fellowship center centre worship christian community parish chapel congregation our house'.split())
NOT_2 = re.compile(r'school|academy|preschool|day ?care|book ?store|thrift|\bradio\b|\bcamp\b|foundation|\belks\b|funeral|cemetery|museum|universalist|apartments|\bllc\b|historic|convent\b|monastery|food (bank|pantry)|\bstore\b|book of life|student center|child care|childcare|learning center|counsel|association|headquarters|district office|\bwedding', re.I)
OUT_2 = re.compile(r'bishops.? storehouse|\bmission office|\bstake\b|\bward$|\bward\b.*(lds|stake)|book of mormon|family ?search|testigos de', re.I)
HOSTS = re.compile(r'facebook|instagram|google|youtube|linktr|wixsite|weebly|yelp|sites\.|blogspot|wordpress|link\.space|umc\.org|adventistchurch|churchcenter|cofchrist|ag\.org|twitter|x\.com')
def known(name):
    s = unicodedata.normalize('NFD', name.lower()).encode('ascii', 'ignore').decode()
    s = re.sub(r"['’`.]", '', s)
    s = re.sub(r'\bumc\b', 'united methodist', s); s = re.sub(r'\bsda\b|7th.day', 'seventh day adventist', s); s = re.sub(r'\b(st|ste|saints?|sts)\b', 'saint', s); s = re.sub(r'\b1st\b', 'first', s); s = re.sub(r'\b2nd\b', 'second', s); s = re.sub(r'\bmt\b', 'mount', s); s = re.sub(r'\bft\b', 'fort', s)
    all_ = re.findall(r'[a-z0-9]+', s)
    return frozenset(w for w in all_ if w not in GENERIC) or frozenset(all_)
digits = lambda s: re.sub(r'\D', '', s or '')[-10:]
def host_of(site):
    m = re.match(r'https?://(?:www\.)?([^/?#:]+)', site or '', re.I)
    return '' if not m or HOSTS.search(m[1]) else m[1].lower()
def km(a, b):
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111.2
def same(d, a, b):
    # a and b: (place, words, phone, host, house number, kind)
    both = len(a[1] & b[1]); like = both / (len(a[1] | b[1]) or 1); inside = a[1] <= b[1] or b[1] <= a[1]
    wire = (a[2] and a[2] == b[2]) or (a[3] and a[3] == b[3])
    clash = like < 0.8 and a[5] and b[5] and a[5] != b[5] and 'other' not in (a[5], b[5])
    if d <= 0.08: return bool(wire or (both and not clash) or (a[5] and a[5] == b[5]))
    if d <= 0.5: return bool(wire or ((like >= 0.5 or inside) and not clash))
    if d <= 3: return bool((wire and both) or like == 1 or (a[4] and a[4] == b[4] and both))
    return bool(wire and like >= 0.5 or (like == 1 and a[4] and a[4] == b[4]))

KIND_2 = {'baptist': 'baptist', 'roman_catholic': 'catholic', 'pentecostal': 'pentecostal', 'anglican_or_episcopal': 'episcopal', 'methodist': 'methodist', 'lutheran': 'lutheran', 'eastern_orthodox': 'orthodox', 'greek_orthodox': 'orthodox', 'russian_orthodox': 'orthodox', 'armenian_apostolic': 'orthodox'}


def second(path, tiles, count):
    """Adds what the second source knows to [tiles]."""
    grid, rows = collections.defaultdict(list), []
    def put(row):
        f = (row.split('|') + [''] * 14)[:14]
        p = (float(f[2]), float(f[3]))
        m = re.match(r'\d+', f[5])
        rows.append(f); grid[(math.floor(p[0] * 20), math.floor(p[1] * 20))].append((len(rows) - 1, (p, known(f[1]), digits(f[9]), host_of(f[10]), m[0] if m else '', f[4])))
    for t in tiles.values():
        for r in t: put(r)
    found = []
    for l in open(path, encoding='utf-8'):
        o = json.loads(l)
        if o['basic_category'] != 'christian_place_of_worship' or o['operating_status'] not in (None, 'open') or (o['confidence'] or 0) < 0.7: continue
        name = text((o.get('names') or {}).get('primary'))
        ad = (o['addresses'] or [{}])[0]
        st = (ad.get('region') or '')[-2:]
        what = ((o['taxonomy'] or {}).get('primary') or '').replace('_place_of_worship', '')
        sites = [w for w in (o['websites'] or []) if w]
        if what == 'jehovahs_witness' or OUT_NAME.search(name) or OUT_2.search(name) or any(OUT_SITE.search(w) for w in sites): count['2: left out by the owner'] += 1; continue
        if not name or st not in ABBR.values() or NOT.search(name) or NOT_2.search(name) or (what == 'christian' and not CHURCH.search(name) and o['confidence'] < 0.9): count['2: not a church, or unsure'] += 1; continue
        found.append((-o['confidence'], o['id'], name, ad, st, what, next((w for w in sites if re.match(r'https?://[^\s"<>|;\']+\.[^\s"<>|;\']+$', w)), ''), (o['phones'] or [''])[0], o['bbox']))
    for c, id_, name, ad, st, what, site, phone, b in sorted(found, key=lambda x: x[:2]):
        p = (b['ymin'], b['xmin'])
        site = re.sub(r'[?#].*$', '', site)[:200]
        phone = re.sub(r'^\+1(\d{3})(\d{3})(\d{4})$', r'(\1) \2-\3', phone or '')
        if not phone.startswith('('): phone = ''
        street = text(ad.get('freeform'), 80).split(',')[0]
        kind = kind_of({}, name) or KIND_2.get(what, '')
        m = re.match(r'\d+', street)
        me = (p, known(name), digits(phone), host_of(site), m[0] if m else '', kind)
        best = None
        i, j = math.floor(p[0] * 20), math.floor(p[1] * 20)
        for x in range(i - 1, i + 2):
            for y in range(j - 1, j + 2):
                for k, it in grid.get((x, y), ()):
                    if abs(p[0] - it[0][0]) > 0.054: continue
                    d = km(p, it[0])
                    if d <= 6 and (best is None or d < best[0]) and same(d, me, it): best = (d, k)
        if best:
            f = rows[best[1]]
            count['2: known already'] += 1
            for at, v in ((4, kind), (5, street if best[0] < 0.5 else ''), (8, (ad.get('postcode') or '')[:5] if best[0] < 0.5 else ''), (9, phone), (10, site)):
                if v and not f[at]: f[at] = v; count[f'2: gave {("", "", "", "", "a kind", "a street", "", "", "a zip", "a phone", "a site")[at]}'] += 1
            continue
        town = text(ad.get('locality'), 60)
        langs = {c for c, r in LANGS if r.search(name)}
        put('|'.join(['o%d' % int(id_.replace('-', '')[:12], 16), name.title() if name.isupper() and len(name) > 6 else name, f'{p[0]:.4f}', f'{p[1]:.4f}', kind, street, town.title() if town.isupper() or town.islower() else town, st, (ad.get('postcode') or '')[:5] if re.match(r'\d{5}', ad.get('postcode') or '') else '', phone, site, '', '', ','.join(sorted(langs))]))
        count['2: new'] += 1; count['kept'] += 1
    tiles.clear()
    for f in rows: tiles[f'{math.floor(float(f[2]))}_{math.floor(float(f[3]))}'].append('|'.join(f).rstrip('|'))


def main(scan, atlas, more=None):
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
    if more: second(more, tiles, count)
    shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir(parents=True)
    for t, rows in tiles.items(): (OUT / f'{t}.txt').write_text('\n'.join(sorted(rows, key=lambda r: r.split('|')[0])) + '\n', encoding='utf-8')
    for k, n in count.most_common(): print(f'{n:8} {k}')
    print(len(tiles), 'tiles, the largest', max(map(len, tiles.values())), 'churches')


main(*sys.argv[1:])
