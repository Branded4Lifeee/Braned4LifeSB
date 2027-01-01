// The open rooms, under /StudyBible/api/open (notes/OPENROOMS.md): public
// rooms that are always there. Anyone can read them; writing needs an account.
//
//   GET    /?day=                 the rooms, with how much is in each and the newest
//   GET    /<room>?after= or ?before=   posts
//   GET    /<room>/live           WebSocket: hears of changes (openroom.ts)
//   POST   /<room>                { text, key, re } write
//   DELETE /<room>/<n>            take back my own (an admin: anyone's)
//   POST   /<room>/<n>/amen       Amen, again to undo
//   POST   /<room>/<n>/report     { reason }
//   POST   /<day>/read            I read this day's chapter (no account)
//   POST   /stop/<user>           admin: they can no longer write here, and what they wrote goes
import { currentSession, fail, json, overLimit, readBody, sha256, type D1Database } from './account';
import { blockedEither, clean, type Person } from './messages';
import { notify, type PushEnv } from './push';
import { isAdmin, type AccessEnv } from './siege/access';
import { isDay, isPrivate, isRoom, localDay, LONGEST, STANDING } from '../src/lib/live/openrooms';

export interface OpenEnv extends AccessEnv, PushEnv {
  DB?: D1Database;
  OPEN?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
}

const PAGE = 60;
/** This many people reporting a post hides it until the owner has looked. */
export const HIDE_AT = 3;
/** Posts reported from an open room are kept in `reports` under this and the room's name. */
export const REPORTED = 'open:';
const USER = /^[A-Za-z0-9_-]{8,40}$/;

export interface Post {
  n: number;
  from: Person;
  text: string;
  at: number;
  mine: boolean;
  /** Only on my own: which of this device's waiting messages it is. */
  key?: string;
  amens: number;
  iAmen: boolean;
  re: { n: number; name: string; text: string } | null;
}

type Row = { n: number; user: string; key: string; name: string | null; colour: number | null; text: string; at: number; amens: number; mine_amen: number; re: number | null; re_name: string | null; re_text: string | null };

/** A post is seen unless it is hidden, or one of the two blocked the other. The writer still sees a hidden one. */
const SEEN = `(p.hidden = 0 OR p.user = ?1) AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.user = ?1 AND b.blocked = p.user) OR (b.user = p.user AND b.blocked = ?1))`;
const SELECT = `SELECT p.n, p.user, p.key, u.name, u.colour, p.text, p.at, p.re,
  (SELECT count(*) FROM open_amens a WHERE a.n = p.n) AS amens,
  (SELECT count(*) FROM open_amens a WHERE a.n = p.n AND a.user = ?1) AS mine_amen,
  q.text AS re_text, qu.name AS re_name
  FROM open_posts p LEFT JOIN users u ON u.id = p.user
  LEFT JOIN open_posts q ON q.n = p.re AND q.hidden = 0 AND q.user NOT IN (SELECT blocked FROM blocks WHERE user = ?1)
  LEFT JOIN users qu ON qu.id = q.user`;

const shown = (r: Row, me: string): Post => ({
  n: r.n,
  from: { id: r.user, name: r.name ?? 'Someone', colour: r.colour ?? 0 },
  text: r.text,
  at: r.at,
  mine: r.user === me,
  ...(r.user === me ? { key: r.key } : {}),
  amens: r.amens,
  iAmen: !!r.mine_amen,
  re: r.re_text === null ? null : { n: r.re!, name: r.re_name ?? 'Someone', text: r.re_text.slice(0, 120) },
});

async function rooms(db: D1Database, me: string, day: string) {
  const out = [];
  for (const room of [day, ...STANDING]) {
    const count = await db.prepare(`SELECT count(*) AS n, coalesce(max(n), 0) AS top FROM open_posts p WHERE p.room = ?2 AND ${SEEN}`).bind(me, room).first<{ n: number; top: number }>();
    const last = count?.n
      ? await db.prepare(`SELECT p.text, p.at, u.name FROM open_posts p LEFT JOIN users u ON u.id = p.user WHERE p.n = ?`).bind(count.top).first<{ text: string; at: number; name: string | null }>()
      : null;
    out.push({ room, posts: count?.n ?? 0, top: count?.top ?? 0, last: last && { text: last.text.slice(0, 140), at: last.at, name: last.name ?? 'Someone' } });
  }
  return out;
}

const readers = async (db: D1Database, day: string) => (await db.prepare('SELECT count(*) AS n FROM open_read WHERE day = ?').bind(day).first<{ n: number }>())?.n ?? 0;
const device = async (request: Request) => {
  const who = request.headers.get('x-b4l-who') ?? '';
  return /^[a-z0-9]{12,40}$/.test(who) ? (await sha256(`b4l open ${who}`)).slice(0, 24) : null;
};

