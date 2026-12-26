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
import { fail, json, overLimit, random, readBody, sha256, type D1Database } from './account';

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
}
export const SHEETS: Record<string, Kind> = {
  crew: { about: ['item', 'sizes', 'price', 'note'], line: ['name', 'size', 'count', 'note'], must: ['name', 'size', 'count'], hidden: ['*'] },
  // A new person says hello to a church (24.4).
  visitor: { about: ['words', 'church'], line: ['name', 'reach', 'from', 'pray'], must: ['name'], hidden: ['*'], desk: ['who', 'done'] },
  // Who serves when (24.5). A job is "2027-01-03 Greeter", with "|2" where two are wanted.
  serve: { about: ['jobs', 'note'], line: ['name', 'job', 'swap'], must: ['name', 'job'], hidden: [], room: ['job', 'jobs'], many: true, swap: 'swap' },
  // Prayer requests, each given to one person to follow up (24.6).
  desk: { about: ['words'], line: ['name', 'text', 'reach', 'quiet'], must: ['text'], hidden: ['*'], many: true, desk: ['who', 'done', 'told'] },
};
const ID = /^[A-Za-z0-9_-]{12}$/;
const DAY = 86_400_000;
const MOST_LINES = 300;
type Data = Record<string, string | string[]>;
interface Row { id: string; kind: string; title: string; about: string; owner: string; ends: number; made: number }
interface Line { n: number; data: string; key: string; at: number }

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
/** How many of a thing are wanted: "Bread|2" is two. */
export const wanted = (list: string | string[] | undefined, thing: string) => {
  const at = (Array.isArray(list) ? list : []).map((x) => x.split('|')).find((x) => x[0] === thing);
  return at ? Math.max(1, Number(at[1]) || 1) : 0;
};

export async function sheetsApi(request: Request, rest: string, env: { DB?: D1Database }, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Sign-up sheets are not on yet.', 503);
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const [id, act] = rest.split('/').filter(Boolean);
  const body = (await readBody(request)) ?? {};
  const ends = () => Math.min(now + 366 * DAY, Math.max(now + DAY, typeof body.ends === 'number' && body.ends > 0 ? body.ends : now + 90 * DAY));

  if (!id) {
    if (await overLimit(db, 'sheet', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const kind = Object.hasOwn(SHEETS, String(body.kind)) ? SHEETS[String(body.kind)] : null;
    const title = words(body.title, 80);
    if (!kind || !title) return fail('Give it a name first.', 400);
    const [made, key] = [random(9), random(24)];
    await db.prepare('INSERT INTO sheets (id, kind, title, about, owner, ends, made) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(made, String(body.kind), title, JSON.stringify(clean(body.about, kind.about, 1500)), await sha256(key), ends(), now).run();
    return json({ id: made, key });
  }
  const row = ID.test(id) ? await db.prepare('SELECT * FROM sheets WHERE id = ?').bind(id).first<Row>() : null;
  if (!row) return fail('This list is gone. Ask for a new link.', 404);
  const kind = SHEETS[row.kind];
  const mine = typeof body.key === 'string' && (await sha256(body.key)) === row.owner;
  const about = JSON.parse(row.about) as Data;
  const lines = async () => (await db.prepare('SELECT n, data, key, at FROM sheet_lines WHERE sheet = ? ORDER BY n').bind(id).all<Line>()).results;
  const keys = (Array.isArray(body.me) ? body.me : [body.me]).filter((k): k is string => typeof k === 'string' && !!k).slice(0, 60);
  const mes = await Promise.all(keys.map(sha256));
  const me = mes[0] ?? '';

  if (!act) {
    const all = await lines();
    return json({
      kind: row.kind, title: row.title, about, ends: row.ends, mine, many: !!kind.many, count: all.length,
      lines: all.filter((l) => mine || mes.includes(l.key) || !kind.hidden.includes('*')).map((l) => {
        const data = JSON.parse(l.data) as Data;
        if (!mine) for (const f of kind.desk ?? []) delete data[f];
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
      if (all.filter((l) => l !== old && JSON.parse(l.data)[field] === thing).length >= room) return fail('Someone just took that one. Pick another.', 409);
    }
    if (old) {
      await db.prepare('UPDATE sheet_lines SET data = ?, at = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify(data), now, id, old.n).run();
      return json({ me: body.me, n: old.n });
    }
    if (all.length >= MOST_LINES) return fail('This list is full.', 409);
    const key = random(18);
    const n = (all.at(-1)?.n ?? 0) + 1;
    await db.prepare('INSERT INTO sheet_lines (sheet, n, data, key, at) VALUES (?, ?, ?, ?, ?)').bind(id, n, JSON.stringify(data), await sha256(key), now).run();
    return json({ me: key, n });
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
    return json({ ok: true });
  }
  if (act === 'change') {
    const title = words(body.title, 80) || row.title;
    await db.prepare('UPDATE sheets SET title = ?, about = ?, ends = ? WHERE id = ?').bind(title, JSON.stringify(clean(body.about, kind.about, 1500)), body.ends ? ends() : row.ends, id).run();
    return json({ ok: true });
  }
  if (act === 'end') {
    await db.batch([db.prepare('DELETE FROM sheet_lines WHERE sheet = ?').bind(id), db.prepare('DELETE FROM sheets WHERE id = ?').bind(id)]);
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}

/** Erases sheets thirty days after their last day. */
export async function tidySheets(db: D1Database, now: number) {
  const old = now - 30 * DAY;
  await db.batch([db.prepare('DELETE FROM sheet_lines WHERE sheet IN (SELECT id FROM sheets WHERE ends < ?)').bind(old), db.prepare('DELETE FROM sheets WHERE ends < ?').bind(old)]);
}
