// Phase 11: problem reports, the prayer circle, prayer pairs and asking a real person.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { sha256 } from '../worker/account';
import { messagesApi } from '../worker/messages';
import { circleApi } from '../worker/circle';
import { liveApi } from '../worker/things';
import { makePairs, pairsApi, pairsTick, shuffled, weekOf } from '../worker/pairs';
import { A_DAY, problemsApi, sigOf } from '../worker/problems';
import { endCall } from '../worker/calls';

const MONDAY = Date.UTC(2027, 0, 4, 15);
const DAY = 86_400_000;

async function setup(names = ['Ann', 'Ben', 'Cal', 'Dee', 'Eve']) {
  const db = fakeD1();
  const id = (n: string) => `user${n.toLowerCase()}0000`;
  const token = (n: string) => `token-${n.toLowerCase()}-${'x'.repeat(24)}`;
  for (const n of names) {
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(id(n), n, MONDAY, MONDAY);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${n}`, await sha256(token(n)), id(n), 'Phone', MONDAY, MONDAY);
  }
  const files = new Map<string, ArrayBuffer>();
  const sent: string[] = [];
  const calls = { idFromName: (n: string) => n, get: () => ({ fetch: async (r: Request) => (sent.push(`${r.method} ${r.headers.get('x-most') ?? '-'}`), new Response(null, { status: 204 })) }) };
  const env = { DB: db as never, CALLS: calls as never, SIEGE_ADMINS: id('Ann'), FILES: { put: async (k: string, v: ArrayBuffer) => void files.set(k, v), get: async (k: string) => (files.has(k) ? { body: new Response(files.get(k)).body } : null), delete: async () => {} } as never };
  const at = { now: MONDAY };
  const api = async (who: string | null, method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => {
    const r = new Request(`https://x/${path}`, { method, headers: { 'x-b4l': '1', ...(who ? { authorization: `Bearer ${token(who)}` } : {}), ...extra }, body: body ? JSON.stringify(body) : undefined });
    const [area, ...more] = path.split('/');
    const rest = more.length ? `/${more.join('/')}` : '';
    const a = area === 'circle' ? await circleApi(r, rest, env, undefined, at.now) : area === 'pairs' ? await pairsApi(r, rest, env, undefined, at.now) : area === 'problems' ? await problemsApi(r, rest, env, at.now) : area === 'live' ? await liveApi(r, rest, env, undefined, at.now) : await messagesApi(r, rest, env, at.now);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: a.status, data: (await a.json().catch(() => null)) as any };
  };
  const made = (await api('Ann', 'POST', 'messages/groups', { title: 'Tuesday' })).data;
  for (const n of names.slice(1)) await api(n, 'POST', `messages/join/${made.invite}`);
  const direct = async (a: string, b: string) => (await api(a, 'POST', 'messages/direct', { user: id(b) })).data.convo.id as string;
  return { db, env, api, at, id, direct, sent, group: made.convo.id as string };
}

describe('problem reports', () => {
  it('puts repeats together and lets only an admin read them', async () => {
    const { api } = await setup();
    const one = { app: 'app', version: '2.1.0', page: 'read/JHN.3', phone: 'Pixel 8', words: 'It froze', errors: ['RangeError (index): 12 of "John"'] };
    for (const d of ['a', 'b']) expect((await api(null, 'POST', 'problems', { ...one, errors: [`RangeError (index): ${d === 'a' ? 3 : 99} of "x${d}"`] }, { 'x-b4l-who': d })).status).toBe(201);
    await api(null, 'POST', 'problems', { app: 'web', version: '1', page: 'games', phone: '', shot: btoa('\xff\xd8\xff123') });
    expect((await api('Ben', 'GET', 'problems')).status).toBe(403);
    const got = (await api('Ann', 'GET', 'problems')).data.problems;
    expect(got).toHaveLength(2);
    expect(got[0]).toMatchObject({ count: 2, devices: 2 });
    expect(got[1].latest[0].shot).toBe(true);
    await api('Ann', 'POST', 'problems/done', { sig: got[0].sig });
    expect((await api('Ann', 'GET', 'problems')).data.problems).toHaveLength(1);
  });

  it('takes only so many a day from one device', async () => {
    const { api } = await setup();
    for (let i = 0; i < A_DAY; i++) expect((await api(null, 'POST', 'problems', { page: 'today' }, { 'x-b4l-who': 'a' })).status).toBe(201);
    expect((await api(null, 'POST', 'problems', { page: 'today' }, { 'x-b4l-who': 'a' })).status).toBe(429);
  });

  it('leaves names of things out of the mark', () => {
    expect(sigOf('/StudyBible/read/JHN.3', ['Bad "John" 3'])).toBe('read | Bad … #');
  });

  it('shows reported messages and can remove one', async () => {
    const { api, group } = await setup();
    const n = (await api('Ben', 'POST', `messages/c/${group}`, { text: 'rude' })).data.message.n;
    await api('Cal', 'POST', `messages/c/${group}/m/${n}/report`, { reason: 'mean' });
    const [r] = (await api('Ann', 'GET', 'problems/messages')).data.reports;
    expect(r).toMatchObject({ text: 'rude', author: 'Ben', reporter: 'Cal', there: true });
    await api('Ann', 'POST', `problems/messages/${r.id}`, { remove: true });
    expect((await api('Ann', 'GET', 'problems/messages')).data.reports).toEqual([]);
    expect((await api('Ben', 'GET', `messages/c/${group}`)).data.messages).toEqual([]);
  });
});

