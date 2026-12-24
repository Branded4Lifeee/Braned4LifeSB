// Phase 14, make it and keep it: voices on verses, sermon pages, tap cards,
// the study wall, the printed book and what is worked out from a recording.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bucketWithRanges } from './sounds';
import { fakeD1 } from './d1';
import { sha256 } from '../worker/account';
import { tidyKept } from '../worker/kept';
import { messagesApi } from '../worker/messages';
import { MOST_UP, pulpitApi, talkOf } from '../worker/pulpit';
import { saidApi } from '../worker/said';
import { tap } from '../worker/tap';
import { moments, placePoints, type Said } from '../src/lib/live/align';
import { screens } from '../src/lib/live/clipvideo';
import { mended } from '../src/lib/live/webm';
import { RATE, Stretches } from '../src/lib/siege/sermon/stretch';
import { mergeSync, EMPTY } from '../src/lib/user/merge';
import { NO_KEPT, readBackup, writeBackup, type Kept } from '../src/lib/user/backup';
import { freeSpot, readWall, suggested, TALL, toSend, WIDE, type Pin } from '../src/rooms/wall';
import { readFont } from '../src/rooms/print/font';
import { widthOf, writePdf } from '../src/rooms/print/pdf';
import { setBook, SIZES } from '../src/rooms/print/book';

const NOW = Date.UTC(2027, 0, 4, 15);
const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, ...Array(60).fill(7)]);
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 4, ...Array(60).fill(7)]);

async function setup() {
  const db = fakeD1();
  const { files, m } = bucketWithRanges();
  const id = (n: string) => `user${n.toLowerCase()}0000`;
  const token = (n: string) => `token-${n.toLowerCase()}-${'x'.repeat(24)}`;
  for (const n of ['Ann', 'Ben', 'Cal', 'Dee']) {
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(id(n), n, NOW, NOW);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${n}`, await sha256(token(n)), id(n), 'Phone', NOW, NOW);
  }
  const env = { DB: db as never, FILES: files as never };
  const ask = async (who: string | null, method: string, path: string, body?: unknown, type = 'application/json') => {
    const [area] = path.split(/[/?]/);
    const sound = body instanceof Uint8Array;
    const r = new Request(`https://x/${path}`, { method, headers: { 'x-b4l': '1', 'content-type': type, ...(who ? { authorization: `Bearer ${token(who)}` } : {}) }, body: body === undefined ? undefined : sound ? (body as BodyInit) : JSON.stringify(body) });
    const rest = new URL(r.url).pathname.slice(area.length + 1);
    const a = area === 'said' ? await saidApi(r, rest, env, undefined, NOW) : area === 'pulpit' ? await pulpitApi(r, rest, env, NOW) : await messagesApi(r, rest, env as never, NOW);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: a.status, data: (await a.json().catch(() => null)) as any };
  };
  return { db, m, env, ask, id };
}

