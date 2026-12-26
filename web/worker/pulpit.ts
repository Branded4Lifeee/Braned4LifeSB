// Sermon pages, under /StudyBible/api/pulpit (notes/KEEP.md): a sermon the
// pastor recorded, with its outline, its verses and three clips. A draft is
// seen by nobody else until it is put up.
//
//   GET    /                    mine
//   POST   /                    a draft: {title, by, date, ...} -> {id}
//   GET    /church/<id>         what a church has up, newest first
//   GET    /<id>                one page
//   PUT    /<id>                changes it; {open: true} puts it up
//   PUT    /<id>/sound          its recording
//   GET    /<id>/sound
//   DELETE /<id>
//   POST   /<id>/report
//
// Each is a row of `things` of kind 'talk'; the sound is in R2, talks/<id>.
import { currentSession, fail, json, overLimit, type D1Database } from './account';
import { takeSound } from './kept';
import { serveMedia, type MediaFiles } from './media';

/** How many sermons a church, or a pastor without a church page, may have up. */
export const MOST_UP = 20;
/** Everything one account may keep here, drafts too. */
const MOST_ALL = 60;
/** Four hours of speech at 32,000 bits a second. */
const BYTES = 60_000_000;
const BODY = 60_000;
const ID = /^[a-z0-9]{12}$/;
const CHURCH = /^[a-z0-9-]{3,40}$/;
/** As Siege writes a passage: "JHN.3.16" or "ROM.8.28-30". */
const REF = /^[A-Z0-9]{2,7}\.\d{1,3}(\.\d{1,3})?(-\d{1,3}(\.\d{1,3})?)?$/;

type Raw = Record<string, unknown>;
export interface Talk {
  title: string;
  by: string;
  date: string;
  idea: string;
  passage: string | null;
  points: { title: string; says: string; ref: string | null; at: number }[];
  verses: { ref: string; why: string }[];
  clips: { title: string; from: number; to: number; says: string }[];
  /** The week's study made from it. */
  week?: { sum: string[]; ask: string[]; pray: string };
  secs: number;
  church: string | null;
  open: boolean;
  sound: boolean;
}

const words = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');
const time = (v: unknown, most: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(most, Math.max(0, Math.round(v * 10) / 10)) : 0);
const ref = (v: unknown) => (typeof v === 'string' && REF.test(v) ? v : null);
const rows = (v: unknown, most: number): Raw[] => (Array.isArray(v) ? v : []).slice(0, most).filter((x): x is Raw => !!x && typeof x === 'object');

/** What a page holds, checked; null without a title. */
export function talkOf(b: Raw): Omit<Talk, 'church' | 'open' | 'sound'> | null {
  const title = words(b.title, 120);
  if (!title) return null;
  const secs = time(b.secs, 6 * 3600);
  return {
    title,
    by: words(b.by, 60),
    date: typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
    idea: words(b.idea, 600),
    passage: ref(b.passage),
    points: rows(b.points, 12).map((p) => ({ title: words(p.title, 140), says: words(p.says, 700), ref: ref(p.ref), at: time(p.at, secs) })).filter((p) => p.title),
    verses: rows(b.verses, 30).flatMap((v) => (ref(v.ref) ? [{ ref: ref(v.ref)!, why: words(v.why, 240) }] : [])),
    clips: rows(b.clips, 3).map((c) => ({ title: words(c.title, 140), from: time(c.from, secs), to: time(c.to, secs), says: words(c.says, 1400) })).filter((c) => c.to > c.from && c.to - c.from <= 90),
    secs,
    ...weekOf(b.week),
  };
}
function weekOf(v: unknown): Pick<Talk, 'week'> {
  const w = (v && typeof v === 'object' ? v : {}) as Raw;
  const list = (x: unknown) => (Array.isArray(x) ? x : []).slice(0, 8).map((q) => words(q, 600)).filter(Boolean);
  const ask = list(w.ask);
  return ask.length ? { week: { sum: list(w.sum), ask, pray: words(w.pray, 900) } } : {};
}

interface Row {
  id: string;
  user: string;
  data: string;
  at: number;
}
const get = (db: D1Database, id: string) => db.prepare("SELECT id, user, data, at FROM things WHERE id = ? AND kind = 'talk'").bind(id).first<Row>();
const brief = (r: Row) => {
  const d = JSON.parse(r.data) as Talk;
  return { id: r.id, at: r.at, title: d.title, by: d.by, date: d.date, secs: d.secs, open: d.open, sound: d.sound, church: d.church };
};

