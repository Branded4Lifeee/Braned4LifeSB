// The open rooms: public to read, an account to write, and what keeps them safe.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { sha256 } from '../worker/account';
import { adminHash } from '../worker/siege/access';
import { forgetOpen, HIDE_AT, openApi } from '../worker/open';
import { problemsApi } from '../worker/problems';
import { chapterOf, COURSE_DAYS, FIRST_DAY, isDay, isPrivate, isRoom, localDay, shift } from '../src/lib/live/openrooms';

const NOW = Date.UTC(2027, 0, 5, 12);
const DAY = '2027-01-05';

async function setup() {
  const db = fakeD1();
  const tokens: Record<string, string> = {};
  const id = (name: string) => `user${name.toLowerCase()}0000`;
  for (const name of ['Ann', 'Ben', 'Cal', 'Dee', 'Own']) {
    tokens[name] = `token-${name}-${'x'.repeat(24)}`;
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, 1, ?, ?, ?)').run(id(name), name, NOW, NOW, `${name}@example.com`);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${name}`, await sha256(tokens[name]), id(name), 'Phone', NOW, NOW);
  }
  const told: { room: string; what: Record<string, unknown> }[] = [];
  const env = {
    DB: db as never,
    SIEGE_ADMINS: await adminHash('own@example.com'),
    OPEN: { idFromName: (n: string) => n, get: (room: unknown) => ({ fetch: async (r: Request) => (told.push({ room: room as string, what: JSON.parse(await r.text()) }), new Response(null, { status: 204 })) }) },
  };
  let keys = 0;
  const go = (api: typeof openApi | typeof problemsApi) => async (who: string | null, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const h: Record<string, string> = { ...(who ? { authorization: `Bearer ${tokens[who]}` } : { 'x-b4l': '1' }), ...headers };
    const waits: Promise<unknown>[] = [];
    const request = new Request(`https://x/api${path}`, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const r = api === openApi ? await openApi(request, path.split('?')[0], env, (p) => waits.push(p), NOW) : await problemsApi(request, path, env as never, NOW);
    await Promise.all(waits);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: r.status, data: (await r.json()) as any };
  };
  const call = go(openApi);
  const say = (who: string, room: string, text: string, more = {}) => call(who, 'POST', `/${room}`, { text, key: `key${String(++keys).padStart(8, '0')}`, ...more });
  return { db, call, say, admin: go(problemsApi), id, told };
}

