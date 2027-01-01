// Places, shops and addresses for the map's search, under
// /StudyBible/api/way/places (notes/CHURCHES.md, "The full map").
//
//   GET /places?q=<words>                            an address of the United States while it is typed
//   GET /places?q=<words>&go=1[&n=39.74,-104.99][&l=es]   anything, those near [n] first
//   GET /places?at=39.74,-104.99                     what is there, for a pin set down
//
// Addresses are looked up by the Census Bureau's geocoder, all else in
// OpenStreetMap by Nominatim, which its volunteers keep open on terms: never
// while someone types (so only with go=1), no more than one question a second
// from all of us together, and answers kept for a while. Both are asked from
// here, so they learn neither who asks nor from where.
const OSM = 'https://nominatim.openstreetmap.org';
const CENSUS = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=';
const bad = (error: string, status: number) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });
const good = (places: Place[], seconds = 0) => Response.json({ places: places.slice(0, 8) }, { headers: { 'cache-control': seconds ? `public, max-age=${seconds}` : 'no-store' } });
export interface Place { name: string; area: string; what: string; lat: number; lon: number }
const word = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 120) : '');
const exact = (n: unknown) => Math.round(Number(n) * 1e6) / 1e6;

/** What the phone needs of Nominatim's answer. Houses of worship come from our own list, so those found here are left out. */
export function placesIn(x: any): Place[] {
  const seen = new Set<string>();
  return (Array.isArray(x) ? x : [x]).flatMap((f: any) => {
    const a = f?.address ?? {}, lat = exact(f?.lat), lon = exact(f?.lon);
    if (!f?.lat || !f?.lon || !Number.isFinite(lat) || !Number.isFinite(lon) || f.type === 'place_of_worship' || a.place_of_worship || ['church', 'chapel', 'cathedral', 'temple', 'mosque', 'synagogue', 'kingdom_hall', 'religious'].includes(f.type)) return [];
    const us = a.country_code === 'us';
    const street = word(a.road), house = word(a.house_number), town = word(a.city ?? a.town ?? a.village ?? a.hamlet);
    const line = street && house ? (us ? `${house} ${street}` : `${street} ${house}`) : street;
    const name = word(f.name) || line || word(f.display_name?.split?.(',')[0]);
    if (!name) return [];
    const area = [name === line ? '' : line, town === name ? '' : town, [word(a.state) === name ? '' : word(a.state), word(a.postcode)].filter(Boolean).join(' '), us || word(a.country) === name ? '' : word(a.country)].filter(Boolean).join(', ');
    const key = `${name}|${area}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ name, area, what: word(f.type), lat, lon }];
  });
}
/** The Census Bureau's answer: "1777 BROADWAY, BOULDER, CO, 80302", and where that is. */
export function addressesIn(x: any): Place[] {
  const soft = (s: string) => s.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()).replace(/\b(Ne|Nw|Se|Sw)\b/g, (c) => c.toUpperCase());
  return (x?.result?.addressMatches ?? []).slice(0, 4).flatMap((m: any) => {
    const [line, town, state, zip] = word(m?.matchedAddress).split(',').map((s) => s.trim());
    const lat = exact(m?.coordinates?.y), lon = exact(m?.coordinates?.x);
    return line && Number.isFinite(lat) && Number.isFinite(lon) ? [{ name: soft(line), area: [soft(town ?? ''), [state, zip].filter(Boolean).join(' ')].filter(Boolean).join(', '), what: 'house', lat, lon }] : [];
  });
}
const spot = (s: string | null) => {
  const m = /^(-?\d{1,2}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(s ?? '');
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null;
};
const json = (url: string) => fetch(url, { headers: { 'user-agent': 'Branded4Life/1.0 (https://branded4life.net; help@branded4life.net)' }, signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? (r.json() as Promise<any>) : null), () => null).catch(() => null);

let free = 0;
/** Asks Nominatim when it is our turn; null when too many wait, or it does not answer. */
async function osm(path: string, full: () => Promise<boolean>): Promise<any> {
  const now = Date.now(), turn = Math.max(now, free);
  if (turn - now > 5000 || (await full())) return null;
  free = turn + 1100;
  if (turn > now) await new Promise((r) => setTimeout(r, turn - now));
  return json(`${OSM}${path}&format=jsonv2&addressdetails=1`);
}
/** [full] says whether all of us together have asked enough for this hour. */
export async function placesApi(request: Request, full: () => Promise<boolean> = async () => false, later: (p: Promise<unknown>) => void = () => {}): Promise<Response> {
  const u = new URL(request.url).searchParams;
  const l = ['es', 'de', 'fr', 'it', 'vi'].includes(u.get('l') ?? '') ? u.get('l') : 'en';
  const at = spot(u.get('at'));
  if (at) {
    const x = await osm(`/reverse?lat=${at.lat.toFixed(5)}&lon=${at.lon.toFixed(5)}&zoom=18&accept-language=${l}`, full);
    return x ? good(placesIn(x)) : bad('The search could not be read. Try again in a moment.', 502);
  }
  const q = (u.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (q.length < 2) return bad('Not found.', 404);
  const go = u.get('go') === '1', n = spot(u.get('n'));
  // "1777 Broadway Boulder": a number, and two words more.
  const address = /^\d+[a-z]?\s+\S+.*\s\S{2,}/i.test(q);
  if (!go && !address) return good([]);
  const near = n ? [n.lat.toFixed(1), n.lon.toFixed(1)] : null;
  const key = `https://places.b4l/?q=${encodeURIComponent(q.toLowerCase())}&l=${l}&n=${near ?? ''}&go=${go}`;
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const had = await cache?.match(key);
  if (had) return new Response(had.body, had);
  let asked = false, out: Place[] = [];
  if (address) { const x = await json(CENSUS + encodeURIComponent(q)); asked = !!x; out = addressesIn(x); }
  if (go && !out.length) {
    const ask = (box: string) => osm(`/search?q=${encodeURIComponent(q)}&limit=10&accept-language=${l}${box}`, full);
    const around = near ? `&viewbox=${(+near[1] - 0.2).toFixed(2)},${(+near[0] + 0.15).toFixed(2)},${(+near[1] + 0.2).toFixed(2)},${(+near[0] - 0.15).toFixed(2)}` : '';
    let x = around ? await ask(`${around}&bounded=1`) : null;
    if (!x?.length) x = (await ask('')) ?? x;
    asked ||= !!x;
    out = placesIn(x ?? []);
  }
  if (!asked) return bad('The search could not be read. Try again in a moment.', 502);
  const r = good(out, 86_400);
  if (cache) later(cache.put(key, r.clone()));
  return r;
}
