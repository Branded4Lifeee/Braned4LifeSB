// Sign-up sheets, under /StudyBible/api/sheets (notes/SHEETS.md). Someone makes
// one and sends its link; whoever has the link writes one line on it. No
// account: the maker's device keeps a key that shows and changes everything,
// and each line's device a key for that line. Everything is asked for with
// POST, so that no key is ever part of an address.
//
//   POST /                { kind, title, about, ends? }     → { id, key }
//   POST /<id>            { key?, me? }                     the sheet, as that person may see it
//   POST /<id>/line       { me?, data }                     write or change my line → { me, n }
//   POST /<id>/unline     { me } or { key, n }              take a line off
//   POST /<id>/take       { n, data: { name } }             take a line its writer offered
//   POST /<id>/note       { key, n, data }                  what the maker writes on a line
//   POST /<id>/change     { key, title, about, ends? }
//   POST /<id>/end        { key }                           erase it for everyone
//
// Road groups (notes/ROADGROUPS.md) added these:
//   POST /near            {}                                every group and church that may be found
//   POST /<id>/sound/<ticket>   a recording                 for the line the ticket was given for
//   GET  /<id>/sound/<name>                                 that recording
//   GET  /waiting, POST /<id>/show { yes }                  admin: what waits to be looked at
// With `tell: true`, someone signed in is told on their phone when it matters.
import { currentSession, fail, json, overLimit, random, readBody, sha256, type D1Database } from './account';
import { takeSound } from './kept';
import type { MediaFiles } from './media';
import { notify, type PushEnv } from './push';
import { isAdmin, type AccessEnv } from './siege/access';