describe('prayer circle', () => {
  it('asks people one writes with, who must say yes, and stays out of every list', async () => {
    const { api, id, direct } = await setup();
    expect((await api('Ann', 'PUT', `circle/${id('Ben')}`)).status).toBe(403);
    await direct('Ann', 'Ben');
    await direct('Ann', 'Cal');
    await api('Ann', 'PUT', `circle/${id('Ben')}`);
    expect((await api('Ann', 'PUT', `circle/${id('Cal')}`)).data.people.map((p: { state: string }) => p.state)).toEqual(['asked', 'asked']);
    expect((await api('Dee', 'POST', `circle/${id('Ann')}/yes`)).status).toBe(404);
    expect((await api('Ben', 'GET', 'circle')).data.asking[0].name).toBe('Ann');
    for (const n of ['Ben', 'Cal']) await api(n, 'POST', `circle/${id('Ann')}/yes`);
    const mine = (await api('Ann', 'GET', 'circle')).data;
    expect(mine.people.map((p: { state: string }) => p.state)).toEqual(['in', 'in']);
    // Ben sees Ann, and not that Cal is in it too.
    const seen = (await api('Ben', 'GET', `messages/c/${mine.convo}`)).data;
    expect(seen.members.map((m: { name: string }) => m.name).sort()).toEqual(['Ann', 'Ben']);
    expect(seen.convo.circle).toMatch(/^[a-z0-9]{12}$/);
    expect((await api('Ben', 'GET', `live/convo/${mine.convo}`)).status).toBe(404);
    expect((await api('Ben', 'POST', `messages/c/${mine.convo}`, { text: 'hi' })).status).toBe(404);
    expect((await api('Ben', 'GET', 'messages')).data.convos.some((c: { id: string }) => c.id === mine.convo)).toBe(false);
  });

  it('rings everyone until one answers, for two people only', async () => {
    const { api, id, direct, db, sent } = await setup();
    for (const n of ['Ben', 'Cal']) {
      await direct('Ann', n);
      await api('Ann', 'PUT', `circle/${id(n)}`);
      await api(n, 'POST', `circle/${id('Ann')}/yes`);
    }
    const convo = (await api('Ann', 'GET', 'circle')).data.convo;
    expect((await api('Ben', 'POST', `messages/c/${convo}/call`, {})).status).toBe(404);
    expect((await api('Ann', 'POST', `messages/c/${convo}/call`, {})).status).toBe(201);
    for (const n of ['Ben', 'Cal']) expect((await api(n, 'GET', 'messages/unread')).data.calls[0]).toMatchObject({ convo, pray: true, title: 'Ann', group: false });
    // One saying no does not stop it for the others.
    await api('Cal', 'DELETE', `messages/c/${convo}/call`);
    expect(sent).toEqual([]);
    await api('Ben', 'GET', `messages/c/${convo}/call`, undefined, { upgrade: 'websocket' });
    expect(sent).toEqual(['GET 2']);
    db.raw.prepare('UPDATE calls SET answered = ?').run(MONDAY);
    expect((await api('Cal', 'GET', 'messages/unread')).data.calls).toEqual([]);
    await endCall(db as never, convo, MONDAY + 5000);
    expect((await api('Ben', 'GET', 'messages/unread')).data).toEqual({ unread: 0, calls: [] });
  });

  it('sends a prayer request to each in private', async () => {
    const { api, id, direct } = await setup();
    const c = await direct('Ann', 'Ben');
    await api('Ann', 'PUT', `circle/${id('Ben')}`);
    await api('Ben', 'POST', `circle/${id('Ann')}/yes`);
    expect((await api('Ann', 'POST', 'circle/request', { text: 'Pray for me' })).data.sent).toBe(1);
    expect((await api('Ben', 'GET', `messages/c/${c}`)).data.messages[0]).toMatchObject({ text: 'Pray for me', prayer: true });
  });
});