async function body(request: Request): Promise<Raw | null> {
  const text = await request.text();
  if (text.length > BODY) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

export async function pulpitApi(request: Request, rest: string, env: { DB?: D1Database; FILES?: MediaFiles }, now = Date.now()): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const [first, part] = rest.split('/').filter(Boolean);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);

  if (first === 'church' && method === 'GET') {
    if (!CHURCH.test(part ?? '')) return fail('Not found', 404);
    const all = (await db.prepare("SELECT id, user, data, at FROM things WHERE kind = 'talk' AND json_extract(data, '$.church') = ? AND json_extract(data, '$.open') = 1 ORDER BY json_extract(data, '$.date') DESC, at DESC LIMIT ?").bind(part, MOST_UP).all<Row>()).results;
    return json({ talks: all.map(brief) });
  }

  const me = (await currentSession(db, request, now))?.user ?? null;
  if (method !== 'GET' && (await overLimit(db, 'talk', request, now, me ?? undefined))) return fail('Too many changes. Wait an hour and try again.', 429);
  /** The church page [id], if it is this person's own. */
  const church = async (id: unknown) => (typeof id === 'string' && CHURCH.test(id) && (await db.prepare("SELECT 1 FROM things WHERE id = ? AND kind = 'church' AND user = ?").bind(id, me).first()) ? id : null);

  if (!first) {
    if (!me) return fail('Sign in first.', 401);
    const mine = (await db.prepare("SELECT id, user, data, at FROM things WHERE kind = 'talk' AND user = ? ORDER BY at DESC").bind(me).all<Row>()).results;
    if (method === 'GET') {
      const churches = (await db.prepare("SELECT id, json_extract(data, '$.name') AS name FROM things WHERE kind = 'church' AND user = ? ORDER BY at").bind(me).all<{ id: string; name: string }>()).results;
      return json({ talks: mine.map(brief), churches });
    }
    if (method !== 'POST') return fail('Not found', 404);
    if (mine.length >= MOST_ALL) return fail('There are too many of these. Remove one first.', 400);
    const b = await body(request);
    const data = b && talkOf(b);
    if (!data) return fail('Fill in the missing parts first.', 400);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => (x % 36).toString(36)).join('');
    const talk: Talk = { ...data, church: await church(b.church), open: false, sound: false };
    await db.prepare("INSERT INTO things (id, kind, convo, user, data, at, until) VALUES (?, 'talk', NULL, ?, ?, ?, NULL)").bind(id, me, JSON.stringify(talk), now).run();
    return json({ id }, 201);
  }

  if (!ID.test(first)) return fail('Not found', 404);
  const row = await get(db, first);
  const talk = row && (JSON.parse(row.data) as Talk);
  const mine = !!me && row?.user === me;
  // A draft says nothing about itself, not even that it is there.
  if (!row || !talk || (!talk.open && !mine)) return fail('There is nothing at this link any more.', 404);
  const key = `talks/${row.id}`;
  const save = (next: Talk) => db.prepare('UPDATE things SET data = ? WHERE id = ?').bind(JSON.stringify(next), row.id).run();

  if (part === 'sound') {
    if (method === 'GET') return serveMedia(request, files, key);
    if (method !== 'PUT') return fail('Not found', 404);
    if (!mine) return fail('Only the person who made this can do that.', 403);
    if (talk.open) return fail('Take the page down before you change its recording.', 409);
    const wrong = await takeSound(request, files, key, BYTES);
    if (wrong) return fail(wrong, 400);
    await save({ ...talk, sound: true });
    return json({ ok: true });
  }
  if (part === 'report' && method === 'POST') {
    await db.prepare('INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES (?, ?, 0, ?, ?, ?, ?)').bind(me, row.id, row.user, row.data.slice(0, 2000), 'No reason given', now).run();
    return json({ ok: true });
  }
  if (part) return fail('Not found', 404);

  if (method === 'GET') {
    const at = talk.church && (await db.prepare("SELECT json_extract(data, '$.name') AS name FROM things WHERE id = ? AND kind = 'church'").bind(talk.church).first<{ name: string }>());
    return json({ id: row.id, mine, ...talk, church: at ? { id: talk.church, name: at.name } : null });
  }
  if (!mine) return fail('Only the person who made this can do that.', 403);
  if (method === 'DELETE') {
    await db.prepare('DELETE FROM things WHERE id = ?').bind(row.id).run();
    await files.delete(key);
    return json({ ok: true });
  }
  if (method === 'PUT') {
    const b = await body(request);
    const data = b && talkOf(b);
    if (!data) return fail('Fill in the missing parts first.', 400);
    const next: Talk = { ...data, church: await church(b.church), open: b.open === true, sound: talk.sound };
    if (next.open && !next.sound) return fail('Send the recording first.', 400);
    if (next.open && (!talk.open || next.church !== talk.church)) {
      const up = (
        await db
          .prepare("SELECT id, user, data, at FROM things WHERE kind = 'talk' AND user = ? AND id != ? AND json_extract(data, '$.open') = 1 AND json_extract(data, '$.church') IS ? ORDER BY json_extract(data, '$.date'), at")
          .bind(me, row.id, next.church)
          .all<Row>()
      ).results;
      if (up.length >= MOST_UP) {
        // The oldest goes only once its owner has said so.
        const oldest = up[0];
        if (b.instead !== oldest.id) return json({ error: 'There is room for 20 sermons.', oldest: brief(oldest) }, 409);
        await db.prepare('DELETE FROM things WHERE id = ?').bind(oldest.id).run();
        await files.delete(`talks/${oldest.id}`);
      }
    }
    await save(next);
    return json({ ok: true });
  }
  return fail('Not found', 404);
}
