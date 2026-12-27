// Give back, under /StudyBible/api/give (notes/GIVEBACK.md): the open books,
// photographs and readings that wait until the owner has looked at them, and
// the vote for the next language.
//
//   GET  /                     the books, what gifts are open for, the votes
//   GET  /receipt/<id>         a picture of a receipt
//   POST /vote                 { who, tongue }
//   GET  /praying, POST /praying   how many pray along with the station tonight
//   GET  /sent/<kind>          what people sent and the owner let through
//   POST /sent/<kind>          { ...words } → { id, key }
//   POST /sent/<id>/file/<key> the photograph or the recording
//   GET  /sent/<id>/file       it, once let through (the owner sees it before)
//   POST /sent/<id>/drop       { key } or the owner
// The owner only:
//   GET  /waiting
//   POST /sent/<id>/show
//   POST /entry                { day, way, cents, what, bibles } → { id }
//   POST /entry/<id>/receipt   a picture
//   POST /entry/<id>/drop
//   POST /set                  { open, holder, url, price, perShirt }
import { currentSession, fail, json, overLimit, random, readBody, sha256, type D1Database } from './account';
import { takeSound } from './kept';
import type { MediaFiles } from './media';
import { isAdmin, type AccessEnv } from './siege/access';

export interface GiveEnv extends AccessEnv { DB?: D1Database; FILES?: MediaFiles }
interface Settings { open: boolean; holder: string; url: string; price: number; perShirt: number }
const CLOSED: Settings = { open: false, holder: '', url: '', price: 0, perShirt: 0 };
const SETTING = 'settings/give.json';
const DAY = 86_400_000;
const ID = /^[A-Za-z0-9_-]{12}$/;
const PICTURE = 3_000_000;
const VOICE = 16_000_000;
/** What may be asked for; the site's own languages are not among them. */
export const TONGUES = ['pt', 'tl', 'zh', 'ko', 'ht', 'ar', 'ru', 'uk', 'pl', 'hi', 'sw', 'nv', 'fa', 'am', 'my', 'so'];
const KINDS: Record<string, { fields: string[]; must: string[] }> = {
  photo: { fields: ['name', 'words'], must: ['words'] },
  voice: { fields: ['name', 'ref', 'secs'], must: ['name', 'ref'] },
  // For the radio (notes/RADIO.md): a prayer to be prayed over, a story, a welcome.
  prayer: { fields: ['name', 'words'], must: ['name'] },
  story: { fields: ['name', 'words'], must: ['name'] },
  hello: { fields: ['name', 'words'], must: ['name'] },
  // An artist's own song (onair/sendsong), played only once the owner has said yes.
  song: { fields: ['name', 'title', 'words'], must: ['name', 'title'] },
};
/** The station's day, which runs from five to five by its own clock. */
const evening = (now: number) => new Date(now - 12 * 3_600_000).toISOString().slice(0, 10);
const line = (x: unknown, most: number) => (typeof x === 'string' ? x.normalize('NFC').replace(/[^\P{C}]/gu, ' ').trim().slice(0, most) : '');

async function settings(files?: MediaFiles): Promise<Settings> {
  try {
    const got = await files?.get(SETTING);
    return got?.body ? { ...CLOSED, ...(JSON.parse(await new Response(got.body).text()) as Settings) } : CLOSED;
  } catch {
    return CLOSED;
  }
}
/** A picture under [key]; false when it is not one. */
async function takePicture(request: Request, files: MediaFiles, key: string): Promise<boolean> {
  const bytes = await request.arrayBuffer();
  const b = new Uint8Array(bytes.slice(0, 12));
  const type = b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b[0] === 0x89 && b[1] === 0x50 ? 'image/png' : String.fromCharCode(...b.slice(8, 12)) === 'WEBP' ? 'image/webp' : null;
  if (!type || bytes.byteLength > PICTURE) return false;
  await files.put(key, bytes, { httpMetadata: { contentType: type } });
  return true;
}
const file = async (files: MediaFiles, key: string, mine: boolean) => {
  const got = await files.get(key);
  return got?.body ? new Response(got.body, { headers: { 'content-type': got.httpMetadata?.contentType ?? 'application/octet-stream', 'cache-control': mine ? 'private, no-store' : 'public, max-age=3600', 'x-content-type-options': 'nosniff' } }) : fail('Not found.', 404);
};