describe('the open rooms', () => {
  it('reads one chapter a day, and starts again at the end', () => {
    expect(chapterOf(FIRST_DAY)).toEqual({ code: 'MAT', chapter: 1 });
    expect(chapterOf('2027-01-28')).toEqual({ code: 'MAT', chapter: 28 });
    expect(chapterOf('2027-01-29')).toEqual({ code: 'MRK', chapter: 1 });
    expect(chapterOf(shift(FIRST_DAY, 260))).toEqual({ code: 'PSA', chapter: 1 });
    expect(chapterOf(shift(FIRST_DAY, COURSE_DAYS))).toEqual({ code: 'MAT', chapter: 1 });
    expect(localDay(new Date(2027, 0, 5, 23))).toBe(DAY);
  });

  it('has the days that have begun somewhere, and no others', () => {
    expect(isRoom('2027-01-05', NOW)).toBe(true);
    expect(isRoom('2027-01-06', NOW)).toBe(true); // it is already the 6th at the date line
    expect(isRoom('2027-01-07', NOW)).toBe(false);
    expect(isRoom('2026-12-31', NOW)).toBe(false);
    expect(isDay('2027-02-30')).toBe(false);
    expect(isRoom('prayer', NOW)).toBe(true);
    expect(isRoom('other', NOW)).toBe(false);
  });

  it('anyone reads, only an account writes', async () => {
    const { call, say } = await setup();
    expect((await call(null, 'POST', '/prayer', { text: 'Hi', key: 'key00000000' })).status).toBe(401);
    expect((await say('Ann', 'prayer', 'Please pray for my mum')).status).toBe(201);
    const seen = await call(null, 'GET', '/prayer');
    expect(seen.data.posts).toMatchObject([{ text: 'Please pray for my mum', from: { name: 'Ann' }, mine: false }]);
    expect(seen.data.admin).toBe(false);
    const hub = await call(null, 'GET', `/?day=${DAY}`);
    expect(hub.data.rooms.map((r: { room: string; posts: number }) => [r.room, r.posts])).toEqual([[DAY, 0], ['prayer', 1], ['questions', 0]]);
  });

  it('the same message sent twice is there once, and everyone is told', async () => {
    const { call, told } = await setup();
    const body = { text: 'Once', key: 'samekey00001' };
    const a = await call('Ann', 'POST', `/${DAY}`, body);
    const b = await call('Ann', 'POST', `/${DAY}`, body);
    expect(b.data.post.n).toBe(a.data.post.n);
    expect((await call(null, 'GET', `/${DAY}`)).data.posts.length).toBe(1);
    expect(told).toEqual([{ room: DAY, what: { t: 'new', n: a.data.post.n } }]);
  });

  it('gives what is new, and earlier pages', async () => {
    const { db, call, id } = await setup();
    const put = db.raw.prepare('INSERT INTO open_posts (room, user, key, text, at) VALUES (?, ?, ?, ?, ?)');
    for (let i = 1; i <= 130; i++) put.run('questions', id('Ann'), `k${i}`, `Post ${i}`, NOW);
    const newest = (await call(null, 'GET', '/questions')).data;
    expect([newest.posts.length, newest.posts[0].text, newest.posts.at(-1).text, newest.more]).toEqual([60, 'Post 71', 'Post 130', true]);
    const older = (await call(null, 'GET', `/questions?before=${newest.posts[0].n}`)).data;
    expect([older.posts[0].text, older.posts.at(-1).text]).toEqual(['Post 11', 'Post 70']);
    expect((await call(null, 'GET', `/questions?after=${newest.posts.at(-1).n}`)).data.posts).toEqual([]);
  });

  it('answers show what they answer, only within the room', async () => {
    const { say } = await setup();
    const q = await say('Ann', 'questions', 'Who wrote Hebrews?');
    expect((await say('Ben', 'questions', 'Nobody is sure.', { re: q.data.post.n })).data.post.re).toEqual({ n: q.data.post.n, name: 'Ann', text: 'Who wrote Hebrews?' });
    expect((await say('Ben', 'prayer', 'Elsewhere', { re: q.data.post.n })).data.post.re).toBe(null);
  });

  it('keeps links, addresses and phone numbers out, and lets verses in', async () => {
    const { say } = await setup();
    expect((await say('Ann', 'prayer', 'See https://x.example')).status).toBe(400);
    for (const s of ['write me: a.b@mail.com', 'call 555 123 4567 9', 'call +1 (555) 123-4567', 'go to cheap-pills.xyz', 'www.thing']) expect([s, isPrivate(s)]).toEqual([s, true]);
    for (const s of ['1 John 1:1-10 and 2 Kings 20:20', 'Psalm 119:105, 119:112', 'In 1611 and 1885...', 'Amen.So true', 'I read 1 2 3 4 5 chapters', 'Genesis 1-3, 12-25']) expect([s, isPrivate(s)]).toEqual([s, false]);
  });

  it('says Amen, and takes it back', async () => {
    const { call, say, told } = await setup();
    const { n } = (await say('Ann', 'prayer', 'Thank you')).data.post;
    expect((await call('Ben', 'POST', `/prayer/${n}/amen`)).data).toEqual({ amens: 1, iAmen: true });
    expect(told.at(-1)!.what).toEqual({ t: 'amen', n, amens: 1 });
    expect((await call('Ben', 'POST', `/prayer/${n}/amen`)).data).toEqual({ amens: 0, iAmen: false });
  });

  it('only the writer or the owner takes a message away', async () => {
    const { call, say } = await setup();
    const { n } = (await say('Ann', 'prayer', 'One')).data.post;
    const two = (await say('Ann', 'prayer', 'Two')).data.post.n;
    expect((await call('Ben', 'DELETE', `/prayer/${n}`)).status).toBe(403);
    expect((await call('Ann', 'DELETE', `/prayer/${n}`)).status).toBe(200);
    expect((await call('Own', 'DELETE', `/prayer/${two}`)).status).toBe(200);
    expect((await call(null, 'GET', '/prayer')).data.posts).toEqual([]);
  });

  it('people who blocked each other do not meet', async () => {
    const { db, call, say, id } = await setup();
    await say('Ann', 'prayer', 'From Ann');
    await say('Ben', 'prayer', 'From Ben');
    db.raw.prepare('INSERT INTO blocks (user, blocked, at) VALUES (?, ?, ?)').run(id('Ann'), id('Ben'), NOW);
    const texts = async (who: string | null) => (await call(who, 'GET', '/prayer')).data.posts.map((p: { text: string }) => p.text);
    expect(await texts('Ann')).toEqual(['From Ann']);
    expect(await texts('Ben')).toEqual(['From Ben']);
    expect(await texts('Cal')).toEqual(['From Ann', 'From Ben']);
  });

  it('hides what several people report, until the owner has looked', async () => {
    const { call, say, admin } = await setup();
    const { n } = (await say('Ann', 'prayer', 'Nasty')).data.post;
    const count = async () => (await call(null, 'GET', '/prayer')).data.posts.length;
    expect(HIDE_AT).toBe(3);
    await call('Ben', 'POST', `/prayer/${n}/report`, { reason: 'Rude' });
    await call('Ben', 'POST', `/prayer/${n}/report`, { reason: 'Again' });
    await call('Cal', 'POST', `/prayer/${n}/report`, {});
    expect(await count()).toBe(1);
    await call('Dee', 'POST', `/prayer/${n}/report`, {});
    expect(await count()).toBe(0);
    const { reports } = (await admin('Own', 'GET', '/messages')).data;
    expect(reports.length).toBe(3);
    expect(reports[0]).toMatchObject({ kind: 'open', title: 'prayer', there: true, author: 'Ann' });
    // Let stand: it is back, and all its reports are closed.
    await admin('Own', 'POST', `/messages/${reports[0].id}`, { remove: false });
    expect(await count()).toBe(1);
    expect((await admin('Own', 'GET', '/messages')).data.reports).toEqual([]);
    await call('Own', 'POST', `/prayer/${n}/report`, {});
    const again = (await admin('Own', 'GET', '/messages')).data.reports;
    await admin('Own', 'POST', `/messages/${again[0].id}`, { remove: true });
    expect(await count()).toBe(0);
  });

  it('the owner can stop someone', async () => {
    const { call, say, id } = await setup();
    await say('Ben', 'prayer', 'Spam');
    await say('Ben', DAY, 'Spam');
    expect((await call('Ann', 'POST', `/stop/${id('Ben')}`)).status).toBe(403);
    expect((await call('Own', 'POST', `/stop/${id('Ben')}`)).status).toBe(200);
    expect((await call(null, 'GET', '/prayer')).data.posts).toEqual([]);
    expect((await say('Ben', 'prayer', 'Back')).status).toBe(403);
  });

  it('counts readers by device, without an account', async () => {
    const { call } = await setup();
    const dev = (c: string) => ({ 'x-b4l-who': c.repeat(16) });
    await call(null, 'POST', `/${DAY}/read`, undefined, dev('a'));
    expect((await call(null, 'POST', `/${DAY}/read`, undefined, dev('a'))).data.read).toBe(1);
    expect((await call(null, 'POST', `/${DAY}/read`, undefined, dev('b'))).data.read).toBe(2);
    expect((await call(null, 'GET', `/${DAY}`, undefined, dev('c'))).data).toMatchObject({ read: 2, iRead: false });
    expect((await call(null, 'GET', `/${DAY}`, undefined, dev('b'))).data.iRead).toBe(true);
  });

  it('a deleted account leaves nothing', async () => {
    const { db, call, say, id } = await setup();
    const { n } = (await say('Ann', 'prayer', 'Mine')).data.post;
    await call('Ben', 'POST', `/prayer/${n}/amen`);
    await forgetOpen(db as never, id('Ann'));
    expect((await call(null, 'GET', '/prayer')).data.posts).toEqual([]);
    expect(db.raw.prepare('SELECT count(*) AS n FROM open_amens').get()).toEqual({ n: 0 });
  });
});
