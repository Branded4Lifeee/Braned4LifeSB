// Places, shops and addresses for the map's search, under
// /StudyBible/api/way/places (notes/CHURCHES.md, "The full map").
//
//   GET /places?q=<words>[&n=39.74,-104.99][&l=es]   up to eight, those near [n] first
//   GET /places?at=39.74,-104.99                     what is there, for a pin set down
//
// Looked up in OpenStreetMap by Photon, which komoot keeps open to all for
// fair use. It is asked from here, so it learns neither who asks nor from
// where; the place is rounded to about a kilometer for a search. Nothing is kept.
const FROM = 'https://photon.komoot.io';
const bad = (error: string, status: number) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });
export interface Place { name: string; area: string; what: string; lat: number; lon: number }

/** What the phone needs of the answer. Houses of worship come from our own list, so those found here are left out. */
export function placesIn(x: any): Place[] {
  const word = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, 120) : '');
  const seen = new Set<string>();
  return (Array.isArray(x?.features) ? x.features : []).flatMap((f: any) => {
    const p = f?.properties ?? {}, [lon, lat] = f?.geometry?.coordinates ?? [];
    if (typeof lat !== 'number' || typeof lon !== 'number' || p.osm_value === 'place_of_worship' || ['church', 'chapel', 'cathedral', 'temple', 'mosque', 'synagogue', 'kingdom_hall'].includes(p.osm_value)) return [];
    const us = p.countrycode === 'US';
    const street = word(p.street), house = word(p.housenumber);
    const line = street && house ? (us ? `${house} ${street}` : `${street} ${house}`) : street;
    const name = word(p.name) || line;
    if (!name) return [];
    const area = [name === line ? '' : line, word(p.city) === name ? '' : word(p.city), [word(p.state) === name ? '' : word(p.state), word(p.postcode)].filter(Boolean).join(' '), us ? '' : word(p.country)].filter(Boolean).join(', ');
    const key = `${name}|${area}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ name, area, what: word(p.osm_value), lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 }];
  });
}
const spot = (s: string | null, digits: number) => {
  const m = /^(-?\d{1,2}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)$/.exec(s ?? '');
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? `&lat=${(+m[1]).toFixed(digits)}&lon=${(+m[2]).toFixed(digits)}` : '';
};
export async function placesApi(request: Request): Promise<Response> {
  const u = new URL(request.url).searchParams;
  const l = ['de', 'fr'].includes(u.get('l') ?? '') ? u.get('l') : 'en';
  const q = (u.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const at = spot(u.get('at'), 5);
  if (!at && q.length < 2) return bad('Not found.', 404);
  const url = at ? `${FROM}/reverse?limit=1&lang=${l}${at}` : `${FROM}/api/?limit=12&lang=${l}&q=${encodeURIComponent(q)}${spot(u.get('n'), 2)}`;
  const got = await fetch(url, { headers: { 'user-agent': 'Branded4Life/1.0 help@branded4life.net' }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const data = got?.ok ? await got.json().catch(() => null) : null;
  if (!data) return bad('The search could not be read. Try again in a moment.', 502);
  return Response.json({ places: placesIn(data).slice(0, 8) }, { headers: { 'cache-control': 'no-store' } });
}
