// Unlocking Siege: the free tier asks on the quick model only; unlocked
// accounts get the heavy model and "go deeper"; only admins can unlock.
import { describe, it, expect, beforeAll } from 'vitest';
import { siegeDb } from './siegedb';
import { fakeD1 } from './d1';
import type { Db } from '../worker/siege/tools';
import { siege } from '../worker/siege/index';
import { adminHash } from '../worker/siege/access';
import { sha256 } from '../worker/account';

let bible: Db;
beforeAll(() => {
  bible = siegeDb();
}, 120_000);

async function person(db: any, id: string, email: string | null) {
  await db.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, 0, 0, 0, ?)').bind(id, `Name ${id}`, email).run();
  const token = `token-for-${id}-abcdefghijklmnopqrstuvwxyz`;
  await db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').bind(`s-${id}`, await sha256(token), id, 'test', Date.now(), Date.now()).run();
  return { cookie: `b4l_session=${token}` };
}

function modelLog() {
  const models: string[] = [];
  return { models, ai: { async run(model: string) { models.push(model); return { choices: [{ message: { content: 'God works [[ROM.8.28]].' } }] }; } } };
}

const call = (e: any, path: string, headers: Record<string, string> = {}, body?: unknown) =>
  siege(
    new Request(`https://x/StudyBible/api/siege${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.1.1.1', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    path.split('?')[0],
    e,
  );
const ask = (e: any, headers: Record<string, string>, mode = 'ask') => call(e, '/ask', headers, { mode, lang: 'en', messages: [{ role: 'user', content: 'What does Romans 8:28 mean?' }] });
const drain = (r: Response) => r.text();

async function setup() {
  const db = fakeD1();
  const log = modelLog();
  const e = { BIBLE: bible as never, DB: db as never, AI: log.ai, SIEGE_MODEL: 'quick', SIEGE_MODEL_DEEP: 'heavy', SIEGE_ADMINS: `${await adminHash('Owner@Example.com')}` };
  const owner = await person(db, 'owner', 'owner@example.com');
  const reader = await person(db, 'reader', 'reader@example.com');
  return { db, e, log, owner, reader };
}

describe('Siege access', () => {
  it('gives the free tier the quick model only, and no "go deeper"', async () => {
    const { e, log, reader } = await setup();
    await drain(await ask(e, reader));
    expect(log.models).toEqual(['quick']);
    expect((await ask(e, reader, 'deeper')).status).toBe(403);
    expect((await ask(e, {}, 'deeper')).status).toBe(403);
    expect(await (await call(e, '/status', reader)).json()).toMatchObject({ unlocked: false });
  });

  it('knows the admin by a hash of their email, and only them', async () => {
    const { e, owner, reader } = await setup();
    expect(await (await call(e, '/admin/me', owner)).json()).toMatchObject({ id: 'owner', admin: true });
    expect(await (await call(e, '/admin/me', reader)).json()).toMatchObject({ id: 'reader', admin: false });
    expect((await call(e, '/admin/accounts', reader)).status).toBe(403);
    expect((await call(e, '/admin/unlock', { ...reader, 'x-b4l': '1' }, { user: 'reader' })).status).toBe(403);
    expect((await call(e, '/admin/accounts')).status).toBe(401);
    expect(await (await call(e, '/status', owner)).json()).toMatchObject({ unlocked: true });
  });

  it('counts a Google sign-in email too', async () => {
    const { db, e } = await setup();
    const g = await person(db, 'g', null);
    await db.prepare("INSERT INTO identities (provider, subject, user, email, created, used) VALUES ('google', 'sub', 'g', 'owner@example.com', 0, 0)").run();
    expect(await (await call(e, '/admin/me', g)).json()).toMatchObject({ admin: true });
  });

  it('lets the admin find, unlock and lock an account', async () => {
    const { e, log, owner, reader } = await setup();
    const found = await (await call(e, '/admin/accounts?q=READER@', owner)).json();
    expect(found.accounts.map((a: any) => a.id)).toEqual(['reader']);
    expect(found.accounts[0].unlocked).toBe(false);
    // Changes need the site's header.
    expect((await call(e, '/admin/unlock', owner, { user: 'reader' })).status).toBe(403);
    const r = await (await call(e, '/admin/unlock', { ...owner, 'x-b4l': '1' }, { user: 'reader', note: 'donated' })).json();
    expect(r.account).toMatchObject({ id: 'reader', unlocked: true, note: 'donated' });
    expect((await (await call(e, '/admin/accounts', owner)).json()).accounts.map((a: any) => a.id)).toEqual(['reader']);
    // Unlocked: the heavy model first, and "go deeper".
    await drain(await ask(e, reader));
    expect(log.models).toEqual(['heavy']);
    expect((await ask(e, reader, 'deeper')).status).toBe(200);
    await call(e, '/admin/lock', { ...owner, 'x-b4l': '1' }, { user: 'reader' });
    expect((await ask(e, reader, 'deeper')).status).toBe(403);
    expect((await call(e, '/admin/unlock', { ...owner, 'x-b4l': '1' }, { user: 'nobody' })).status).toBe(404);
  });

  it('has no daily limit for the owner and the accounts they fully unlock, and nobody else', async () => {
    const { db, e, owner, reader } = await setup();
    const used = () => db.prepare("INSERT INTO siege_use (who, day, asks) SELECT 'u:' || id, ?, 500 FROM users WHERE true ON CONFLICT (who, day) DO UPDATE SET asks = 500").bind(new Date().toISOString().slice(0, 10)).run();
    const level = (body: object) => call(e, '/admin/unlock', { ...owner, 'x-b4l': '1' }, { user: 'reader', ...body });
    await used();
    expect(await (await call(e, '/status', owner)).json()).toMatchObject({ unlocked: true, left: { unlimited: true } });
    expect((await ask(e, owner)).status).toBe(200);
    expect((await ask(e, reader)).status).toBe(429);
    // An ordinary unlock keeps the limit, and nobody can lift their own.
    await level({ note: 'donated' });
    expect((await ask(e, reader)).status).toBe(429);
    expect((await call(e, '/admin/unlock', { ...reader, 'x-b4l': '1' }, { user: 'reader', full: true })).status).toBe(403);
    expect((await ask(e, reader)).status).toBe(429);
    expect((await (await level({ full: true })).json()).account).toMatchObject({ unlocked: true, full: true });
    expect((await ask(e, reader)).status).toBe(200);
    // Not stopped when the site's own daily allowance is used up either; others are.
    await db.prepare('INSERT INTO siege_day (day, neurons) VALUES (?, 9900) ON CONFLICT (day) DO UPDATE SET neurons = 9900').bind(new Date().toISOString().slice(0, 10)).run();
    expect((await ask(e, reader)).status).toBe(200);
    expect((await ask(e, {})).status).toBe(429);
    // The same for talking, arguing and the courtroom.
    const speak = (who: Record<string, string>) => siege(new Request('https://x/StudyBible/api/siege/hear?lang=en', { method: 'POST', headers: { ...who, 'content-type': 'audio/wav' }, body: new Uint8Array(100) }), '/hear', e as never);
    const spar = { topic: 'The resurrection is a legend', level: 'fair', lang: 'en', said: [] };
    await db.prepare("UPDATE siege_use SET hears = 500, spars = 500").run();
    for (const who of [owner, reader]) {
      expect((await speak(who)).status).toBe(200);
      expect((await call(e, '/spar', who, spar)).status).toBe(200);
      expect((await call(e, '/trial', who, { question: 'Can a saved person ever be lost?', lang: 'en' })).status).not.toBe(429);
    }
    // Back to an ordinary unlock: the limit is back.
    await level({ full: false });
    expect((await ask(e, reader)).status).toBe(429);
    expect((await speak(reader)).status).toBe(429);
    expect((await call(e, '/spar', reader, spar)).status).toBe(429);
  });
});
