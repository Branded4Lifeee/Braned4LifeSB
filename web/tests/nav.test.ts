import { expect, it, vi } from 'vitest';
import { addressesIn, placesApi, placesIn } from '../worker/places';
import { partsIn, routeApi } from '../worker/route';
import { mapStyle, WANTS } from '../src/rooms/mapstyle';
import { SIGNS } from '../src/rooms/mapicons';
import { setHost } from '../src/rooms/host';
import { aloud, beside, boxed, Guide, measured, nearest, sampled, tilesOn, unpack, type Part } from '../src/rooms/nav';

await setHost({ country: 'US', state: null, books: [], verses: async () => [] } as never);
// A road east along 40° north for about 850 meters, then north for 1.1 km.
const road: [number, number][] = [[40, -105], [40, -104.995], [40, -104.99], [40.005, -104.99], [40.01, -104.99]];
const step = (i: number, now: string) => ({ k: 10, i, say: now, soon: now, now, then: `after ${now}`, km: 1, secs: 60, street: '' });
const part = (to = 'Grace'): Part => ({ km: 1.96, secs: 180, road, at: measured(road), steps: [step(0, 'Drive east.'), step(2, 'Turn left.'), step(4, 'Arrive.')], to });

it('reads a line as the server writes it', () => {
  // Three points, six digits after the point.
  const pack = (pts: number[][]) => { let a = 0, b = 0, s = ''; for (const [x, y] of pts) for (const d of [Math.round(x * 1e6) - a, Math.round(y * 1e6) - b]) { let v = d < 0 ? ~(d << 1) : d << 1; while (v >= 32) { s += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } s += String.fromCharCode(v + 63); if (s) (a === Math.round(x * 1e6) ? (b = Math.round(y * 1e6)) : (a = Math.round(x * 1e6))); } return s; };
  const pts = [[40.1, -105.2], [40.123456, -105.25], [39.9, -104.000001]];
  expect(unpack(pack(pts))).toEqual(pts);
});

it('speaks each turn once, and knows when it is off the road and when it is there', () => {
  const g = new Guide([part()]);
  let at = 0;
  const said: string[] = [];
  const go = (lat: number, lon: number) => { const n = g.step({ lat, lon }, (at += 3000)); if (n.say) said.push(n.say); return n; };
  expect(go(40, -104.9999)).toMatchObject({ off: false, step: { now: 'Turn left.' } });
  for (let x = -104.999; x < -104.9901; x += 0.0006) go(40.00005, x);
  for (let y = 40.0005; y < 40.0096; y += 0.0005) go(y, -104.99002);
  const end = go(40.00999, -104.99);
  expect(end).toMatchObject({ over: true, reached: 'Grace' });
  expect(said[0]).toBe('Drive east.');
  expect(said.filter((s) => s === 'Turn left.')).toHaveLength(1);
  expect(said.filter((s) => s.includes(': Turn left.'))).toHaveLength(1);
  const lost = new Guide([part()]);
  const off = [1, 2, 3].map((n) => lost.step({ lat: 40.003, lon: -104.997 }, n * 2000).off);
  expect(off).toEqual([false, false, true]);
});

it('goes on to the next part at a stop', () => {
  const back: Part = { ...part('Home'), road: [...road].reverse(), at: measured([...road].reverse()) };
  const g = new Guide([part(), back]);
  expect(g.step({ lat: 40.01, lon: -104.99 }, 1000)).toMatchObject({ reached: 'Grace', over: false });
  expect(g.step({ lat: 40.008, lon: -104.99 }, 9000)).toMatchObject({ reached: null, off: false });
});

it('finds what lies beside the road, in order', () => {
  const p = part();
  expect(nearest(p, { lat: 40.001, lon: -104.995 }).off).toBeCloseTo(0.11, 1);
  const on = beside([p], boxed([p]), { lat: 40.007, lon: -104.992 }, 1);
  expect(on!.along).toBeGreaterThan(1.5);
  expect(beside([p], boxed([p]), { lat: 40.2, lon: -104.9 }, 1)).toBeNull();
  expect(tilesOn([p], 1).sort()).toEqual(['39_-105', '39_-106', '40_-105', '40_-106']);
  expect(sampled([p], 'Here', 1).map((x) => x.name)).toEqual(['Here', '', 'Grace']);
});

it('says distances the way people do', () => {
  expect([0.1, 0.4, 0.8, 1.6, 5].map(aloud)).toEqual(['300 feet', 'a quarter mile', 'half a mile', 'one mile', '3.1 miles']);
});

