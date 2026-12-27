// What a ride needs to know of the road, under /StudyBible/api/way
// (notes/ROADGROUPS.md). Nothing is kept and nobody is named.
//
//   GET /towns?q=<the first letters>[&c=US]      up to eight towns, the largest first
//   GET /weather?at=39.74,-104.99                the hours to come there
//
// The towns lie in web/public/towns, one file for each first two letters.
// The forecast is MET Norway's (CC BY 4.0), asked for from here and held for
// half an hour, so that they learn neither who asks nor from where.
const plain = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z]/g, '');
const held = (body: unknown, seconds: number) => Response.json(body, { headers: { 'cache-control': `public, max-age=${seconds}` } });
const bad = (error: string, status: number) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

export interface Town { name: string; area: string; lat: number; lon: number }
export function townsIn(file: string, q: string, country: string): Town[] {
  const [first, area] = q.split(',').map((x) => x.trim());
  const [want, where] = [plain(first), plain(area ?? '')];
  const near: Town[] = [], far: Town[] = [];
  for (const row of file.split('\n')) {
    const [name, state, land, lat, lon] = row.split('|');
    if (!plain(name).startsWith(want) || (where && ![state, land].some((x) => plain(x).startsWith(where)))) continue;
    (land === country ? near : far).push({ name, area: [state, land === country && state ? '' : land].filter(Boolean).join(', '), lat: +lat, lon: +lon });
    if (near.length >= 8) break;
  }
  return [...near, ...far].slice(0, 8);
}
export interface Hour { at: string; temp: number; wind: number; from: number; rain: number; sky: string }
export function hoursIn(x: any): Hour[] {
  return (x?.properties?.timeseries ?? []).slice(0, 90).flatMap((s: any) => {
    const now = s.data?.instant?.details;
    const next = s.data?.next_1_hours ?? s.data?.next_6_hours;
    if (!now || !next) return [];
    const long = s.data.next_1_hours ? 1 : 6;
    return [{ at: s.time, temp: now.air_temperature, wind: now.wind_speed, from: now.wind_from_direction, rain: Math.round(((next.details?.precipitation_amount ?? 0) / long) * 10) / 10, sky: String(next.summary?.symbol_code ?? '').replace(/_.*/, '') }];
  });
}

export async function wayApi(request: Request, rest: string, assets: { fetch(r: Request): Promise<Response> }, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<Response> {
  if (request.method !== 'GET') return bad('Not found.', 404);
  const url = new URL(request.url);
  if (rest === '/towns') {
    const q = (url.searchParams.get('q') ?? '').slice(0, 60);
    const key = plain(q.split(',')[0]).slice(0, 2);
    if (key.length < 2) return held({ towns: [] }, 3600);
    const file = await assets.fetch(new Request(new URL(`/StudyBible/towns/${key}.txt`, url)));
    if (!file.ok || /html/.test(file.headers.get('content-type') ?? '')) return held({ towns: [] }, 3600);
    return held({ towns: townsIn(await file.text(), q, (url.searchParams.get('c') ?? 'US').slice(0, 2)) }, 86_400);
  }
  if (rest === '/weather') {
    const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(url.searchParams.get('at') ?? '');
    if (!m || Math.abs(+m[1]) > 90 || Math.abs(+m[2]) > 180) return bad('Not found.', 404);
    const from = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${(+m[1]).toFixed(1)}&lon=${(+m[2]).toFixed(1)}`;
    const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
    const had = await cache?.match(from);
    if (had) return new Response(had.body, had);
    const got = await fetch(from, { headers: { 'user-agent': 'Branded4Life/1.0 help@branded4life.net' } }).catch(() => null);
    if (!got?.ok) return bad('The forecast could not be read. Try again in a moment.', 502);
    const out = held({ hours: hoursIn(await got.json()) }, 1800);
    if (cache) ctx.waitUntil(cache.put(from, out.clone()));
    return out;
  }
  return bad('Not found.', 404);
}