describe('voices on the verse', () => {
  it('wait for a leader, stay in the group and can be taken down', async () => {
    const { ask, m, db, id } = await setup();
    const made = (await ask('Ann', 'POST', 'messages/groups', { title: 'Tuesday' })).data;
    const group = made.convo.id;
    for (const n of ['Ben', 'Cal']) await ask(n, 'POST', `messages/join/${made.invite}`);
    const heard = async (n: string) => (await ask(n, 'GET', 'said?book=58&chapter=3')).data.said;

    expect((await ask(null, 'GET', 'said')).status).toBe(401);
    expect((await ask('Dee', 'POST', `said/${group}?at=58.3.16&seconds=20`, WEBM, 'audio/webm')).status).toBe(404);
    expect((await ask('Ben', 'POST', `said/${group}?at=58.3&seconds=20`, WEBM, 'audio/webm')).status).toBe(400);
    expect((await ask('Ben', 'POST', `said/${group}?at=58.3.16&seconds=20`, new Uint8Array(40), 'audio/webm')).status).toBe(400);
    expect(m.size).toBe(0);
    const one = await ask('Ben', 'POST', `said/${group}?at=58.3.16&seconds=400`, WEBM, 'audio/webm');
    expect(one).toMatchObject({ status: 201, data: { ok: false } });

    expect(await heard('Cal')).toEqual([]);
    expect((await ask('Cal', 'GET', `said/${one.data.id}/sound`)).status).toBe(404);
    expect(await heard('Ann')).toMatchObject([{ by: 'Ben', secs: 60, ok: false, lead: true }]);
    expect((await ask('Ben', 'PUT', `said/${one.data.id}`)).status).toBe(403);
    expect((await ask('Ann', 'PUT', `said/${one.data.id}`)).status).toBe(200);
    expect(await heard('Cal')).toMatchObject([{ by: 'Ben', verse: 16, ok: true }]);
    expect(await heard('Dee')).toEqual([]);
    expect((await ask('Dee', 'GET', `said/${one.data.id}/sound`)).status).toBe(404);

    // Someone who leaves is no longer heard there.
    db.raw.prepare('DELETE FROM convo_members WHERE user = ?').run(id('Ben'));
    expect(await heard('Cal')).toEqual([]);
    expect((await ask('Cal', 'DELETE', `said/${one.data.id}`)).status).toBe(403);
    expect((await ask('Ben', 'DELETE', `said/${one.data.id}`)).status).toBe(200);
    expect(m.size).toBe(0);
    // A leader's own needs nobody's leave.
    expect((await ask('Ann', 'POST', `said/${group}?at=58.3.16&seconds=9`, WEBM, 'audio/webm')).data.ok).toBe(true);
  });
});

describe('sermon pages', () => {
  const page = { title: 'The Father Who Runs', by: 'Sam', date: '2027-01-03', secs: 1800, points: [{ title: 'He ran', says: '', ref: 'LUK.15.20', at: 90 }], verses: [{ ref: 'no', why: '' }], clips: [{ title: 'a', from: 10, to: 40, says: 'x' }, { title: 'too long', from: 0, to: 200, says: '' }] };

  it('are drafts until they are put up, and only with their recording', async () => {
    const { ask, m } = await setup();
    expect((await ask(null, 'POST', 'pulpit', page)).status).toBe(401);
    const { id } = (await ask('Ann', 'POST', 'pulpit', page)).data;
    expect((await ask(null, 'GET', `pulpit/${id}`)).status).toBe(404);
    expect((await ask('Ben', 'PUT', `pulpit/${id}`, page)).status).toBe(404);
    expect((await ask('Ann', 'PUT', `pulpit/${id}`, { ...page, open: true })).status).toBe(400);
    expect((await ask('Ann', 'PUT', `pulpit/${id}/sound`, MP3, 'audio/mpeg')).status).toBe(200);
    expect((await ask('Ann', 'PUT', `pulpit/${id}`, { ...page, open: true })).status).toBe(200);
    const seen = (await ask(null, 'GET', `pulpit/${id}`)).data;
    expect(seen).toMatchObject({ mine: false, title: page.title, verses: [], church: null });
    expect(seen.clips).toHaveLength(1);
    expect((await ask('Ann', 'PUT', `pulpit/${id}/sound`, MP3, 'audio/mpeg')).status).toBe(409);
    expect((await ask('Ben', 'DELETE', `pulpit/${id}`)).status).toBe(403);
    expect((await ask('Ann', 'DELETE', `pulpit/${id}`)).status).toBe(200);
    expect(m.size).toBe(0);
  });

  it('hold twenty, and the oldest goes only when its owner says so', async () => {
    const { ask, db, id, m } = await setup();
    db.raw.prepare("INSERT INTO things (id, kind, convo, user, data, at) VALUES ('grace', 'church', NULL, ?, ?, ?)").run(id('Ann'), JSON.stringify({ name: 'Grace Church' }), NOW);
    const talk = (n: number) => JSON.stringify({ ...talkOf(page), date: `2026-01-${String(n + 1).padStart(2, '0')}`, church: 'grace', open: true, sound: true });
    for (let n = 0; n < MOST_UP; n++) db.raw.prepare("INSERT INTO things (id, kind, convo, user, data, at) VALUES (?, 'talk', NULL, ?, ?, ?)").run(`oldtalk${String(n).padStart(5, '0')}`, id('Ann'), talk(n), NOW);
    const made = (await ask('Ann', 'POST', 'pulpit', { ...page, church: 'grace' })).data.id;
    await ask('Ann', 'PUT', `pulpit/${made}/sound`, WEBM, 'audio/webm');
    const full = await ask('Ann', 'PUT', `pulpit/${made}`, { ...page, church: 'grace', open: true });
    expect(full).toMatchObject({ status: 409, data: { oldest: { id: 'oldtalk00000' } } });
    expect((await ask('Ann', 'PUT', `pulpit/${made}`, { ...page, church: 'grace', open: true, instead: 'oldtalk00000' })).status).toBe(200);
    const list = (await ask(null, 'GET', 'pulpit/church/grace')).data.talks;
    expect(list).toHaveLength(MOST_UP);
    expect(list[0].id).toBe(made);
    expect(m.has(`talks/${made}`)).toBe(true);
    // Nobody puts a sermon on someone else's church page.
    const other = (await ask('Ben', 'POST', 'pulpit', { ...page, church: 'grace' })).data.id;
    expect((await ask('Ben', 'GET', `pulpit/${other}`)).data.church).toBeNull();
  });

  it('lose a recording whose page is gone, once a day', async () => {
    const { ask, db, m, env } = await setup();
    const { id } = (await ask('Ann', 'POST', 'pulpit', page)).data;
    await ask('Ann', 'PUT', `pulpit/${id}/sound`, MP3, 'audio/mpeg');
    await tidyKept(db as never, env.FILES, 'talks', Date.now() + 7_200_000);
    expect(m.size).toBe(1);
    db.raw.exec("DELETE FROM things WHERE kind = 'talk'");
    await tidyKept(db as never, env.FILES, 'talks', Date.now());
    expect(m.size).toBe(1);
    await tidyKept(db as never, env.FILES, 'talks', Date.now() + 7_200_000);
    expect(m.size).toBe(0);
  });
});

