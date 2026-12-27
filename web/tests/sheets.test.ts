import { expect, it } from 'vitest';
import { homeTick, sheetsApi, tidySheets, wanted } from '../worker/sheets';
import { fakeD1 } from './d1';

const ask = async (DB: unknown, path: string, body: unknown, now?: number) => {
  const r = await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB } as never, now);
  return { status: r.status, data: (await r.json()) as any };
};

it('a group order: each sees their own line, the maker sees all', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'crew', title: 'Black shirts', about: { item: 'Shirt', sizes: ['M', 'L'], evil: 'x' } })).data;
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', size: 'M', count: '1' } })).data;
  await ask(db, `/${made.id}/line`, { data: { name: 'Bo', size: 'L', count: '2' } });
  expect((await ask(db, `/${made.id}/line`, { data: { name: 'Cy' } })).status).toBe(400);
  const stranger = (await ask(db, `/${made.id}`, {})).data;
  expect(stranger).toMatchObject({ count: 2, lines: [], mine: false, about: { item: 'Shirt', sizes: ['M', 'L'] } });
  expect(stranger.about.evil).toBeUndefined();
  expect((await ask(db, `/${made.id}`, { me: ann.me })).data.lines).toMatchObject([{ n: 1, me: true, name: 'Ann', size: 'M', count: '1' }]);
  await ask(db, `/${made.id}/line`, { me: ann.me, data: { name: 'Ann', size: 'L', count: '3' } });
  const all = (await ask(db, `/${made.id}`, { key: made.key })).data;
  expect(all.lines.map((l: any) => [l.name, l.size, l.count])).toEqual([['Ann', 'L', '3'], ['Bo', 'L', '2']]);
});

it('only the maker changes or ends it, and it erases itself', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'crew', title: 'Shirts', about: {} })).data;
  expect((await ask(db, `/${made.id}/end`, { key: 'no' })).status).toBe(403);
  expect((await ask(db, `/${made.id}/unline`, {})).status).toBe(403);
  await tidySheets(db as never, Date.now() + 100 * 86_400_000);
  expect((await ask(db, `/${made.id}`, {})).status).toBe(200);
  await tidySheets(db as never, Date.now() + 130 * 86_400_000);
  expect((await ask(db, `/${made.id}`, {})).status).toBe(404);
  expect((await ask(db, '', { kind: 'nope', title: 'x' })).status).toBe(400);
});

it('counts how many are wanted', () => {
  expect(wanted(['Bread|2', 'Greeter'], 'Bread')).toBe(2);
  expect(wanted(['Bread|2', 'Greeter'], 'Greeter')).toBe(1);
  expect(wanted(['Bread|2'], 'Milk')).toBe(0);
});

it('serving: a job runs out, and can be handed on', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'serve', title: 'Sundays', about: { jobs: ['2027-01-03 Greeter', '2027-01-03 Kids|2'] } })).data;
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', job: '2027-01-03 Greeter' } })).data;
  expect((await ask(db, `/${made.id}/line`, { data: { name: 'Bo', job: '2027-01-03 Greeter' } })).status).toBe(409);
  const two = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', job: '2027-01-03 Kids' } })).data;
  expect((await ask(db, `/${made.id}/take`, { n: 1, data: { name: 'Bo' } })).status).toBe(409);
  await ask(db, `/${made.id}/line`, { me: ann.me, n: 1, data: { name: 'Ann', job: '2027-01-03 Greeter', swap: '1' } });
  const bo = (await ask(db, `/${made.id}/take`, { n: 1, data: { name: 'Bo' } })).data;
  const seen = (await ask(db, `/${made.id}`, { me: [bo.me] })).data.lines;
  expect(seen.map((l: any) => [l.name, l.job, l.me, l.swap])).toEqual([['Bo', '2027-01-03 Greeter', true, undefined], ['Ann', '2027-01-03 Kids', false, undefined]]);
  expect((await ask(db, `/${made.id}`, { me: [ann.me, two.me] })).data.lines[0].me).toBe(false);
});

it('the prayer desk: only the maker reads the requests and gives them out', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'desk', title: 'Prayer', about: {} })).data;
  const one = (await ask(db, `/${made.id}/line`, { data: { text: 'My brother', who: 'evil' } })).data;
  expect((await ask(db, `/${made.id}`, {})).data.lines).toEqual([]);
  expect((await ask(db, `/${made.id}/note`, { n: 1, data: { who: 'Lou' } })).status).toBe(403);
  await ask(db, `/${made.id}/note`, { key: made.key, n: 1, data: { who: 'Lou' } });
  expect((await ask(db, `/${made.id}`, { key: made.key })).data.lines[0]).toMatchObject({ text: 'My brother', who: 'Lou' });
  expect((await ask(db, `/${made.id}`, { me: one.me })).data.lines[0].who).toBeUndefined();
});