describe('prayer pairs', () => {
  it('shuffles without last week’s partner, with one group of three when odd', () => {
    const last = new Set(['a:b', 'c:d']);
    for (let i = 0; i < 40; i++) {
      const g = shuffled(['a', 'b', 'c', 'd'], last, new Set());
      for (const p of g) expect(last.has([...p].sort().join(':'))).toBe(false);
    }
    expect(shuffled(['a', 'b', 'c', 'd', 'e'], new Set(), new Set()).map((g) => g.length).sort()).toEqual([2, 3]);
    expect(shuffled(['a', 'b'], new Set(), new Set(['a:b']))).toEqual([]);
  });

  it('runs a week: the switch, Monday, requests, prayers, Friday', async () => {
    const { api, at, group, db, env, id } = await setup(['Ann', 'Ben', 'Cal']);
    expect((await api('Ben', 'PUT', `pairs/g/${group}`, { on: true })).status).toBe(403);
    await api('Ann', 'PUT', `pairs/g/${group}`, { on: true });
    for (const n of ['Ann', 'Ben']) await api(n, 'PUT', `pairs/g/${group}/me`, { in: true });
    await pairsTick(db as never, env, at.now);
    await pairsTick(db as never, env, at.now);
    const mine = (await api('Ann', 'GET', 'pairs')).data;
    expect(mine.closing).toBe(false);
    expect(mine.pairs).toHaveLength(1);
    expect((await api('Cal', 'GET', 'pairs')).data.pairs).toEqual([]);
    const pair = mine.pairs[0].id;
    await api('Ann', 'PUT', `pairs/${pair}`, { request: 'My exam' });
    expect((await api('Cal', 'PUT', `pairs/${pair}`, { request: 'x' })).status).toBe(404);
    expect((await api('Ben', 'POST', `pairs/${pair}/prayed`)).data.pairs[0]).toMatchObject({ with: [{ name: 'Ann', request: 'My exam' }] });
    at.now += 4 * DAY;
    await pairsTick(db as never, env, at.now);
    expect(db.raw.prepare('SELECT told FROM pairs').get()).toEqual({ told: 2 });
    expect((await api('Ann', 'PUT', `pairs/${pair}`, { changed: 'I passed' })).data.closing).toBe(true);
    expect(weekOf(at.now)).toBe('2027-01-04');
    // Next week is a new pair, and leaving the group leaves the pairs.
    at.now += 3 * DAY;
    expect(await makePairs(db as never, env, group, weekOf(at.now), at.now)).toBe(1);
    await api('Ben', 'DELETE', `messages/c/${group}/members/${id('Ben')}`);
    expect((await api('Ann', 'GET', 'pairs')).data.pairs).toEqual([]);
  });
});

describe('ask a real person', () => {
  it('sends an answer as a card and gives the replies back to the one who asked', async () => {
    const { api, direct } = await setup();
    const c = await direct('Ann', 'Ben');
    const sent = (await api('Ann', 'POST', `messages/c/${c}`, { text: 'Is this right?', ask: { key: 'conv1:5', q: 'Who wrote Hebrews?', a: 'No one knows.', refs: ['HEB 1:1'] } })).data.message;
    const [got] = (await api('Ben', 'GET', `messages/c/${c}`)).data.messages;
    expect(got.ask).toMatchObject({ q: 'Who wrote Hebrews?', refs: ['HEB 1:1'] });
    expect((await api('Ben', 'POST', `messages/c/${c}`, { re: sent.n, kind: 'agree' })).data.message).toMatchObject({ text: 'I agree.', re: { n: sent.n, kind: 'agree' } });
    expect((await api('Ben', 'POST', `messages/c/${c}`, { re: 9999, kind: 'agree' })).status).toBe(404);
    expect((await api('Ann', 'GET', 'messages/asks')).data.asks).toMatchObject([{ key: 'conv1:5', convo: c, replies: [{ from: 'Ben', kind: 'agree' }] }]);
    expect((await api('Ben', 'GET', 'messages/asks')).data.asks).toEqual([]);
  });
});
