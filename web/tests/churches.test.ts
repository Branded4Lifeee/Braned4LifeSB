import { afterEach, expect, it, vi } from 'vitest';
import * as account from '../worker/account';
import * as access from '../worker/siege/access';
import { churchesApi, lineOf, matching, without } from '../worker/churches';
import { sheetsApi } from '../worker/sheets';
import { ANY, byName, churchesIn, letter, counted, fitting, tilesAround, townOf } from '../src/rooms/churches';
import { fakeD1 } from './d1';

const FILE = ['n1|First Baptist Church|39.7000|-104.9000|baptist|1 Main Street|Denver|CO|80202|(303) 555-0100|https://fbc.example|Su 10:00|w', 'w2|Iglesia de Dios|39.7100|-104.9100|pentecostal||Aurora|CO||||||es', 'w3|St. Mark|39.8000|-104.9500||||CO', ''].join('\n');
const ASSETS = { fetch: async (r: Request) => (r.url.endsWith('/churches/39_-105.txt') ? new Response(FILE, { headers: { 'content-type': 'text/plain' } }) : new Response('<html>', { status: 404 })) };
const ask = async (DB: unknown, method: string, path: string, body?: unknown, ip = '1') => {
  const r = await churchesApi(new Request(`https://x${path}`, { method, headers: { 'x-b4l': '1', 'cf-connecting-ip': ip }, body: body ? JSON.stringify(body) : undefined }), path, { DB, ASSETS } as never);
  return { status: r.status, data: (await r.json()) as any };
};
const ids = (r: { data: { list: string } }) => churchesIn(r.data.list, '39_-105').map((c) => c.id);

it('reads a line, and filters by kind, town, language and words', () => {
  const all = churchesIn(FILE, '39_-105');
  expect(all[0]).toMatchObject({ id: 'n1', kind: 'baptist', zip: '80202', step: true, langs: [] });
  expect(all[2]).toMatchObject({ kind: '', town: '', langs: [] });
  const got = (w: Partial<typeof ANY>) => fitting(all, { ...ANY, ...w }).map((c) => c.id);
  expect(got({})).toEqual(['n1', 'w2', 'w3']);
  expect(got({ kind: '' })).toEqual(['w3']);
  expect(got({ town: 'Aurora, CO' })).toEqual(['w2']);
  expect(got({ lang: 'es' })).toEqual(['w2']);
  expect(got({ reach: true, times: true, step: true })).toEqual(['n1']);
  expect(got({ text: 'saint mark' })).toEqual(['w3']);
  expect(got({ text: 'main 80202' })).toEqual(['n1']);
  expect(counted(fitting(all, { ...ANY, kind: 'baptist' }, 'kind'), (c) => c.kind)).toHaveLength(3);
  expect(townOf(all[2])).toBe('CO');
});

it('asks for every square the circle touches', () => {
  expect(tilesAround({ lat: 39.5, lon: -104.5 }, 8)).toEqual(['39_-105']);
  expect(tilesAround({ lat: 39.99, lon: -104.01 }, 8).sort()).toEqual(['39_-104', '39_-105', '40_-104', '40_-105']);
});

const signIn = async (db: ReturnType<typeof fakeD1>) => {
  vi.spyOn(account, 'currentSession').mockResolvedValue({ user: 'own' } as never);
  vi.spyOn(access, 'isAdmin').mockResolvedValue(true);
  return db;
};
afterEach(() => vi.restoreAllMocks());

it('nobody but an admin takes a church off or puts it back', async () => {
  const db = fakeD1();
  expect(ids(await ask(db, 'GET', '/39_-105'))).toEqual(['n1', 'w2', 'w3']);
  expect((await ask(db, 'GET', '/10_10')).data.list).toBe('');
  expect((await ask(db, 'GET', '/may')).data).toEqual({ admin: false });
  for (const [m, p] of [['POST', '/off'], ['POST', '/back'], ['GET', '/off']]) expect((await ask(db, m, p, m === 'POST' ? { id: 'w2', tile: '39_-105' } : undefined)).status).toBe(403);
  expect(ids(await ask(db, 'GET', '/39_-105'))).toContain('w2');
  await signIn(db);
  expect((await ask(db, 'GET', '/may')).data).toEqual({ admin: true });
  expect((await ask(db, 'POST', '/off', { id: 'n9', tile: '39_-105' })).status).toBe(404);
  await ask(db, 'POST', '/off', { id: 'w2', tile: '39_-105' });
  expect(ids(await ask(db, 'GET', '/39_-105'))).toEqual(['n1', 'w3']);
  expect((await ask(db, 'GET', '/off')).data.off).toMatchObject([{ id: 'w2', name: 'Iglesia de Dios' }]);
  await ask(db, 'POST', '/back', { id: 'w2' });
  expect(ids(await ask(db, 'GET', '/39_-105'))).toContain('w2');
  // It stays off when the map gives it another number.
  expect(without('n77|Iglesia de Dios|39.7101|-104.9101', [{ id: 'w2', name: 'Iglesia de Dios', lat: 39.71, lon: -104.91 }])).toBe('');
});