interface Kind {
  /** What the sheet itself may say. */
  about: string[];
  /** What a line may say; `must` cannot be left out. */
  line: string[];
  must: string[];
  /** Only the maker sees these. '*' is every line but one's own. */
  hidden: string[];
  /** Where only so many lines may name the same thing: [the line's field, the sheet's list of "thing|how many"]. */
  room?: [string, string];
  /** One device may write more than one line. */
  many?: boolean;
  /** What only the maker writes on a line. */
  desk?: string[];
  /** A line may be offered to someone else: the field that says so. */
  swap?: string;
  /** Days after the last day until it is erased; thirty if not said. */
  gone?: number;
  /** It stays for as long as its maker looks in once a year. */
  lasts?: boolean;
  /** Counts what a line brings, not lines, against `room`. */
  sums?: string;
  /** Anyone can find it once the owner has looked at it. */
  listed?: boolean;
  /** What of the sheet only its maker sees, and those the maker said yes to. */
  secret?: string;
  /** A line may carry a recording. */
  sound?: boolean;
  /** The page it opens on, for notes to a phone. */
  page?: string;
}
export const SHEETS: Record<string, Kind> = {
  crew: { about: ['item', 'sizes', 'price', 'note'], line: ['name', 'size', 'count', 'note'], must: ['name', 'size', 'count'], hidden: ['*'] },
  // A new person says hello to a church (24.4).
  visitor: { about: ['words', 'church'], line: ['name', 'reach', 'from', 'pray'], must: ['name'], hidden: ['*'], desk: ['who', 'done'] },
  // Who serves when (24.5). A job is "2027-01-03 Greeter", with "|2" where two are wanted.
  serve: { about: ['jobs', 'note'], line: ['name', 'job', 'swap'], must: ['name', 'job'], hidden: [], room: ['job', 'jobs'], many: true, swap: 'swap' },
  // Prayer requests, each given to one person to follow up (24.6).
  desk: { about: ['words'], line: ['name', 'text', 'reach', 'quiet'], must: ['text'], hidden: ['*'], many: true, desk: ['who', 'done', 'told'] },
  // Who is home after a ride (18.5). `due` is when to ask, in milliseconds.
  home: { about: ['where', 'note', 'due'], line: ['name', 'home', 'watch'], must: ['name'], hidden: [], gone: 1, page: 'riders/home' },
  // A ride day (18.3). A stop is "Place|ROM 8:28|note".
  ride: { about: ['start', 'place', 'stops', 'note'], line: ['name', 'coming', 'with'], must: ['name', 'coming'], hidden: [], gone: 7 },
  // Broken down on the road (18.6).
  hand: { about: ['need', 'spot', 'note', 'tel', 'name', 'done'], line: ['name', 'can', 'note'], must: ['name', 'can'], hidden: [], gone: 1, page: 'riders/hand' },
  // Those who have died (18.8).
  wall: { about: ['note'], line: ['name', 'born', 'died', 'ref', 'words', 'by'], must: ['name'], hidden: [], many: true, lasts: true },
  // What a shelter or a recovery house needs (25.9). A need is "Socks|20".
  place: { about: ['needs', 'who', 'note'], line: ['name', 'thing', 'count', 'brought'], must: ['name', 'thing'], hidden: [], room: ['thing', 'needs'], sums: 'count', many: true, lasts: true },
  // Two churches praying for each other (24.10).
  sister: { about: ['note'], line: ['name', 'what', 'text'], must: ['name', 'what', 'text'], hidden: [], many: true, lasts: true },
  // A chapter, one verse each (20.10).
  chain: { about: ['ref', 'parts'], line: ['name', 'part'], must: ['name', 'part'], hidden: [], room: ['part', 'parts'], many: true, sound: true, gone: 7 },
  // Who in the group can be reached tonight. A night is "2027-01-03".
  watch: { about: ['note'], line: ['name', 'tel', 'night'], must: ['name', 'tel', 'night'], hidden: [], many: true, gone: 7 },
  // A few recorded words from each, for someone's milestone. Only the maker hears them.
  chip: { about: ['days', 'day'], line: ['name'], must: ['name'], hidden: ['*'], many: true, sound: true },
  // A group (18.2) or a church (18.9) anyone can find, once looked at.
  near: { about: ['what', 'area', 'spot', 'when', 'words', 'place', 'meet'], line: ['name', 'reach', 'note'], must: ['name', 'reach'], hidden: ['*'], desk: ['yes'], secret: 'meet', listed: true, lasts: true, page: 'riders/near' },
};
const ID = /^[A-Za-z0-9_-]{12}$/;
const DAY = 86_400_000;
const MOST_LINES = 300;
type Data = Record<string, string | string[]>;
interface Row { id: string; kind: string; title: string; about: string; owner: string; ends: number; made: number; listed: number; user: string | null }
interface Line { n: number; data: string; key: string; at: number; user: string | null }
export interface SheetsEnv extends PushEnv, AccessEnv { FILES?: MediaFiles }
const SOUND = 1_500_000;

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.normalize('NFC').replace(/[^\P{C}\n]/gu, '').trim().slice(0, most) : '');
/** Only the fields a kind knows, as text or as lists of text. */
export function clean(raw: unknown, fields: string[], most: number): Data {
  const out: Data = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const f of fields) {
    const v = (raw as Record<string, unknown>)[f];
    if (Array.isArray(v)) out[f] = v.slice(0, 60).map((x) => words(x, 160)).filter(Boolean);
    else if (words(v, most)) out[f] = words(v, most);
  }
  return out;
}
/** What a sheet says, as its kind keeps it: a place on the map only to about ten kilometers. */
function told(raw: unknown, kind: Kind): Data {
  const out = clean(raw, kind.about, 1500);
  if (out.spot && kind.listed) {
    const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(String(out.spot));
    if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) out.spot = `${(+m[1]).toFixed(1)},${(+m[2]).toFixed(1)}`;
    else delete out.spot;
  }
  // A group meets where its leader says, and only to those the leader says it to.
  if (kind.listed && out.what !== 'church') delete out.place;
  return out;
}
const dueOf = (about: Data, now: number) => { const at = Number(about.due); return at > now - DAY && at < now + 30 * DAY ? at : null; };
/** How many of a thing are wanted: "Bread|2" is two. */
export const wanted = (list: string | string[] | undefined, thing: string) => {
  const at = (Array.isArray(list) ? list : []).map((x) => x.split('|')).find((x) => x[0] === thing);
  return at ? Math.max(1, Number(at[1]) || 1) : 0;
};