/** Everything of a deleted account. Its reports stay without its name (forgetMessages). */
export async function forgetOpen(db: D1Database, user: string) {
  await db.batch([
    db.prepare('DELETE FROM open_amens WHERE user = ?').bind(user),
    db.prepare('DELETE FROM open_posts WHERE user = ?').bind(user),
    db.prepare('DELETE FROM open_banned WHERE user = ?').bind(user),
  ]);
}

/** After accounts unused for 2 years are deleted. */
export async function tidyOpen(db: D1Database) {
  const gone = 'NOT IN (SELECT id FROM users)';
  await db.batch([
    db.prepare(`DELETE FROM open_amens WHERE user ${gone}`),
    db.prepare(`DELETE FROM open_posts WHERE user ${gone}`),
    db.prepare(`DELETE FROM open_banned WHERE user ${gone}`),
  ]);
}

/** What a person wrote, for their account export. */
export async function exportOpen(db: D1Database, user: string) {
  const rows = await db.prepare('SELECT room, text, at FROM open_posts WHERE user = ? ORDER BY n').bind(user).all<{ room: string; text: string; at: number }>();
  return rows.results.map((r) => ({ in: `the open room ${r.room}`, text: r.text, at: new Date(r.at).toISOString() }));
}

export async function openApi(request: Request, rest: string, env: OpenEnv, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('The open rooms are not on yet.', 503);
  const [room, second, third, more] = rest.split('/').filter(Boolean);
  const method = request.method;
  const url = new URL(request.url);
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  if (more !== undefined) return fail('Not found', 404);

  const tell = (to: string, what: unknown) => {
    if (env.OPEN) later(env.OPEN.get(env.OPEN.idFromName(to)).fetch(new Request('https://open/tell', { method: 'POST', body: JSON.stringify(what) })).catch(() => {}));
  };

  if (room && room !== 'stop' && !isRoom(room, now)) return fail('There is no such room.', 404);
  if (room && second === 'live' && !third && method === 'GET') {
    if (!env.OPEN) return fail('The open rooms are not on yet.', 503);
    return env.OPEN.get(env.OPEN.idFromName(room)).fetch(request);
  }

  // Reading a day's chapter together needs no account.
  if (room && isDay(room) && second === 'read' && !third && method === 'POST') {
    const who = await device(request);
    if (!who) return fail('That did not work. Try again.', 400);
    if (await overLimit(db, 'openRead', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    await db.prepare('INSERT OR IGNORE INTO open_read (day, who) VALUES (?, ?)').bind(room, who).run();
    return json({ read: await readers(db, room), iRead: true });
  }

  const me = (await currentSession(db, request, now))?.user ?? '';

  if (!room && method === 'GET') {
    const asked = url.searchParams.get('day') ?? '';
    const day = isDay(asked) && isRoom(asked, now) ? asked : localDay(new Date(now));
    return json({ rooms: await rooms(db, me, day), read: await readers(db, day) });
  }

  if (room && !second && method === 'GET') {
    const num = (k: string) => Math.max(0, Math.floor(Number(url.searchParams.get(k)) || 0));
    const [after, before] = [num('after'), num('before')];
    const rows = after
      ? (await db.prepare(`${SELECT} WHERE p.room = ?2 AND p.n > ?3 AND ${SEEN} ORDER BY p.n LIMIT ${PAGE}`).bind(me, room, after).all<Row>()).results
      : (await db.prepare(`${SELECT} WHERE p.room = ?2 AND p.n < ?3 AND ${SEEN} ORDER BY p.n DESC LIMIT ${PAGE}`).bind(me, room, before || Number.MAX_SAFE_INTEGER).all<Row>()).results.reverse();
    const out: Record<string, unknown> = { posts: rows.map((r) => shown(r, me)), more: rows.length === PAGE };
    if (!after && !before) {
      const who = isDay(room) ? await device(request) : null;
      if (isDay(room)) {
        out.read = await readers(db, room);
        out.iRead = !!who && !!(await db.prepare('SELECT 1 FROM open_read WHERE day = ? AND who = ?').bind(room, who).first());
      }
      out.admin = await isAdmin(db, env, me || null);
    }
    return json(out);
  }

  if (method === 'GET') return fail('Not found', 404);
  if (!me) return fail('Sign in to write here.', 401);

  if (room === 'stop' && USER.test(second ?? '') && !third && method === 'POST') {
    if (!(await isAdmin(db, env, me)) || second === me) return fail('Not allowed.', 403);
    const theirs = (await db.prepare('SELECT DISTINCT room FROM open_posts WHERE user = ?').bind(second).all<{ room: string }>()).results;
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO open_banned (user, at) VALUES (?, ?)').bind(second, now),
      db.prepare("UPDATE reports SET done = ? WHERE author = ? AND done IS NULL AND substr(convo, 1, 5) = 'open:'").bind(now, second),
      db.prepare('DELETE FROM open_posts WHERE user = ?').bind(second),
    ]);
    for (const r of theirs) tell(r.room, { t: 'gone', user: second });
    return json({ ok: true });
  }
  if (!room || room === 'stop') return fail('Not found', 404);

  const stopped = async () => !!(await db.prepare('SELECT 1 FROM open_banned WHERE user = ?').bind(me).first());

  if (!second && method === 'POST') {
    const b = await readBody(request);
    const text = clean(b?.text, LONGEST);
    const key = typeof b?.key === 'string' && /^[a-z0-9]{8,40}$/.test(b.key) ? b.key : null;
    if (!text) return fail('Write something first.', 400);
    if (!key) return fail('That did not work. Try again.', 400);
    const one = (n: number) => db.prepare(`${SELECT} WHERE p.n = ?2`).bind(me, n).first<Row>();
    // Sent before, but the answer never reached the phone.
    const had = await db.prepare('SELECT n FROM open_posts WHERE user = ? AND key = ?').bind(me, key).first<{ n: number }>();
    if (had) return json({ post: shown((await one(had.n))!, me) });
    if (await stopped()) return fail('You can no longer write in the open rooms.', 403);
    if (isPrivate(text)) return fail('To keep everyone safe, leave out links, email addresses and phone numbers here.', 400);
    if (await overLimit(db, 'openPost', request, now, me)) return fail('Too many messages. Wait a while and try again.', 429);
    const re = Number.isInteger(b?.re) ? await db.prepare(`SELECT p.n, p.user FROM open_posts p WHERE p.n = ?2 AND p.room = ?3 AND ${SEEN}`).bind(me, b!.re as number, room).first<{ n: number; user: string }>() : null;
    // Two tries at once: the second finds the first's.
    await db.prepare('INSERT OR IGNORE INTO open_posts (room, user, key, text, re, at) VALUES (?, ?, ?, ?, ?, ?)').bind(room, me, key, text, re?.n ?? null, now).run();
    const { n } = (await db.prepare('SELECT n FROM open_posts WHERE user = ? AND key = ?').bind(me, key).first<{ n: number }>())!;
    const post = shown((await one(n))!, me);
    tell(room, { t: 'new', n });
    if (re && re.user !== me && !(await blockedEither(db, me, re.user))) {
      later(notify(db, env, [re.user], 'messages', { title: post.from.name, body: text.length > 160 ? `${text.slice(0, 157)}…` : text, plain: 'Answered you in an open room', open: `live/open-${room}`, tag: `open-${room}` }, now));
    }
    return json({ post }, 201);
  }

  const n = Number(second);
  if (!Number.isInteger(n) || n < 1) return fail('Not found', 404);
  const post = await db.prepare(`SELECT p.n, p.user, p.text FROM open_posts p WHERE p.n = ?2 AND p.room = ?3 AND ${SEEN}`).bind(me, n, room).first<{ n: number; user: string; text: string }>();
  if (!post) return fail('That message is gone.', 404);

  if (!third && method === 'DELETE') {
    if (post.user !== me && !(await isAdmin(db, env, me))) return fail('Only the person who wrote this can take it back.', 403);
    await db.prepare('DELETE FROM open_posts WHERE n = ?').bind(n).run();
    tell(room, { t: 'gone', n });
    return json({ ok: true });
  }

  if (third === 'amen' && method === 'POST') {
    if (await stopped()) return fail('You can no longer write in the open rooms.', 403);
    if (await overLimit(db, 'openAmen', request, now, me)) return fail('Too many changes. Wait an hour and try again.', 429);
    const had = await db.prepare('SELECT 1 FROM open_amens WHERE n = ? AND user = ?').bind(n, me).first();
    await db.prepare(had ? 'DELETE FROM open_amens WHERE n = ? AND user = ?' : 'INSERT OR IGNORE INTO open_amens (n, user) VALUES (?, ?)').bind(n, me).run();
    const amens = (await db.prepare('SELECT count(*) AS c FROM open_amens WHERE n = ?').bind(n).first<{ c: number }>())?.c ?? 0;
    tell(room, { t: 'amen', n, amens });
    return json({ amens, iAmen: !had });
  }

  if (third === 'report' && method === 'POST') {
    if (post.user === me) return fail('That is your own message.', 400);
    if (await overLimit(db, 'openReport', request, now, me)) return fail('Too many changes. Wait an hour and try again.', 429);
    const reason = clean((await readBody(request))?.reason, 300) || 'No reason given';
    const convo = REPORTED + room;
    if (!(await db.prepare('SELECT 1 FROM reports WHERE reporter = ? AND convo = ? AND n = ?').bind(me, convo, n).first())) {
      await db.prepare('INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(me, convo, n, post.user, post.text, reason, now).run();
      // Only reports the owner has not answered count, so one let stand is not hidden again by the same few.
      const by = (await db.prepare('SELECT count(DISTINCT reporter) AS c FROM reports WHERE convo = ? AND n = ? AND done IS NULL').bind(convo, n).first<{ c: number }>())?.c ?? 0;
      if (by >= HIDE_AT) {
        await db.prepare('UPDATE open_posts SET hidden = 1 WHERE n = ?').bind(n).run();
        tell(room, { t: 'gone', n });
      }
    }
    return json({ ok: true });
  }
  return fail('Not found', 404);
}
