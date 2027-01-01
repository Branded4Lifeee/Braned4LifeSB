// Live together: what a room keeps and shows, what groups make, and push.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { sha256 } from '../worker/account';
import { messagesApi } from '../worker/messages';
import { liveApi, daily, mayRun } from '../worker/things';
import { apply, newRoom, viewFor, type Person } from '../worker/roomstate';
import { lockFor, pushApi, pushHost, vapid } from '../worker/push';
import { BIBLE } from '../worker/bible';

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

async function setup(names = ['Ann', 'Ben', 'Cal']) {
  const db = fakeD1();
  const token = (n: string) => `token-${n.toLowerCase()}-${'x'.repeat(24)}`;
  const id = (n: string) => `user${n.toLowerCase()}0000`;
  for (const n of names) {
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(id(n), n, NOW, NOW);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${n}`, await sha256(token(n)), id(n), 'Phone', NOW, NOW);
  }
  const files = new Map<string, ArrayBuffer>();
  const env = { DB: db as never, FILES: { put: async (k: string, v: ArrayBuffer) => void files.set(k, v), get: async (k: string) => (files.has(k) ? { body: new Response(files.get(k)).body } : null), delete: async (k: string) => void files.delete(k) } as never };
  const at = { now: NOW };
  const api = (run: typeof liveApi | typeof messagesApi, base: string) => async (who: string | null, method: string, path: string, body?: unknown) => {
    const headers: Record<string, string> = who?.startsWith('anon') ? { 'x-b4l-who': who.padEnd(16, '0'), 'x-b4l': '1' } : who ? { authorization: `Bearer ${token(who)}` } : { 'x-b4l': '1' };
    const r = body instanceof Uint8Array
      ? new Request(`https://x${base}${path}`, { method, headers: { ...headers, 'content-type': 'audio/webm;codecs=opus' }, body: body as never })
      : new Request(`https://x${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const a = run === liveApi ? await liveApi(r, path.split('?')[0], env, undefined, at.now) : await messagesApi(r, path.split('?')[0], env, at.now);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: a.status, data: (await a.json().catch(() => null)) as any };
  };
  const live = api(liveApi, '/api/live');
  const talk = api(messagesApi, '/api/messages');
  const made = (await talk('Ann', 'POST', '/groups', { title: 'Tuesday' })).data;
  for (const n of names.slice(1, 2)) await talk(n, 'POST', `/join/${made.invite}`);
  return { db, live, talk, group: made.convo.id as string, id, at, files, token, env };
}

describe('live rooms', () => {
  const host: Person = { id: 'h'.repeat(16), name: 'Ann', host: true };
  const ben: Person = { id: 'b'.repeat(16), name: 'Ben', host: false };
  const room = () => newRoom('Sunday', 'sermon', 'secret', NOW);

  it('only the leader moves the room', () => {
    const r = room();
    expect(apply(r, ben, { t: 'place', book: 1, chapter: 1, verse: 1 }, NOW)).toBe(false);
    expect(apply(r, host, { t: 'place', book: 1, chapter: 1, verse: 1 }, NOW)).toBe(true);
    expect(viewFor(r, ben, [host, ben], NOW).place).toEqual({ book: 1, chapter: 1, verse: 1 });
    expect(JSON.stringify(viewFor(r, host, [host, ben], NOW))).not.toContain('secret');
  });

  it('counts one vote each, and takes questions only when asked for', () => {
    const r = room();
    apply(r, host, { t: 'poll', q: 'Who?', options: ['A', 'B'] }, NOW);
    apply(r, ben, { t: 'vote', o: 0 }, NOW);
    apply(r, ben, { t: 'vote', o: 1 }, NOW);
    expect(viewFor(r, ben, [ben], NOW).poll).toMatchObject({ counts: [0, 1], mine: 1 });
    expect(apply(r, ben, { t: 'ask', text: 'Why?' }, NOW)).toBe(false);
    apply(r, host, { t: 'asking', on: true }, NOW);
    expect(apply(r, ben, { t: 'ask', text: 'Why?' }, NOW)).toBe(true);
    expect(viewFor(r, host, [ben], NOW).questions[0]).toMatchObject({ text: 'Why?', votes: 1, voted: false });
  });

  it('hides a quiz answer until it is shown, then scores it', () => {
    const r = room();
    apply(r, host, { t: 'quiz', q: 'First?', options: ['Light', 'Land'], answer: 0, seconds: 20 }, NOW);
    expect(viewFor(r, ben, [ben], NOW).quiz).not.toHaveProperty('answer');
    expect(apply(r, ben, { t: 'pick', o: 0 }, NOW + 1500)).toBe(true);
    expect(apply(r, ben, { t: 'pick', o: 1 }, NOW + 1600)).toBe(false);
    apply(r, host, { t: 'reveal' }, NOW + 5000);
    apply(r, host, { t: 'reveal' }, NOW + 5001);
    expect(viewFor(r, ben, [ben], NOW)).toMatchObject({ quiz: { answer: 0, won: 150 }, scores: [{ name: 'Ben', points: 150, mine: true }] });
  });
});

describe('groups', () => {
  it('a need is taken by one person', async () => {
    const { live, group } = await setup();
    const { id } = (await live('Ann', 'POST', `/convo/${group}/need`, { title: 'A ride on Sunday' })).data;
    expect((await live('Cal', 'PUT', `/thing/${id}/taken`)).status).toBe(404);
    expect((await live('Ben', 'PUT', `/thing/${id}/taken`)).status).toBe(200);
    expect((await live('Ann', 'PUT', `/thing/${id}/taken`)).status).toBe(409);
    expect((await live('Cal', 'GET', `/convo/${group}`)).status).toBe(404);
  });

  it('a relay opens a chapter at a time, by turns', async () => {
    const { live, group } = await setup();
    const { id } = (await live('Ann', 'POST', `/convo/${group}/relay`, { book: BIBLE[7][0] })).data;
    expect((await live('Ann', 'PUT', `/thing/${id}/2`)).status).toBe(409);
    expect((await live('Ann', 'PUT', `/thing/${id}/1`)).status).toBe(200);
    expect((await live('Ann', 'PUT', `/thing/${id}/2`)).status).toBe(409);
    expect((await live('Ben', 'PUT', `/thing/${id}/2`)).status).toBe(200);
    expect(mayRun([{ user: 'a', at: 0 }], 'a', 2, DAY)).toBe(true);
  });

  it('pairs are seen by the pair and the leaders only', async () => {
    const { live, talk, group, id } = await setup();
    const { invite } = (await talk('Ann', 'GET', `/c/${group}`)).data.convo;
    await talk('Cal', 'POST', `/join/${invite}`);
    expect((await live('Ben', 'POST', `/convo/${group}/mentor`, { guide: id('Ann'), friend: id('Ben') })).status).toBe(403);
    await live('Ann', 'POST', `/convo/${group}/mentor`, { guide: id('Ann'), friend: id('Ben') });
    expect((await live('Ben', 'GET', `/convo/${group}`)).data.things).toHaveLength(1);
    expect((await live('Cal', 'GET', `/convo/${group}`)).data.things).toHaveLength(0);
  });

  it('voice notes play for members and go when taken back', async () => {
    const { talk, live, group, files } = await setup();
    const sent = await talk('Ann', 'POST', `/c/${group}/voice?seconds=7&prayer=1`, new Uint8Array([1, 2, 3]));
    expect(sent.data.message).toMatchObject({ voice: 7, prayer: true });
    expect(files.size).toBe(1);
    expect((await talk('Cal', 'GET', `/c/${group}/m/${sent.data.message.n}/voice`)).status).toBe(404);
    expect((await talk('Ben', 'POST', `/c/${group}/m/${sent.data.message.n}/answered`)).status).toBe(403);
    expect((await talk('Ann', 'POST', `/c/${group}/m/${sent.data.message.n}/answered`)).data.answered).toBe(true);
    expect((await live('Ann', 'GET', `/convo/${group}/recap/2027`)).data).toMatchObject({ prayers: 1, answered: 1, voices: 1 });
    await talk('Ann', 'DELETE', `/c/${group}/m/${sent.data.message.n}`);
    expect(files.size).toBe(0);
  });
});

describe('by link', () => {
  it('a Bible handed down stays shut until its day', async () => {
    const { live, at } = await setup();
    const { id } = (await live('Ann', 'POST', '/new/gift', { to: 'Eve', from: 'Mum', open: '2030-01-01', letter: 'Dear Eve', marks: [[1, 1, 1, 2, 'Start here']] })).data;
    const shut = await live(null, 'GET', `/thing/${id}`);
    expect(shut.data.shut).toBe(true);
    expect(JSON.stringify(shut.data)).not.toContain('Dear Eve');
    at.now = Date.parse('2030-01-01');
    expect((await live(null, 'GET', `/thing/${id}`)).data.data.letter).toBe('Dear Eve');
  });

  it('a night gives each chapter to one reader', async () => {
    const { live, at } = await setup();
    const { id } = (await live('Ann', 'POST', '/new/night', { title: 'Tonight', start: NOW, hours: 12 })).data;
    expect((await live('anon1', 'PUT', `/thing/${id}/1.1`, {})).data.mine).toEqual(['1.1']);
    expect((await live('anon2', 'PUT', `/thing/${id}/1.1`, {})).status).toBe(409);
    expect((await live('anon2', 'PUT', `/thing/${id}/1.51`, {})).status).toBe(404);
    await live('anon1', 'PUT', `/thing/${id}/1.1`, { done: true });
    at.now += 13 * 3_600_000;
    expect((await live('anon2', 'PUT', `/thing/${id}/1.2`, {})).status).toBe(409);
    expect((await live(null, 'GET', `/thing/${id}`)).data).toMatchObject({ done: ['1.1'], people: 1 });
  });

  it('a church page keeps only safe links, and is its maker’s to change', async () => {
    const { live } = await setup();
    const { id } = (await live('Ann', 'POST', '/new/church', { name: 'Grace Chapel', links: [{ title: 'Bad', to: 'javascript:alert(1)' }, { title: 'Order', to: '/s/abcdefghij' }] })).data;
    expect(id).toBe('grace-chapel');
    expect((await live(null, 'GET', `/thing/${id}`)).data.data.links).toEqual([{ title: 'Order', to: '/s/abcdefghij' }]);
    expect((await live('Ben', 'PUT', `/thing/${id}`, { name: 'Mine' })).status).toBe(403);
  });
});

describe('notifications', () => {
  it('only calls real push services', () => {
    expect(pushHost('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(pushHost('https://web.push.apple.com/abc')).toBe(true);
    expect(pushHost('https://evil.example/fcm.googleapis.com')).toBe(false);
    expect(pushHost('http://fcm.googleapis.com/x')).toBe(false);
  });

  it('locks a note so that only its browser reads it (RFC 8291)', async () => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');
    const sent = await lockFor(b64(raw), b64(auth), 'Peace');
    const salt = sent.slice(0, 16);
    const ours = sent.slice(21, 86);
    const enc = new TextEncoder();
    const derive = async (s: Uint8Array, k: Uint8Array, info: Uint8Array, n: number) =>
      new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s as never, info: info as never }, await crypto.subtle.importKey('raw', k as never, 'HKDF', false, ['deriveBits']), n * 8));
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', ours, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, pair.privateKey, 256));
    const secret = await derive(auth, shared, new Uint8Array([...enc.encode('WebPush: info\0'), ...raw, ...ours]), 32);
    const key = await crypto.subtle.importKey('raw', (await derive(salt, secret, enc.encode('Content-Encoding: aes128gcm\0'), 16)) as never, 'AES-GCM', false, ['decrypt']);
    const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: (await derive(salt, secret, enc.encode('Content-Encoding: nonce\0'), 12)) as never }, key, sent.slice(86)));
    expect(new TextDecoder().decode(plain.slice(0, -1))).toBe('Peace');
    expect(plain.at(-1)).toBe(2);
  });

  it('keeps one signing key, choices, and tells a friend once about a quiet week', async () => {
    const { db, env, token, live, talk, id } = await setup();
    expect((await vapid(db as never)).open).toBe((await vapid(db as never)).open);
    const ask = (method: string, path: string, body?: unknown) => pushApi(new Request('https://x', { method, headers: { authorization: `Bearer ${token('Ann')}` }, body: body ? JSON.stringify(body) : undefined }), path, env, NOW);
    expect(((await (await ask('PATCH', '', { hour: true, zone: -420 })).json()) as { prefs: unknown }).prefs).toEqual({ messages: true, groups: true, nudges: true, hour: true, admin: true });
    expect((await ask('PUT', '/device', { kind: 'web', address: 'https://evil.example/', p256dh: 'x', auth: 'y' })).status).toBe(400);
    const link = (await talk('Ben', 'GET', '/me')).data.code;
    const convo = (await talk('Ann', 'POST', '/direct', { code: link })).data.convo.id;
    expect((await live('Ann', 'POST', `/convo/${convo}/checkin`, {})).status).toBe(201);
    db.raw.prepare('UPDATE users SET seen = ? WHERE id = ?').run(NOW, id('Ann'));
    const told = () => (db.raw.prepare("SELECT count(*) AS n FROM thing_marks WHERE slot = 'told'").get() as { n: number }).n;
    await daily(db as never, env, NOW + 3 * DAY);
    expect(told()).toBe(0);
    await daily(db as never, env, NOW + 8 * DAY);
    expect(told()).toBe(1);
  });
});