it('asks for the road without saying who asks', async () => {
  const asked: { url: string; headers: Record<string, string> }[] = [];
  const answer = { trip: { legs: [{ summary: { length: 10, time: 600.4 }, shape: 'abc', maneuvers: [{ type: 10, begin_shape_index: 3, instruction: 'Turn right.', length: 1, time: 60 }] }] } };
  vi.stubGlobal('fetch', async (url: string, o: { headers: Record<string, string> }) => { asked.push({ url, headers: o.headers }); return url.includes('89') ? Response.json({ error_code: 154 }, { status: 400 }) : Response.json(answer); });
  const ask = (q: string) => routeApi(new Request(`https://x/route?${q}`, { headers: { 'cf-connecting-ip': '9.9.9.9', cookie: 's=1' } }));
  const r = await ask('p=40.1,-105.2;40.2,-105.3&by=motorcycle&back=1&l=es');
  expect(await r.json()).toEqual({ parts: partsIn(answer, true) });
  const sent = JSON.parse(decodeURIComponent(asked[0].url.split('json=')[1]));
  expect(sent).toMatchObject({ costing: 'motorcycle', language: 'es-ES', units: 'miles', costing_options: { motorcycle: { use_highways: 0.1 } } });
  expect(Object.keys(asked[0].headers).sort()).toEqual(['user-agent', 'x-client-id']);
  expect((await ask('p=40.1,-105.2')).status).toBe(404);
  expect((await ask('p=40.1,-105.2;99,1')).status).toBe(404);
  expect((await ask('p=40.1,-105.2;89,1')).status).toBe(422);
  vi.unstubAllGlobals();
});

it('draws each look of the map with layers of their own names, and a sign for all one can look for', () => {
  for (const look of ['day', 'night', 'above'] as const) for (const deep of [false, true]) {
    const s = mapStyle(look, deep), ids = s.layers.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of s.layers) if ('source' in l) expect(Object.keys(s.sources)).toContain(l.source);
  }
  for (const k of Object.values(WANTS).flat()) expect(SIGNS).toHaveProperty(k);
});

it('finds places and addresses without saying who asks, and only asks everywhere when told to', async () => {
  const f = (p: object, address: object) => ({ lat: '40.01', lon: '-105.27', ...p, address });
  const answer = [f({ name: 'Joe’s', type: 'cafe' }, { road: 'Pearl Street', house_number: '10', city: 'Boulder', state: 'Colorado', postcode: '80302', country: 'United States', country_code: 'us' }), f({ name: 'A hall', type: 'place_of_worship' }, {}), f({ type: 'house' }, { road: 'Hauptstraße', house_number: '5', city: 'Ulm', country: 'Deutschland', country_code: 'de' }), {}];
  expect(placesIn(answer)).toEqual([{ name: 'Joe’s', area: '10 Pearl Street, Boulder, Colorado 80302', what: 'cafe', lat: 40.01, lon: -105.27 }, { name: 'Hauptstraße 5', area: 'Ulm, Deutschland', what: 'house', lat: 40.01, lon: -105.27 }]);
  const census = { result: { addressMatches: [{ matchedAddress: '12 N MAIN ST NW, SALEM, OR, 97301', coordinates: { x: -123, y: 44.9 } }] } };
  expect(addressesIn(census)).toEqual([{ name: '12 N Main St NW', area: 'Salem, OR 97301', what: 'house', lat: 44.9, lon: -123 }]);
  const asked: { url: string; headers: Record<string, string> }[] = [];
  vi.stubGlobal('fetch', async (url: string, o: { headers: Record<string, string> }) => { asked.push({ url, headers: o.headers }); return Response.json(/census/.test(url) ? census : answer); });
  const ask = async (q: string) => { asked.length = 0; const r = await placesApi(new Request(`https://x/places?${q}`, { headers: { 'cf-connecting-ip': '9.9.9.9', cookie: 's=1' } })); return { status: r.status, places: ((await r.json()) as any).places }; };
  expect(await ask('q=joes coffee')).toEqual({ status: 200, places: [] });
  expect(asked).toEqual([]);
  expect((await ask('q=12 main st salem')).places).toHaveLength(1);
  expect(asked.map((x) => new URL(x.url).host)).toEqual(['geocoding.geo.census.gov']);
  expect((await ask('q=joe&go=1&n=40.01234,-105.27654&l=de')).places).toHaveLength(2);
  expect(asked[0].url).toMatch(/search\?q=joe&.*accept-language=de&viewbox=-105\.50,40\.15,/);
  expect(Object.keys(asked[0].headers)).toEqual(['user-agent']);
  expect((await ask('at=40.01234,-105.27654')).status).toBe(200);
  expect(asked[0].url).toContain('/reverse?');
  expect((await ask('q=j')).status).toBe(404);
  vi.unstubAllGlobals();
});