it('a tap card opens its verse, and anything else opens today', () => {
  const to = (p: string) => tap(new Request('https://branded4life.net/t/x'), p).headers.get('location');
  expect(to('JHN.3.16')).toBe('https://branded4life.net/StudyBible/read/jhn/3/16');
  expect(to('psa.23')).toBe('https://branded4life.net/StudyBible/read/psa/23');
  expect(to('//evil.example')).toBe('https://branded4life.net/StudyBible/today');
});

describe('the study wall', () => {
  const pin = (id: string, o: Partial<Pin> = {}): Pin => ({ id, k: 'verse', x: 0, y: 0, t: id, s: '', ...o });

  it('is read back clean, whoever wrote it', () => {
    const w = readWall({ pins: [pin('a', { ref: 'JHN 3:16' }), pin('a'), { ...pin('b'), k: 'script' }, pin('c', { x: 1e9, ref: 'javascript:' })], threads: [{ a: 'a', b: 'c', s: 'why' }, { a: 'c', b: 'a', s: '' }, { a: 'a', b: 'gone', s: '' }] })!;
    expect(w.pins.map((p) => [p.id, p.x, p.ref])).toEqual([['a', 0, 'JHN 3:16'], ['c', 9000, undefined]]);
    expect(w.threads).toEqual([{ a: 'a', b: 'c', s: 'why' }]);
    expect(readWall({ pins: [] })).toBeNull();
  });
  it('sends no photos', () => {
    const w = { pins: [pin('a'), pin('b', { k: 'photo', pic: 'wall-1' })], threads: [{ a: 'a', b: 'b', s: '' }] };
    expect(toSend(w)).toEqual({ pins: [pin('a')], threads: [] });
  });
  it('finds free spots, and the threads the Bible makes', () => {
    const pins: Pin[] = [];
    for (let i = 0; i < 12; i++) pins.push(pin(`p${i}`, freeSpot(pins, 'verse', { x: 0, y: 0 })));
    for (const a of pins) for (const b of pins) if (a !== b) expect(Math.abs(a.x - b.x) >= WIDE || Math.abs(a.y - b.y) >= TALL.verse).toBe(true);
    const w = { pins: [pin('a', { ref: 'JHN 3:16' }), pin('b', { ref: 'ROM 5:8' }), pin('c', { ref: 'GEN 1:1' })], threads: [] as { a: string; b: string; s: string }[] };
    const links = new Map([['ROM 5:8', new Set(['JHN 3:16'])]]);
    expect(suggested(w, links)).toEqual([{ a: 'a', b: 'b' }]);
    w.threads.push({ a: 'b', b: 'a', s: '' });
    expect(suggested(w, links)).toEqual([]);
  });
  it('follows the account, and an older version deletes none', () => {
    const wall = (id: string, title: string, at: number) => ({ id, title, data: '{}', at });
    const kept = (k: Partial<Kept>) => ({ ...EMPTY, kept: { ...NO_KEPT, ...k } });
    const base = kept({ walls: [wall('a', 'One', 1), wall('b', 'Two', 1)] });
    const joined = mergeSync(base, kept({ walls: [wall('a', 'One!', 5)] }), kept({ walls: [wall('a', 'One', 1), wall('b', 'Two', 1), wall('c', 'Three', 2)] })).data.kept!;
    expect(joined.walls!.map((w) => w.title).sort()).toEqual(['One!', 'Three']);
    const old = kept({});
    delete old.kept.walls;
    expect(mergeSync(base, base, old).data.kept!.walls).toHaveLength(2);
    expect(readBackup(writeBackup(base)).kept!.walls).toEqual(base.kept.walls);
  });
});