it('a list anyone can find waits until it was looked at, and keeps the meeting place for those told yes', async () => {
  const db = fakeD1();
  const about = { what: 'group', area: 'North side', spot: '40.71283,-74.00602', words: 'Bikers and friends', place: '12 Oak St', meet: '12 Oak St, side door' };
  const made = (await ask(db, '', { kind: 'near', title: 'Tuesday group', about })).data;
  expect((await ask(db, '/near', {})).data.all).toEqual([]);
  expect((await ask(db, `/${made.id}/show`, { yes: true })).status).toBe(403);
  await db.prepare('UPDATE sheets SET listed = 2').run();
  expect((await ask(db, '/near', {})).data.all).toEqual([{ id: made.id, title: 'Tuesday group', what: 'group', area: 'North side', spot: '40.7,-74.0', words: 'Bikers and friends' }]);
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', reach: '555 0100' } })).data;
  const seen = async (b: object) => (await ask(db, `/${made.id}`, b)).data;
  expect((await seen({})).lines).toEqual([]);
  expect((await seen({ me: ann.me })).about.meet).toBeUndefined();
  await ask(db, `/${made.id}/note`, { key: made.key, n: 1, data: { yes: '1' } });
  expect((await seen({ me: ann.me })).about.meet).toBe('12 Oak St, side door');
  expect((await seen({})).about.meet).toBeUndefined();
  // New words are looked at again.
  await ask(db, `/${made.id}/change`, { key: made.key, title: 'Tuesday group', about: { ...about, words: 'Something else' } });
  expect((await ask(db, '/near', {})).data.all).toEqual([]);
});

it('counts what people bring to a place, not how many bring it', async () => {
  const db = fakeD1();
  const { id } = (await ask(db, '', { kind: 'place', title: 'Hope House', about: { needs: ['Socks|10'] } })).data;
  expect((await ask(db, `/${id}/line`, { data: { name: 'Ann', thing: 'Socks', count: '6' } })).status).toBe(200);
  expect((await ask(db, `/${id}/line`, { data: { name: 'Bo', thing: 'Socks', count: '5' } })).status).toBe(409);
  expect((await ask(db, `/${id}/line`, { data: { name: 'Bo', thing: 'Socks', count: '4' } })).status).toBe(200);
});

it('takes one recording for each verse of a chain, by a ticket used once', async () => {
  const db = fakeD1();
  const kept = new Map<string, ArrayBuffer>();
  const FILES = { put: async (k: string, v: ArrayBuffer) => void kept.set(k, v instanceof ArrayBuffer ? v : await new Response(v).arrayBuffer()), get: async (k: string) => (kept.has(k) ? { body: new Response(kept.get(k)).body, httpMetadata: { contentType: 'audio/webm' } } : null), delete: async (k: string) => void kept.delete(k), list: async () => ({ objects: [...kept.keys()].map((key) => ({ key, uploaded: new Date(0) })), truncated: false }) };
  const { id } = (await ask(db, '', { kind: 'chain', title: 'Psalm 1', about: { ref: 'PSA 1', parts: ['1', '2'] } })).data;
  const mine = (await ask(db, `/${id}/line`, { data: { name: 'Ann', part: '1' } })).data;
  const send = () => sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'content-type': 'audio/webm' }, body: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) }), `/${id}/sound/${mine.ticket}`, { DB: db, FILES } as never);
  expect((await send()).status).toBe(200);
  expect((await send()).status).toBe(404);
  const { sound, ticket } = (await ask(db, `/${id}`, {})).data.lines[0];
  expect(ticket).toBeUndefined();
  expect((await sheetsApi(new Request('https://x/'), `/${id}/sound/${sound}`, { DB: db, FILES } as never)).headers.get('content-type')).toBe('audio/webm');
  await tidySheets(db as never, Date.now(), FILES as never);
  expect(kept.size).toBe(1);
  await tidySheets(db as never, Date.now() + 200 * 86_400_000, FILES as never);
  expect(kept.size).toBe(0);
});

it('asks once who is not home, after the time they gave', async () => {
  const db = fakeD1();
  const due = Date.now() + 3_600_000;
  const { id } = (await ask(db, '', { kind: 'home', title: 'Sunday ride', about: { due: String(due) }, ends: due + 86_400_000 })).data;
  const waits = async () => (await db.prepare('SELECT due FROM sheets WHERE id = ?').bind(id).first<{ due: number | null }>())!.due;
  await homeTick(db as never, {}, due - 1);
  expect(await waits()).toBe(due);
  await homeTick(db as never, {}, due + 1);
  expect(await waits()).toBeNull();
});

it('the fire counts chapters by the hour, and keeps only the last two days of them', async () => {
  const DB = fakeD1(), t0 = 1_800_000_000_000;
  const go = async (add: number, now: number) => (await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify({ add }) }), '/fire', { DB } as never, now)).json() as Promise<{ hours: number[]; all: number; since: number }>;
  expect((await go(0, t0)).all).toBe(0);
  await go(9, t0);
  const next = await go(500, t0 + 3_600_000);
  expect(next.hours.slice(-2)).toEqual([9, 20]);
  const late = await go(0, t0 + 60 * 3_600_000);
  expect([late.all, late.since, Math.max(...late.hours)]).toEqual([29, t0, 0]);
});