it('erasing a page takes the church off only for someone the owner said yes to', async () => {
  const db = fakeD1();
  const sheet = async (path: string, body: unknown) => (await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB: db } as never)).json() as Promise<any>;
  const claim = () => sheet('', { kind: 'near', title: 'First Baptist Church', about: { what: 'church', osm: 'n1', proof: 'x' } });
  const stranger = await claim();
  await sheet(`/${stranger.id}/end`, { key: stranger.key });
  expect(ids(await ask(db, 'GET', '/39_-105'))).toContain('n1');
  const head = await claim();
  await signIn(db);
  await sheet(`/${head.id}/show`, { yes: true });
  await sheet(`/${head.id}/end`, { key: head.key });
  expect(ids(await ask(db, 'GET', '/39_-105'))).toEqual(['w2', 'w3']);
});

it('a church someone spoke for leaves the public list only after a yes, and how to check it stays hidden', async () => {
  const db = fakeD1();
  const sheet = async (path: string, body: unknown) => (await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB: db } as never)).json() as Promise<any>;
  const made = await sheet('', { kind: 'near', title: 'First Baptist Church', about: { what: 'church', area: 'Denver, CO', osm: 'n1', proof: 'Pastor, 303', site: 'javascript:alert(1)' } });
  expect(ids(await ask(db, 'GET', '/39_-105'))).toContain('n1');
  expect((await sheet('/near', {})).all).toEqual([]);
  await db.prepare('UPDATE sheets SET listed = 2').run();
  expect(ids(await ask(db, 'GET', '/39_-105'))).toEqual(['w2', 'w3']);
  const [one] = (await sheet('/near', {})).all;
  expect(one.osm).toBe('n1');
  expect(one.proof).toBeUndefined();
  expect(one.site).toBeUndefined();
  expect((await sheet(`/${made.id}`, {})).about.proof).toBeUndefined();
  expect((await sheet(`/${made.id}`, { key: made.key })).about.proof).toBe('Pastor, 303');
});

it('files names from A to Z without the article, numbers apart', () => {
  const all = churchesIn(['1|The Rock|1|1', '2|Ágape|1|1', '3|1st Baptist|1|1', '4|Zion|1|1'].join('\n'), '');
  expect(byName(all).map((c) => [letter(c), c.name])).toEqual([['#', '1st Baptist'], ['A', 'Ágape'], ['R', 'The Rock'], ['Z', 'Zion']]);
});

it('finds by name and town, with the closest name or the nearest first', () => {
  const rows = ['n1|Calvary Chapel of Aurora|39.7|-104.8|||Aurora|CO', 'n2|Calvary|33.0|-97.0|||Dallas|TX', 'n3|St. Mark’s|39.7|-105.0|||Denver|CO', 'n1|Calvary Chapel of Aurora|39.7|-104.8|||Aurora|CO'].join('\n');
  const ids2 = (q: string, near?: [number, number]) => matching(rows, q, near).map((l) => l.split('|')[0]);
  expect(ids2('calvary')).toEqual(['n2', 'n1']);
  expect(ids2('calvary', [39.5, -104.5])).toEqual(['n1', 'n2']);
  expect(ids2('calv aurora')).toEqual(['n1']);
  expect(ids2('saint marks')).toEqual(['n3']);
  expect(ids2('grace')).toEqual([]);
});

it('a church sent in shows only after an admin says yes', async () => {
  const db = fakeD1();
  const one = { name: 'House | of Hope', lat: 39.5, lon: -104.5, state: 'co', town: 'Parker', site: 'https://hope.example', phone: 'call me', kind: 'nope', note: 'I go there' };
  expect(lineOf({ ...one, lat: 91 })).toBeNull();
  expect(lineOf({ ...one, state: '' })).toBeNull();
  expect((await ask(db, 'POST', '/add', one)).status).toBe(201);
  expect((await ask(db, 'GET', '/39_-105')).data.list).not.toContain('Hope');
  expect((await ask(db, 'GET', '/sent')).status).toBe(403);
  expect((await ask(db, 'POST', '/sent', { n: 1, yes: true })).status).toBe(403);
  await signIn(db);
  const waiting = (await ask(db, 'GET', '/sent')).data.sent;
  expect(waiting).toMatchObject([{ n: 1, line: 'House of Hope|39.5000|-104.5000|||Parker|CO|||https://hope.example', note: 'I go there' }]);
  await ask(db, 'POST', '/sent', { n: 1, yes: true });
  for (const p of ['/39_-105', '/in/CO', '/find?q=hope']) expect((await churchesApi(new Request(`https://x${p}`), p.split('?')[0], { DB: db, ASSETS } as never).then((r) => r.json()) as any).list).toContain('u1|House of Hope');
  // An admin can take it off again like any other.
  await ask(db, 'POST', '/off', { id: 'u1', tile: '39_-105' });
  expect((await ask(db, 'GET', '/39_-105')).data.list).not.toContain('Hope');
});
