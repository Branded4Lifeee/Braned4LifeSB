import { expect, it } from 'vitest';
import { note } from '../src/rooms/rumble';
import { sheetsApi } from '../worker/sheets';
import { hoursIn, townsIn } from '../worker/way';
import { fakeD1 } from './d1';

const ask = async (DB: unknown, path: string, body: unknown, now?: number) => {
  const r = await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB } as never, now);
  return { status: r.status, data: (await r.json()) as any };
};

it('riding together: one call writes my place and brings everyone', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'pack', title: 'Saturday', about: { step: 'gather', round: '0' } })).data;
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann' } })).data;
  const bo = (await ask(db, `/${made.id}/line`, { data: { name: 'Bo', at: '39.1,-104.5' } })).data;
  const r = (await ask(db, `/${made.id}/at`, { me: ann.me, n: ann.n, data: { name: 'Ann', at: '39.12345,-104.50000', seen: '5' } })).data;
  expect(r.lines).toMatchObject([{ n: 1, me: true, name: 'Ann', at: '39.12345,-104.50000' }, { n: 2, me: false, name: 'Bo' }]);
  expect(JSON.stringify(r.lines)).not.toContain(r.ticket);
  expect(r.ticket).toHaveLength(24);
  // Someone else's line stays as it is.
  await ask(db, `/${made.id}/at`, { me: bo.me, n: ann.n, data: { name: 'Evil' } });
  expect((await ask(db, `/${made.id}`, {})).data.lines[0].name).toBe('Ann');
  await ask(db, `/${made.id}/end`, { key: made.key });
  expect((await ask(db, `/${made.id}/at`, { me: ann.me, n: 1, data: { name: 'Ann' } })).status).toBe(404);
});

it('a card on the road says where it was only roughly', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'passed', title: 'Card', about: {} })).data;
  await ask(db, `/${made.id}/line`, { data: { name: 'Ann', where: 'The river', spot: '39.12345,-104.56789' } });
  expect((await ask(db, `/${made.id}`, {})).data.lines[0].spot).toBe('39.1,-104.6');
});

it('towns by their first letters, the own country first', () => {
  const file = 'Paris||FR|48.85|2.35\nParis|TX|US|33.66|-95.56\nParma||IT|44.80|10.33\nPériers||FR|49.18|-1.41';
  expect(townsIn(file, 'par', 'US').map((x) => x.area)).toEqual(['TX', 'FR', 'IT']);
  expect(townsIn(file, 'Paris, tx', 'US')).toEqual([{ name: 'Paris', area: 'TX', lat: 33.66, lon: -95.56 }]);
  expect(townsIn(file, 'perie', 'FR')).toHaveLength(1);
});

it('the hours of a forecast', () => {
  const at = (h: number, next: object) => ({ time: `2027-01-01T0${h}:00:00Z`, data: { instant: { details: { air_temperature: 3, wind_speed: 4, wind_from_direction: 90 } }, ...next } });
  expect(hoursIn({ properties: { timeseries: [at(1, { next_1_hours: { summary: { symbol_code: 'rain_day' }, details: { precipitation_amount: 1.2 } } }), at(2, { next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 3 } } }), at(3, {})] } })).toMatchObject([{ rain: 1.2, sky: 'rain' }, { rain: 0.5, sky: 'cloudy' }]);
});

it('finds the note of an engine, and none in a hiss', () => {
  const make = (f: (t: number) => number) => Float32Array.from({ length: 8192 }, (_, i) => f(i / 48000));
  const engine = make((t) => 0.2 * Math.sin(2 * Math.PI * 62 * t) + 0.15 * Math.sin(2 * Math.PI * 124 * t) + 0.08 * Math.sin(2 * Math.PI * 186 * t));
  expect(Math.abs(note(engine, 48000) - 62)).toBeLessThan(2);
  let r = 7; expect(note(make(() => { r = (r * 16807) % 2147483647; return r / 2147483647 - 0.5; }), 48000)).toBe(0);
  expect(note(make(() => 0), 48000)).toBe(0);
});