export async function sheetsApi(request: Request, rest: string, env: SheetsEnv, now = Date.now(), later: (p: Promise<unknown>) => void = (p) => void p.catch(() => {})): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Sign-up sheets are not on yet.', 503);
  const [id, act, extra] = rest.split('/').filter(Boolean);
  if (request.method === 'GET' && id === 'waiting') {
    if (!(await admin(db, env, request, now))) return fail('Not allowed.', 403);
    return json({ waiting: (await db.prepare('SELECT id, title, about, made FROM sheets WHERE listed = 1 ORDER BY made LIMIT 50').all<Row>()).results.map((r) => ({ ...r, about: JSON.parse(r.about) })) });
  }
  if (request.method === 'GET' && act === 'sound' && extra && ID.test(id) && TICKET.test(extra)) {
    const got = await env.FILES?.get(`chain/${id}/${extra}`);
    return got?.body ? new Response(got.body, { headers: { 'content-type': got.httpMetadata?.contentType ?? 'audio/webm', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } }) : fail('Not found.', 404);
  }
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  if (act === 'sound') return takeOne(request, db, env.FILES, id, extra ?? '', now);
  const body = (await readBody(request)) ?? {};
  const ends = () => Math.min(now + 366 * DAY, Math.max(now + DAY, typeof body.ends === 'number' && body.ends > 0 ? body.ends : now + 90 * DAY));

  /** The account to tell, when someone signed in asked for it. */
  const user = async () => (body.tell === true ? ((await currentSession(db, request, now))?.user ?? null) : null);
  const tell = (kind: Kind, to: (string | null | undefined)[], title: string, text: string) => {
    const users = to.filter((x): x is string => !!x);
    if (kind.page && users.length) later(notify(db, env, users, 'groups', { title, body: text, open: `${kind.page}#${id}`, tag: `sheet-${id}` }, now));
  };
  if (id === 'near') {
    const all = (await db.prepare('SELECT id, title, about FROM sheets WHERE listed = 2 AND ends > ? ORDER BY title LIMIT 2000').bind(now).all<Row>()).results;
    return json({ all: all.map((r) => { const about = JSON.parse(r.about) as Data; delete about.meet; return { id: r.id, title: r.title, ...about }; }) });
  }

  if (!id) {
    if (await overLimit(db, 'sheet', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const kind = Object.hasOwn(SHEETS, String(body.kind)) ? SHEETS[String(body.kind)] : null;
    const title = words(body.title, 80);
    if (!kind || !title) return fail('Give it a name first.', 400);
    const [made, key] = [random(9), random(24)];
    const about = told(body.about, kind);
    const last = kind.lasts ? now + 366 * DAY : ends();
    await db.prepare('INSERT INTO sheets (id, kind, title, about, owner, ends, made, listed, gone, due, user) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(made, String(body.kind), title, JSON.stringify(about), await sha256(key), last, now, kind.listed ? 1 : 0, last + (kind.gone ?? 30) * DAY, String(body.kind) === 'home' ? dueOf(about, now) : null, await user()).run();
    return json({ id: made, key });
  }
  const row = ID.test(id) ? await db.prepare('SELECT * FROM sheets WHERE id = ?').bind(id).first<Row>() : null;
  if (!row) return fail('This list is gone. Ask for a new link.', 404);
  const kind = SHEETS[row.kind];
  if (act === 'show' && kind.listed) {
    if (!(await admin(db, env, request, now))) return fail('Not allowed.', 403);
    await db.prepare('UPDATE sheets SET listed = ? WHERE id = ?').bind(body.yes === true ? 2 : 0, id).run();
    if (body.yes === true) tell(kind, [row.user], row.title, 'You are on the map now. People nearby can find you.');
    return json({ ok: true });
  }
  const mine = typeof body.key === 'string' && (await sha256(body.key)) === row.owner;
  const about = JSON.parse(row.about) as Data;
  const lines = async () => (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ? ORDER BY n').bind(id).all<Line>()).results;
  const keys = (Array.isArray(body.me) ? body.me : [body.me]).filter((k): k is string => typeof k === 'string' && !!k).slice(0, 60);
  const mes = await Promise.all(keys.map(sha256));
  const me = mes[0] ?? '';

  if (!act) {
    const all = await lines();
    if (mine && kind.lasts && row.ends < now + 300 * DAY) await db.prepare('UPDATE sheets SET ends = ?, gone = ? WHERE id = ?').bind(now + 366 * DAY, now + 396 * DAY, id).run();
    if (kind.secret && !mine && !all.some((l) => mes.includes(l.key) && JSON.parse(l.data).yes)) delete about[kind.secret];
    return json({
      kind: row.kind, title: row.title, about, ends: row.ends, listed: row.listed, stays: !!kind.lasts, gone: kind.gone ?? 30, mine, many: !!kind.many, count: all.length,
      lines: all.filter((l) => mine || mes.includes(l.key) || !kind.hidden.includes('*')).map((l) => {
        const data = JSON.parse(l.data) as Data;
        if (!mine) for (const f of kind.desk ?? []) if (!(f === 'yes' && mes.includes(l.key))) delete data[f];
        delete data.ticket;
        if (!mine && !mes.includes(l.key)) for (const f of kind.hidden) delete data[f];
        return { n: l.n, me: mes.includes(l.key), at: l.at, ...data };
      }),
    });
  }
  if (await overLimit(db, 'sheetLine', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);

  if (act === 'line') {
    if (row.ends < now) return fail('This list is closed.', 409);
    const data = clean(body.data, kind.line, 400);
    if (kind.must.some((f) => !data[f]?.length)) return fail('Something is missing. Fill in every line.', 400);
    const all = await lines();
    // With many lines to a device, only a line named by its number is changed.
    const old = me ? all.find((l) => l.key === me && (!kind.many || l.n === body.n)) : undefined;
    if (old) for (const f of kind.desk ?? []) { const was = JSON.parse(old.data)[f]; if (was) data[f] = was; }
    if (kind.room) {
      const [field, list] = kind.room;
      const thing = String(data[field]);
      const room = wanted(about[list], thing);
      if (!room) return fail('That is no longer on the list.', 409);
      const size = (d: Data) => (kind.sums ? Math.min(999, Math.max(1, Math.round(Number(d[kind.sums])) || 1)) : 1);
      const had = all.filter((l) => l !== old).map((l) => JSON.parse(l.data) as Data).filter((d) => d[field] === thing).reduce((n, d) => n + size(d), 0);
      if (had + size(data) > room) return fail('Someone just took that one. Pick another.', 409);
    }
    if (old && kind.sound) for (const f of ['sound', 'ticket']) { const was = JSON.parse(old.data)[f]; if (was) data[f] = was; }
    const ticket = kind.sound ? { ticket: (data.ticket = random(18)) } : {};
    if (old) {
      await db.prepare('UPDATE sheet_lines SET data = ?, at = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify(data), now, id, old.n).run();
      return json({ me: body.me, n: old.n, ...ticket });
    }
    if (all.length >= MOST_LINES) return fail('This list is full.', 409);
    const key = random(18);
    const n = (all.at(-1)?.n ?? 0) + 1;
    await db.prepare('INSERT INTO sheet_lines (sheet, n, data, key, at, user) VALUES (?, ?, ?, ?, ?, ?)').bind(id, n, JSON.stringify(data), await sha256(key), now, await user()).run();
    if (row.kind !== 'home') tell(kind, [row.user], row.title, kind.listed ? `${data.name} would like to come. Open it to answer.` : `${data.name} answered.`);
    return json({ me: key, n, ...ticket });
  }
  if (act === 'unline') {
    if (mine && Number.isInteger(body.n)) await db.prepare('DELETE FROM sheet_lines WHERE sheet = ? AND n = ?').bind(id, body.n as number).run();
    else if (me) await db.prepare('DELETE FROM sheet_lines WHERE sheet = ? AND key = ?').bind(id, me).run();
    else return fail('Not allowed.', 403);
    return json({ ok: true });
  }
  if (act === 'take' && kind.swap) {
    // A line its owner offered goes to whoever takes it first.
    const l = (await lines()).find((x) => x.n === body.n);
    const was = l && (JSON.parse(l.data) as Data);
    const name = clean(body.data, ['name'], 60).name;
    if (!was?.[kind.swap] || !name) return fail('Someone just took that one. Pick another.', 409);
    delete was[kind.swap];
    const key = random(18);
    const done = await db.prepare('UPDATE sheet_lines SET data = ?, key = ?, at = ? WHERE sheet = ? AND n = ? AND data = ?').bind(JSON.stringify({ ...was, name }), await sha256(key), now, id, l!.n, l!.data).run();
    if (!(done as { meta?: { changes?: number } }).meta?.changes) return fail('Someone just took that one. Pick another.', 409);
    return json({ me: key, n: l!.n });
  }
  if (!mine) return fail('Only the person who made this list can change it.', 403);
  if (act === 'note' && kind.desk) {
    const l = (await lines()).find((x) => x.n === body.n);
    if (!l) return fail('Not found.', 404);
    const data = JSON.parse(l.data) as Data;
    for (const f of kind.desk) { const v = clean(body.data, [f], 60)[f]; if (v) data[f] = v; else delete data[f]; }
    await db.prepare('UPDATE sheet_lines SET data = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify(data), id, l.n).run();
    if (kind.secret && data.yes === '1') tell(kind, [l.user], row.title, 'They said yes. Open it to see where they meet.');
    return json({ ok: true });
  }
  if (act === 'change') {
    const title = words(body.title, 80) || row.title;
    const next = told(body.about, kind);
    const last = body.ends ? ends() : row.ends;
    // Whatever strangers read is looked at again after a change.
    const same = title === row.title && JSON.stringify({ ...next, meet: '' }) === JSON.stringify({ ...(JSON.parse(row.about) as Data), meet: '' });
    await db.prepare('UPDATE sheets SET title = ?, about = ?, ends = ?, gone = ?, listed = ? WHERE id = ?').bind(title, JSON.stringify(next), last, last + (kind.gone ?? 30) * DAY, kind.listed && !same ? 1 : row.listed, id).run();
    return json({ ok: true });
  }
  if (act === 'end') {
    await db.batch([db.prepare('DELETE FROM sheet_lines WHERE sheet = ?').bind(id), db.prepare('DELETE FROM sheets WHERE id = ?').bind(id)]);
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}

const TICKET = /^[A-Za-z0-9_-]{24}$/;
async function admin(db: D1Database, env: SheetsEnv, request: Request, now: number) {
  const session = await currentSession(db, request, now);
  return !!session && (await isAdmin(db, env, session.user));
}

/** A recording for the line whose ticket this is. The ticket is used up. */
async function takeOne(request: Request, db: D1Database, files: MediaFiles | undefined, id: string, ticket: string, now: number): Promise<Response> {
  if (!files) return fail('Sign-up sheets are not on yet.', 503);
  if (!ID.test(id) || !TICKET.test(ticket)) return fail('Not found.', 404);
  if (await overLimit(db, 'sheetLine', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
  const l = (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ?').bind(id).all<Line>()).results.find((x) => JSON.parse(x.data).ticket === ticket);
  if (!l) return fail('Not found.', 404);
  const name = random(18);
  const bad = await takeSound(request, files, `chain/${id}/${name}`, SOUND);
  if (bad) return fail(bad, 400);
  const { ticket: _, sound: old, ...data } = JSON.parse(l.data) as Data;
  await db.prepare('UPDATE sheet_lines SET data = ?, at = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify({ ...data, sound: name }), now, id, l.n).run();
  if (old) await files.delete(`chain/${id}/${String(old)}`);
  return json({ ok: true });
}

/** Each minute: asks who is not home yet, once the time they gave has passed. */
export async function homeTick(db: D1Database, env: PushEnv, now: number) {
  const late = (await db.prepare('SELECT id, title FROM sheets WHERE due IS NOT NULL AND due <= ? LIMIT 20').bind(now).all<{ id: string; title: string }>()).results;
  for (const s of late) {
    await db.prepare('UPDATE sheets SET due = NULL WHERE id = ?').bind(s.id).run();
    const lines = (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ?').bind(s.id).all<Line>()).results.map((l) => ({ user: l.user, ...(JSON.parse(l.data) as { name: string; home?: string; watch?: string }) }));
    const out = lines.filter((l) => !l.home && !l.watch);
    if (!out.length) continue;
    const say = (to: typeof lines, body: string, plain: string) => {
      const users = to.map((l) => l.user).filter((x): x is string => !!x);
      return users.length ? notify(db, env, users, 'groups', { title: s.title, body, plain, open: `riders/home#${s.id}`, tag: `home-${s.id}` }, now) : null;
    };
    await say(out, 'Did you make it home? Tap to tell them.', 'Did you make it home? Tap to tell them.');
    await say(lines.filter((l) => !out.includes(l)), `Not home yet: ${out.map((l) => l.name).join(', ')}. Give them a call.`, 'Someone has not said they are home. Give them a call.');
  }
}

/** Erases sheets when their time has come, and recordings whose sheet is gone. */
export async function tidySheets(db: D1Database, now: number, files?: MediaFiles) {
  const old = 'SELECT id FROM sheets WHERE COALESCE(gone, ends + 2592000000) < ?';
  await db.batch([db.prepare(`DELETE FROM sheet_lines WHERE sheet IN (${old})`).bind(now), db.prepare('DELETE FROM sheets WHERE COALESCE(gone, ends + 2592000000) < ?').bind(now)]);
  if (!files) return;
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const got = await files.list({ prefix: 'chain/', cursor, limit: 500 });
    for (const o of got.objects) {
      if (o.uploaded.getTime() > now - 3_600_000) continue;
      const [, sheet, name] = o.key.split('/');
      if (!(await db.prepare('SELECT 1 AS x FROM sheet_lines WHERE sheet = ? AND data LIKE ?').bind(sheet, `%"sound":"${name}"%`).first())) await files.delete(o.key);
    }
    if (!got.truncated) return;
    cursor = got.cursor;
  }
}