describe('the printed book', () => {
  const font = (n: string) => readFont(new Uint8Array(readFileSync(new URL(`../../assets/fonts/${n}.ttf`, import.meta.url))), n);
  const fonts = { text: font('Spectral-Regular'), bold: font('Spectral-SemiBold') };
  const verse = 'Rejoice in the Lord always. I will say it again: Rejoice! Let your gentleness be apparent to all.';
  const wanted = (key: string, o = {}) => ({ size: SIZES.find((s) => s.key === key)!, title: 'Philippians', to: 'Ruth', from: '', words: 'For the long nights.', family: ['Births', 'Baptisms', 'Weddings', 'Gone before us'], say: { to: 'For', from: 'With love from', credits: ['Berean Standard Bible'] }, chapters: [1, 2, 3, 4].map((n) => ({ n, verses: Array.from({ length: 30 }, (_, i) => ({ n: i + 1, text: verse })) })), marks: [{ chapter: 4, verse: 6, highlight: 0, note: 'Read this at the hospital. It held us.' }], ...o });

  it('keeps every word on the paper, and binds in fours', () => {
    for (const size of SIZES) {
      const sheets = setBook(wanted(size.key), fonts);
      if (size.bound) expect(sheets.length % 4).toBe(0);
      for (const sheet of sheets)
        for (const op of sheet.ops)
          if (op.k === 'words') {
            expect(op.x).toBeGreaterThan(20);
            expect(op.x + widthOf(fonts[op.f as 'text' | 'bold'], op.text, op.size, op.gap)).toBeLessThan(size.w - 14);
            expect(op.y).toBeGreaterThan(10);
            expect(op.y).toBeLessThan(size.h - 10);
          }
    }
  });
  it('prints the notes and highlights asked for', () => {
    const said = (o: object) => setBook(wanted('letter', o), fonts).flatMap((s) => s.ops).flatMap((op) => (op.k === 'words' ? [op.text] : [])).join(' ');
    expect(said({})).toContain('hospital');
    expect(said({ marks: [] })).not.toContain('hospital');
  });
  it('makes a PDF with its fonts inside', async () => {
    const pdf = new Uint8Array(await (await writePdf(setBook(wanted('a4'), fonts), SIZES[1], fonts, 'Philippians')).arrayBuffer());
    const text = new TextDecoder('latin1').decode(pdf);
    expect(text.startsWith('%PDF-1.')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/FontFile2');
    const at = Number(/startxref\s+(\d+)/.exec(text)![1]);
    expect(text.slice(at, at + 4)).toBe('xref');
  });
});

describe('a recording', () => {
  const said: Said[] = ['Good morning and welcome', 'The younger son asked for his share and left', 'He wasted everything in a far country', 'His father saw him far off and ran to him', 'The father ran and kissed him', 'The older brother stood outside, angry', 'He would not go in to the feast', 'So come home today'].map((text, i) => ({ from: i * 20, to: i * 20 + 18, text }));
  const points = [{ title: 'The son who left', says: 'He wasted his share' }, { title: 'The father ran', says: 'He saw him far off and ran' }, { title: 'The brother outside', says: 'Angry, he would not go in' }];

  it('is lined up with its outline, in order', () => {
    expect(placePoints(points, said)).toEqual([20, 60, 100]);
    expect(placePoints(points, [])).toEqual([0, 0, 0]);
  });
  it('gives moments that fit in a clip and do not overlap', () => {
    const got = moments(points, 'The father runs to meet us', said);
    expect(got.length).toBeGreaterThan(0);
    got.forEach((m, i) => {
      expect(m.to - m.from).toBeLessThanOrEqual(61);
      if (i) expect(m.from).toBeGreaterThan(got[i - 1].to);
    });
  });
  it('shows a clip’s words a screen at a time', () => {
    const pages = screens(said.map((s) => `${s.text}.`).join(' '), 30);
    expect(pages.flatMap((p) => p.words).length).toBe(said.map((s) => s.text).join(' ').split(' ').length);
    pages.forEach((p, i) => expect(p.from).toBeCloseTo(i ? pages[i - 1].to : 0));
    expect(pages[pages.length - 1].to).toBe(30);
  });
  it('tells when each stretch of speech was', () => {
    const got: [number, number][] = [];
    const s = new Stretches((_, from, to) => got.push([from, to]));
    const loud = (seconds: number, on: boolean) => Float32Array.from({ length: RATE * seconds }, (_, i) => (on ? Math.sin(i / 9) * 0.2 : 0));
    s.hear(loud(5, false));
    s.hear(loud(6, true));
    s.hear(loud(4, false));
    s.hear(loud(6, true));
    s.end();
    expect(got).toHaveLength(2);
    expect(got[0][0]).toBeCloseTo(5, 0);
    expect(got[1][0]).toBeCloseTo(15, 0);
    expect(got[1][1]).toBeCloseTo(21, 0);
  });
  it('gets its length and an index, with the sound left as it was', async () => {
    const el = (id: number[], body: number[], open = false) => [...id, ...(open ? [0x01, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff] : [0x40 | (body.length >> 8), body.length & 255]), ...body];
    const cluster = (time: number, mark: number) => el([0x1f, 0x43, 0xb6, 0x75], [...el([0xe7], [time >> 8, time & 255]), ...el([0xa3], Array(50).fill(mark))], true);
    const raw = Uint8Array.from([...el([0x1a, 0x45, 0xdf, 0xa3], [1, 2, 3]), ...el([0x18, 0x53, 0x80, 0x67], [...el([0x15, 0x49, 0xa9, 0x66], el([0x2a, 0xd7, 0xb1], [0x0f, 0x42, 0x40])), ...el([0x16, 0x54, 0xae, 0x6b], [9, 9, 9]), ...cluster(0, 0x55), ...cluster(10_000, 0x66)], true)]);
    const out = new Uint8Array(await (await mended(new Blob([raw], { type: 'audio/webm' }), 20)).arrayBuffer());
    const view = new DataView(out.buffer);
    const find = (...bytes: number[]) => out.findIndex((_, i) => bytes.every((b, j) => out[i + j] === b));
    expect(view.getFloat64(find(0x44, 0x89) + 10)).toBe(20_000);
    expect(out.filter((b) => b === 0x55)).toHaveLength(raw.filter((b) => b === 0x55).length);
    expect(out.filter((b) => b === 0x66).length).toBeGreaterThanOrEqual(50);
    // The index points at the second cluster, counted from where the segment's own things begin.
    const segment = find(0x18, 0x53, 0x80, 0x67) + 12;
    const cues = find(0x1c, 0x53, 0xbb, 0x6b);
    const spots = [...out.keys()].filter((i) => i > cues && out[i] === 0xf1 && out[i + 1] === 0x01 && out[i + 8] === 6).map((i) => Number(view.getBigUint64(i + 7) & 0xffffffffffffn));
    expect(spots).toHaveLength(2);
    for (const s of spots) expect([...out.slice(segment + s, segment + s + 4)]).toEqual([0x1f, 0x43, 0xb6, 0x75]);
    const other = new Blob([MP3]);
    expect(await mended(other, 5)).toBe(other);
  });
});
