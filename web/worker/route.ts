// The road from one place to another, under /StudyBible/api/way/route
// (notes/CHURCHES.md, "The map and the way there").
//
//   GET /route?p=39.74,-104.99;40.01,-105.27&by=car|motorcycle|walk[&back=1][&l=es][&u=km]
//
// The roads are OpenStreetMap's, worked out by Valhalla on the server the
// German OpenStreetMap association keeps open to all. It is asked from here, so
// it learns the two places and neither who asks nor from where. Nothing is
// kept. It asks apps to say who they are (x-client-id) and to go easy.
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });
const LANGS: Record<string, string> = { es: 'es-ES', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', vi: 'vi-VN' };
const BY: Record<string, string> = { car: 'auto', motorcycle: 'motorcycle', walk: 'pedestrian' };
const FROM = 'https://valhalla1.openstreetmap.de/route';

export interface Step { /** What kind of turn, in Valhalla's numbers. */ k: number; /** Where on the line it is. */ i: number; say: string; soon: string; now: string; then: string; km: number; secs: number; street: string }
export interface Part { km: number; secs: number; line: string; steps: Step[] }

/** What the phone needs of the answer, and no more. */
export function partsIn(x: any, miles: boolean): Part[] {
  const k = miles ? 1.609344 : 1;
  const words = (s: unknown) => (typeof s === 'string' ? s.slice(0, 300) : '');
  const km = (n: unknown) => Math.round((Number(n) || 0) * k * 1000) / 1000;
  return (x?.trip?.legs ?? []).map((l: any) => ({
    km: km(l.summary?.length), secs: Math.round(l.summary?.time ?? 0), line: String(l.shape ?? ''),
    steps: (l.maneuvers ?? []).map((m: any) => ({ k: Number(m.type) || 0, i: Number(m.begin_shape_index) || 0, say: words(m.instruction), soon: words(m.verbal_transition_alert_instruction ?? m.instruction), now: words(m.verbal_pre_transition_instruction ?? m.instruction), then: words(m.verbal_post_transition_instruction), km: km(m.length), secs: Math.round(m.time ?? 0), street: words((m.street_names ?? [])[0]) })),
  }));
}

export async function routeApi(request: Request): Promise<Response> {
  const q = new URL(request.url).searchParams;
  const places = (q.get('p') ?? '').split(';').map((s) => /^(-?\d{1,2}(?:\.\d{1,6})?),(-?\d{1,3}(?:\.\d{1,6})?)$/.exec(s)).map((m) => (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null));
  if (places.length < 2 || places.length > 12 || places.some((p) => !p)) return fail('Not found.', 404);
  const costing = Object.hasOwn(BY, q.get('by') ?? '') ? BY[q.get('by')!] : 'auto';
  const miles = q.get('u') !== 'km';
  const ask = {
    // A stop is a stop: each part of the road ends there.
    locations: places.map((p) => ({ ...p, type: 'break' })), costing, units: miles ? 'miles' : 'kilometers', language: LANGS[q.get('l') ?? ''] ?? 'en-US',
    ...(q.get('back') && costing !== 'pedestrian' ? { costing_options: { [costing]: { use_highways: 0.1 } } } : {}),
  };
  const got = await fetch(`${FROM}?json=${encodeURIComponent(JSON.stringify(ask))}`, { headers: { 'x-client-id': 'branded4life.net', 'user-agent': 'Branded4Life/1.0 help@branded4life.net' }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const data: any = await got?.json().catch(() => null);
  if (got?.ok && data?.trip) return Response.json({ parts: partsIn(data, miles) }, { headers: { 'cache-control': 'no-store' } });
  // 154: farther than it goes. 170, 171, 442: no road between them.
  if (data?.error_code === 154) return fail('That is too far for one road. Put in fewer stops, or go part of the way first.', 422);
  if (got && got.status >= 400 && got.status < 500 && got.status !== 429) return fail('No road was found between these places.', 422);
  return fail('The directions could not be read. Try again in a moment.', 502);
}