export async function giveApi(request: Request, rest: string, env: GiveEnv, now = Date.now()): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const [a = '', b = '', c = '', d = ''] = rest.split('/').filter(Boolean);
  const owner = async () => {
    const session = await currentSession(db, request, now);
    return !!session && (await isAdmin(db, env, session.user));
  };

  if (request.method === 'GET') {
    if (!a) {
      const entries = (await db.prepare('SELECT id, day, way, cents, what, bibles, receipt FROM books ORDER BY day DESC, at DESC LIMIT 500').all<{ way: string; cents: number; bibles: number }>()).results;
      const sum = await db.prepare("SELECT COALESCE(SUM(CASE WHEN way = 'in' THEN cents END), 0) AS came, COALESCE(SUM(CASE WHEN way = 'out' THEN cents END), 0) AS went, COALESCE(SUM(bibles), 0) AS bibles FROM books").first();
      const votes = (await db.prepare('SELECT tongue, COUNT(*) AS n FROM tongue_votes GROUP BY tongue').all<{ tongue: string; n: number }>()).results;
      const { open, holder, url, price, perShirt } = await settings(files);
      return json({ entries, sum, gifts: open ? { holder, url, price, perShirt } : null, votes: Object.fromEntries(votes.map((v) => [v.tongue, v.n])) });
    }
    if (a === 'praying') return json({ n: (await db.prepare('SELECT n FROM praying WHERE day = ?').bind(evening(now)).first<{ n: number }>())?.n ?? 0 });
    if (a === 'receipt' && ID.test(b)) return file(files, `receipts/${b}`, false);
    if (a === 'waiting') return (await owner()) ? json({ waiting: (await db.prepare('SELECT id, kind, data, at FROM sent_in WHERE state = 1 ORDER BY at LIMIT 50').all<{ data: string }>()).results.map((r) => ({ ...r, data: JSON.parse(r.data) })) }) : fail('Not allowed.', 403);
    if (a === 'sent' && Object.hasOwn(KINDS, b)) return json({ all: (await db.prepare('SELECT id, data, at FROM sent_in WHERE kind = ? AND state = 2 ORDER BY at DESC LIMIT 300').bind(b).all<{ data: string }>()).results.map((r) => ({ ...r, data: JSON.parse(r.data) })) });
    if (a === 'sent' && ID.test(b) && c === 'file') {
      const row = await db.prepare('SELECT state FROM sent_in WHERE id = ?').bind(b).first<{ state: number }>();
      if (!row || (row.state !== 2 && !(await owner()))) return fail('Not found.', 404);
      return file(files, `sentin/${b}`, row.state !== 2);
    }
    return fail('Not found.', 404);
  }
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);

  if (a === 'sent' && ID.test(b) && c === 'file') {
    if (await overLimit(db, 'sentIn', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const row = await db.prepare('SELECT kind, owner, state FROM sent_in WHERE id = ?').bind(b).first<{ kind: string; owner: string; state: number }>();
    if (!row || row.state || row.owner !== (await sha256(d))) return fail('Not found.', 404);
    const bad = row.kind === 'photo' ? ((await takePicture(request, files, `sentin/${b}`)) ? null : 'That picture could not be used. Try another.') : await takeSound(request, files, `sentin/${b}`, VOICE);
    if (bad) return fail(bad, 400);
    await db.prepare('UPDATE sent_in SET state = 1 WHERE id = ?').bind(b).run();
    return json({ ok: true });
  }
  if (a === 'entry' && ID.test(b) && c === 'receipt') {
    if (!(await owner())) return fail('Not allowed.', 403);
    if (!(await takePicture(request, files, `receipts/${b}`))) return fail('That picture could not be used. Try another.', 400);
    await db.prepare('UPDATE books SET receipt = 1 WHERE id = ?').bind(b).run();
    return json({ ok: true });
  }
  const body = (await readBody(request)) ?? {};

  if (a === 'praying') {
    if (await overLimit(db, 'praying', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    await db.prepare('INSERT INTO praying (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1').bind(evening(now)).run();
    return json({ n: (await db.prepare('SELECT n FROM praying WHERE day = ?').bind(evening(now)).first<{ n: number }>())!.n });
  }
  if (a === 'vote') {
    if (!TONGUES.includes(String(body.tongue)) || typeof body.who !== 'string' || body.who.length < 16 || body.who.length > 64) return fail('Not found.', 400);
    if (await overLimit(db, 'vote', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    await db.prepare('INSERT INTO tongue_votes (who, tongue, at) VALUES (?, ?, ?) ON CONFLICT (who) DO UPDATE SET tongue = excluded.tongue, at = excluded.at').bind(await sha256(`tongue ${body.who}`), String(body.tongue), now).run();
    return json({ ok: true });
  }
  if (a === 'sent' && Object.hasOwn(KINDS, b) && !c) {
    if (await overLimit(db, 'sentIn', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const kind = KINDS[b];
    const data = Object.fromEntries(kind.fields.map((f) => [f, line(body[f], f === 'words' ? 200 : 60)]).filter(([, v]) => v));
    if (body.adult !== true || kind.must.some((f) => !data[f]) || (data.ref && !/^[A-Z0-9]{3} \d{1,3}$/.test(data.ref))) return fail('Something is missing. Fill in every line.', 400);
    const [id, key] = [random(9), random(24)];
    await db.prepare('INSERT INTO sent_in (id, kind, data, owner, at) VALUES (?, ?, ?, ?, ?)').bind(id, b, JSON.stringify(data), await sha256(key), now).run();
    return json({ id, key });
  }
  if (a === 'sent' && ID.test(b) && c === 'drop') {
    const row = await db.prepare('SELECT owner FROM sent_in WHERE id = ?').bind(b).first<{ owner: string }>();
    if (!row) return json({ ok: true });
    if (!(typeof body.key === 'string' && (await sha256(body.key)) === row.owner) && !(await owner())) return fail('Not allowed.', 403);
    await db.prepare('DELETE FROM sent_in WHERE id = ?').bind(b).run();
    await files.delete(`sentin/${b}`);
    return json({ ok: true });
  }

  if (!(await owner())) return fail('Not allowed.', 403);
  if (a === 'sent' && ID.test(b) && c === 'show') {
    await db.prepare('UPDATE sent_in SET state = 2 WHERE id = ? AND state = 1').bind(b).run();
    return json({ ok: true });
  }
  if (a === 'entry' && !b) {
    const [what, cents, bibles] = [line(body.what, 160), Math.round(Number(body.cents)), Math.round(Number(body.bibles) || 0)];
    if (!/^\d{4}-\d\d-\d\d$/.test(String(body.day)) || !['in', 'out'].includes(String(body.way)) || !(cents >= 0 && cents < 1e9) || !(bibles >= 0 && bibles < 1e6) || !what) return fail('Something is missing. Fill in every line.', 400);
    const id = random(9);
    await db.prepare('INSERT INTO books (id, day, way, cents, what, bibles, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, String(body.day), String(body.way), cents, what, bibles, now).run();
    return json({ id });
  }
  if (a === 'entry' && ID.test(b) && c === 'drop') {
    await db.prepare('DELETE FROM books WHERE id = ?').bind(b).run();
    await files.delete(`receipts/${b}`);
    return json({ ok: true });
  }
  if (a === 'set') {
    const url = line(body.url, 200);
    const next: Settings = { open: body.open === true, holder: line(body.holder, 120), url: /^https:\/\//.test(url) ? url : '', price: Math.max(0, Number(body.price) || 0), perShirt: Math.max(0, Number(body.perShirt) || 0) };
    // Nobody is asked for money before it is said who holds it.
    if (next.open && (!next.holder || !next.url)) return fail('Say who holds the money and where a gift goes first.', 400);
    await files.put(SETTING, new TextEncoder().encode(JSON.stringify(next)).buffer as ArrayBuffer, { httpMetadata: { contentType: 'application/json' } });
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}

/** Once a day: what never got its file, and files whose row is gone. */
export async function tidyGive(db: D1Database, files: MediaFiles, now = Date.now()) {
  await db.prepare('DELETE FROM sent_in WHERE state = 0 AND at < ?').bind(now - DAY).run();
  const got = await files.list({ prefix: 'sentin/', limit: 500 });
  for (const o of got.objects) if (o.uploaded.getTime() < now - 3_600_000 && !(await db.prepare('SELECT 1 AS x FROM sent_in WHERE id = ?').bind(o.key.slice(7)).first())) await files.delete(o.key);
}
