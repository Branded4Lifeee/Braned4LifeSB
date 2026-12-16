// Messages between accounts, under /StudyBible/api/messages (notes/MESSAGING.md).
//
// Groups stand on their own: made by anyone signed in, joined with an invite
// link, run by an owner and admins. Private conversations are between two
// accounts, opened with a person's message link or from a group both are in.
// There is no search of accounts. New messages are fetched by polling.
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';

export interface MessagesEnv {
  DB?: D1Database;
}

export const LONGEST = 1000;
const TITLE = 60;
const ABOUT = 300;
const REASON = 300;
const KEEP = 2000;
const FIRST = 80;
const PAGE = 200;
const MOST_MEMBERS = 200;
const MOST_CONVOS = 300;

const ID = /^[a-z0-9]{12}$/;
const CODE = /^[a-z0-9]{10}$/;
const USER = /^[A-Za-z0-9_-]{8,40}$/;

type Role = 'owner' | 'admin' | 'member';

interface Convo {
  id: string;
  kind: 'group' | 'direct';
  title: string;
  about: string;
  invite: string | null;
  pair: string | null;
  made: number;
  last: number;
}

interface Membership {
  role: Role;
  seen: number;
  muted: number;
}

export interface Person {
  id: string;
  name: string;
  colour: number;
}

export interface Member extends Person {
  role: Role;
  you: boolean;
}

export interface Message {
  n: number;
  from: Person;
  text: string;
  prayer: boolean;
  at: number;
  mine: boolean;
  praying: number;
  iPray: boolean;
}

/** One row on the list of conversations. */
export interface Summary {
  id: string;
  kind: 'group' | 'direct';
  title: string;
  about: string;
  /** The other person, for a private conversation. */
  with: Person | null;
  members: number;
  role: Role;
  muted: boolean;
  unread: number;
  last: { text: string; prayer: boolean; at: number; from: string; mine: boolean } | null;
  at: number;
  blocked: boolean;
}

function newCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

const clean = (s: unknown, most: number) =>
  typeof s === 'string'
    ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, most)
    : '';
const oneLine = (s: unknown, most: number) => clean(s, most).replace(/\s+/g, ' ');

const changed = (r: unknown) => !!(r as { meta?: { changes?: number } }).meta?.changes;

/** Unread messages of one member: from others, not from people they blocked. */
const UNREAD = `(SELECT count(*) FROM convo_messages x WHERE x.convo = m.convo AND x.n > m.seen AND x.user != m.user
  AND x.user NOT IN (SELECT blocked FROM blocks WHERE blocks.user = m.user))`;

async function memberOf(db: D1Database, convo: string, user: string) {
  return db.prepare('SELECT role, seen, muted FROM convo_members WHERE convo = ? AND user = ?').bind(convo, user).first<Membership>();
}

async function blockedEither(db: D1Database, a: string, b: string) {
  return !!(await db.prepare('SELECT 1 FROM blocks WHERE (user = ? AND blocked = ?) OR (user = ? AND blocked = ?)').bind(a, b, b, a).first());
}

async function members(db: D1Database, convo: string, me: string): Promise<Member[]> {
  const rows = await db
    .prepare(
      `SELECT u.id, u.name, u.colour, m.role FROM convo_members m JOIN users u ON u.id = m.user WHERE m.convo = ?
       ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.joined`,
    )
    .bind(convo)
    .all<Person & { role: Role }>();
  return rows.results.map((r) => ({ id: r.id, name: r.name, colour: r.colour, role: r.role, you: r.id === me }));
}

async function messages(db: D1Database, convo: string, me: string, after: number): Promise<Message[]> {
  const select = `SELECT c.n, c.user, u.name, u.colour, c.text, c.prayer, c.at,
    (SELECT count(*) FROM convo_praying p WHERE p.n = c.n) AS praying,
    (SELECT count(*) FROM convo_praying p WHERE p.n = c.n AND p.user = ?) AS mine_praying
    FROM convo_messages c LEFT JOIN users u ON u.id = c.user
    WHERE c.convo = ? AND c.user NOT IN (SELECT blocked FROM blocks WHERE user = ?)`;
  type Row = { n: number; user: string; name: string | null; colour: number | null; text: string; prayer: number; at: number; praying: number; mine_praying: number };
  const rows = after
    ? (await db.prepare(`${select} AND c.n > ? ORDER BY c.n LIMIT ${PAGE}`).bind(me, convo, me, after).all<Row>()).results
    : (await db.prepare(`${select} ORDER BY c.n DESC LIMIT ${FIRST}`).bind(me, convo, me).all<Row>()).results.reverse();
  return rows.map((r) => ({
    n: r.n,
    from: { id: r.user, name: r.name ?? 'Someone', colour: r.colour ?? 0 },
    text: r.text,
    prayer: !!r.prayer,
    at: r.at,
    mine: r.user === me,
    praying: r.praying,
    iPray: !!r.mine_praying,
  }));
}

/** Every conversation of [me], newest first. */
export async function list(db: D1Database, me: string): Promise<{ convos: Summary[]; unread: number }> {
  type Row = Convo & { role: Role; muted: number; unread: number; count: number; l_text: string | null; l_prayer: number | null; l_at: number | null; l_user: string | null; l_name: string | null };
  const rows = await db
    .prepare(
      `SELECT c.*, m.role, m.muted, ${UNREAD} AS unread,
        (SELECT count(*) FROM convo_members k WHERE k.convo = c.id) AS count,
        l.text AS l_text, l.prayer AS l_prayer, l.at AS l_at, l.user AS l_user, lu.name AS l_name
       FROM convo_members m JOIN convos c ON c.id = m.convo
       LEFT JOIN convo_messages l ON l.n = (SELECT max(n) FROM convo_messages z WHERE z.convo = c.id AND z.user NOT IN (SELECT blocked FROM blocks WHERE blocks.user = m.user))
       LEFT JOIN users lu ON lu.id = l.user
       WHERE m.user = ? ORDER BY c.last DESC LIMIT ${MOST_CONVOS}`,
    )
    .bind(me)
    .all<Row>();
  const others = rows.results.filter((r) => r.kind === 'direct').map((r) => (r.pair ?? '').split(':').find((u) => u !== me) ?? '');
  const people = new Map<string, Person>();
  const blocked = new Set<string>();
  if (others.length) {
    const marks = others.map(() => '?').join(',');
    const found = await db.prepare(`SELECT id, name, colour FROM users WHERE id IN (${marks})`).bind(...others).all<Person>();
    for (const p of found.results) people.set(p.id, p);
    const b = await db.prepare(`SELECT blocked FROM blocks WHERE user = ? AND blocked IN (${marks})`).bind(me, ...others).all<{ blocked: string }>();
    for (const x of b.results) blocked.add(x.blocked);
  }
  let unread = 0;
  const convos = rows.results.map((r): Summary => {
    const other = r.kind === 'direct' ? (r.pair ?? '').split(':').find((u) => u !== me) ?? '' : '';
    const person = other ? people.get(other) ?? { id: other, name: 'Someone', colour: 0 } : null;
    if (!r.muted) unread += r.unread;
    return {
      id: r.id,
      kind: r.kind,
      title: r.kind === 'group' ? r.title : person!.name,
      about: r.about,
      with: person,
      members: r.count,
      role: r.role,
      muted: !!r.muted,
      unread: r.unread,
      last: r.l_text === null ? null : { text: r.l_text.slice(0, 140), prayer: !!r.l_prayer, at: r.l_at!, from: r.l_name ?? 'Someone', mine: r.l_user === me },
      at: r.last,
      blocked: !!other && blocked.has(other),
    };
  });
  return { convos, unread };
}

/** Unread messages across every conversation that is not muted. */
export async function unreadCount(db: D1Database, me: string): Promise<number> {
  const row = await db.prepare(`SELECT coalesce(sum(${UNREAD}), 0) AS c FROM convo_members m WHERE m.user = ? AND m.muted = 0`).bind(me).first<{ c: number }>();
  return row?.c ?? 0;
}

async function summary(db: D1Database, me: string, id: string): Promise<Summary | null> {
  return (await list(db, me)).convos.find((c) => c.id === id) ?? null;
}

async function linkCode(db: D1Database, me: string, fresh: boolean): Promise<string> {
  if (!fresh) {
    const row = await db.prepare('SELECT code FROM message_links WHERE user = ?').bind(me).first<{ code: string }>();
    if (row) return row.code;
  }
  const code = newCode(10);
  await db.prepare('INSERT OR REPLACE INTO message_links (user, code) VALUES (?, ?)').bind(me, code).run();
  return code;
}

/** Opens the private conversation of [me] and [other], making it the first time. */
async function direct(db: D1Database, me: string, other: string, now: number): Promise<string> {
  const pair = [me, other].sort().join(':');
  const had = await db.prepare('SELECT id FROM convos WHERE pair = ?').bind(pair).first<{ id: string }>();
  if (had) {
    // Someone who left (deleted it on their side) comes back in.
    await db.batch([me, other].map((u) => db.prepare('INSERT OR IGNORE INTO convo_members (convo, user, role, joined) VALUES (?, ?, ?, ?)').bind(had.id, u, 'member', now)));
    return had.id;
  }
  const id = newCode(12);
  await db.batch([
    db.prepare('INSERT INTO convos (id, kind, pair, made, last) VALUES (?, ?, ?, ?, ?)').bind(id, 'direct', pair, now, now),
    ...[me, other].map((u) => db.prepare('INSERT INTO convo_members (convo, user, role, joined) VALUES (?, ?, ?, ?)').bind(id, u, 'member', now)),
  ]);
  return id;
}

/** Takes [user] out of [convo]; hands a group on when its owner goes, and deletes it when empty. */
async function leave(db: D1Database, convo: Convo, user: string) {
  await db.prepare('DELETE FROM convo_members WHERE convo = ? AND user = ?').bind(convo.id, user).run();
  const left = await db.prepare("SELECT user, role FROM convo_members WHERE convo = ? ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, joined LIMIT 1").bind(convo.id).first<{ user: string; role: Role }>();
  if (!left) {
    await db.prepare('DELETE FROM convos WHERE id = ?').bind(convo.id).run();
    return;
  }
  if (convo.kind === 'group' && left.role !== 'owner') await db.prepare("UPDATE convo_members SET role = 'owner' WHERE convo = ? AND user = ?").bind(convo.id, left.user).run();
}

/** Everything of a deleted (or long unused) account: its messages, memberships, links and blocks. */
export async function forgetMessages(db: D1Database, user: string) {
  const mine = await db.prepare('SELECT c.* FROM convo_members m JOIN convos c ON c.id = m.convo WHERE m.user = ?').bind(user).all<Convo>();
  await db.batch([
    db.prepare('DELETE FROM convo_praying WHERE user = ?').bind(user),
    db.prepare('DELETE FROM convo_messages WHERE user = ?').bind(user),
    db.prepare('DELETE FROM message_links WHERE user = ?').bind(user),
    db.prepare('DELETE FROM blocks WHERE user = ? OR blocked = ?').bind(user, user),
    db.prepare('UPDATE reports SET reporter = NULL WHERE reporter = ?').bind(user),
  ]);
  for (const c of mine.results) {
    if (c.kind === 'direct') await db.prepare('DELETE FROM convos WHERE id = ?').bind(c.id).run();
    else await leave(db, c, user);
  }
}

/** After accounts unused for 2 years are deleted: what they left in messages. */
export async function tidyMessages(db: D1Database) {
  const gone = 'NOT IN (SELECT id FROM users)';
  await db.batch([
    db.prepare(`DELETE FROM convo_praying WHERE user ${gone}`),
    db.prepare(`DELETE FROM convo_messages WHERE user ${gone}`),
    db.prepare(`DELETE FROM message_links WHERE user ${gone}`),
    db.prepare(`DELETE FROM blocks WHERE user ${gone} OR blocked ${gone}`),
    db.prepare(`UPDATE reports SET reporter = NULL WHERE reporter ${gone}`),
    db.prepare(`DELETE FROM convo_members WHERE user ${gone}`),
    db.prepare(`DELETE FROM convos WHERE kind = 'direct' AND (substr(pair, 1, instr(pair, ':') - 1) ${gone} OR substr(pair, instr(pair, ':') + 1) ${gone})`),
    db.prepare('DELETE FROM convos WHERE id NOT IN (SELECT convo FROM convo_members)'),
    // A group whose owner went is handed to its longest-standing admin, or member.
    db.prepare(`UPDATE convo_members AS m SET role = 'owner'
      WHERE m.user = (SELECT k.user FROM convo_members k WHERE k.convo = m.convo ORDER BY CASE k.role WHEN 'admin' THEN 0 ELSE 1 END, k.joined LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM convo_members o WHERE o.convo = m.convo AND o.role = 'owner')
      AND m.convo IN (SELECT id FROM convos WHERE kind = 'group')`),
  ]);
}

/** What a person sent, for their account export. */
export async function exportMessages(db: D1Database, user: string) {
  const sent = await db
    .prepare("SELECT c.kind, c.title, m.text, m.prayer, m.at FROM convo_messages m JOIN convos c ON c.id = m.convo WHERE m.user = ? ORDER BY m.n")
    .bind(user)
    .all<{ kind: string; title: string; text: string; prayer: number; at: number }>();
  return sent.results.map((m) => ({ in: m.kind === 'group' ? m.title : 'a private conversation', text: m.text, prayer: !!m.prayer, at: new Date(m.at).toISOString() }));
}

export async function messagesApi(request: Request, rest: string, env: MessagesEnv, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Messages are not on yet.', 503);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;

  // What an invite opens, so the page can show it before signing in.
  if (parts[0] === 'join' && parts.length === 2 && method === 'GET') {
    if (!CODE.test(parts[1])) return fail('This invite link does not work any more.', 404);
    const c = await db.prepare("SELECT * FROM convos WHERE invite = ? AND kind = 'group'").bind(parts[1]).first<Convo>();
    if (!c) return fail('This invite link does not work any more.', 404);
    const count = await db.prepare('SELECT count(*) AS n FROM convo_members WHERE convo = ?').bind(c.id).first<{ n: number }>();
    const session = await currentSession(db, request, now);
    const inIt = session ? !!(await memberOf(db, c.id, session.user)) : false;
    return json({ id: c.id, title: c.title, about: c.about, members: count?.n ?? 0, member: inIt });
  }

  // The site's cookie goes with requests from other sites too, so a change made
  // with it must carry the header only the site's own scripts send.
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in to use messages.', 401);
  const me = session.user;

  if (parts.length === 0 && method === 'GET') return json(await list(db, me));
  if (parts[0] === 'unread' && parts.length === 1 && method === 'GET') return json({ unread: await unreadCount(db, me) });

  if (parts[0] === 'me' && parts.length === 1 && (method === 'GET' || method === 'POST')) {
    return json({ code: await linkCode(db, me, method === 'POST') });
  }

  if (parts[0] === 'groups' && parts.length === 1 && method === 'POST') {
    const body = await readBody(request);
    const title = oneLine(body?.title, TITLE);
    if (!title) return fail('Give the group a name.', 400);
    if (await overLimit(db, 'msgGroup', request, now, me)) return fail('Too many new groups. Wait an hour and try again.', 429);
    const id = newCode(12);
    const invite = newCode(10);
    await db.batch([
      db.prepare('INSERT INTO convos (id, kind, title, about, invite, made, last) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, 'group', title, clean(body?.about, ABOUT), invite, now, now),
      db.prepare('INSERT INTO convo_members (convo, user, role, joined) VALUES (?, ?, ?, ?)').bind(id, me, 'owner', now),
    ]);
    return json({ convo: await summary(db, me, id), invite }, 201);
  }

  if (parts[0] === 'join' && parts.length === 2 && method === 'POST') {
    if (!CODE.test(parts[1])) return fail('This invite link does not work any more.', 404);
    const c = await db.prepare("SELECT * FROM convos WHERE invite = ? AND kind = 'group'").bind(parts[1]).first<Convo>();
    if (!c) return fail('This invite link does not work any more.', 404);
    if (!(await memberOf(db, c.id, me))) {
      if (await overLimit(db, 'msgJoin', request, now, me)) return fail('Too many groups joined. Wait an hour and try again.', 429);
      const count = await db.prepare('SELECT count(*) AS n FROM convo_members WHERE convo = ?').bind(c.id).first<{ n: number }>();
      if ((count?.n ?? 0) >= MOST_MEMBERS) return fail('This group is full.', 403);
      // Start at the newest message, so joining does not show a page of unread.
      const top = await db.prepare('SELECT coalesce(max(n), 0) AS n FROM convo_messages WHERE convo = ?').bind(c.id).first<{ n: number }>();
      await db.prepare('INSERT INTO convo_members (convo, user, role, joined, seen) VALUES (?, ?, ?, ?, ?)').bind(c.id, me, 'member', now, top?.n ?? 0).run();
    }
    return json({ convo: await summary(db, me, c.id) });
  }

  if (parts[0] === 'direct' && parts.length === 1 && method === 'POST') {
    const body = await readBody(request);
    let other: string | null = null;
    if (typeof body?.code === 'string' && CODE.test(body.code)) {
      other = (await db.prepare('SELECT user FROM message_links WHERE code = ?').bind(body.code).first<{ user: string }>())?.user ?? null;
      if (!other) return fail('This message link does not work any more. Ask them for a new one.', 404);
    } else if (typeof body?.user === 'string' && USER.test(body.user)) {
      // Only someone you share a group with.
      const shared = await db
        .prepare("SELECT 1 FROM convo_members a JOIN convo_members b ON a.convo = b.convo JOIN convos c ON c.id = a.convo WHERE c.kind = 'group' AND a.user = ? AND b.user = ?")
        .bind(me, body.user)
        .first();
      if (!shared) return fail('You can message someone from a group you are both in, or with their message link.', 403);
      other = body.user;
    } else return fail('That did not work. Try again.', 400);
    if (other === me) return fail('That is your own message link.', 400);
    if (!(await db.prepare('SELECT 1 FROM users WHERE id = ?').bind(other).first())) return fail('This message link does not work any more.', 404);
    const id = await direct(db, me, other, now);
    return json({ convo: await summary(db, me, id) });
  }

  if (parts[0] === 'blocked') {
    if (parts.length === 1 && method === 'GET') {
      const rows = await db.prepare('SELECT u.id, u.name, u.colour FROM blocks b JOIN users u ON u.id = b.blocked WHERE b.user = ? ORDER BY b.at DESC').bind(me).all<Person>();
      return json({ blocked: rows.results });
    }
    const other = parts[1] ?? '';
    if (parts.length === 2 && USER.test(other) && other !== me) {
      if (method === 'PUT') await db.prepare('INSERT OR IGNORE INTO blocks (user, blocked, at) VALUES (?, ?, ?)').bind(me, other, now).run();
      else if (method === 'DELETE') await db.prepare('DELETE FROM blocks WHERE user = ? AND blocked = ?').bind(me, other).run();
      else return fail('Not found', 404);
      return json({ ok: true });
    }
    return fail('Not found', 404);
  }

  if (parts[0] !== 'c' || !ID.test(parts[1] ?? '')) return fail('Not found', 404);
  const convo = await db.prepare('SELECT * FROM convos WHERE id = ?').bind(parts[1]).first<Convo>();
  const mine = convo ? await memberOf(db, convo.id, me) : null;
  if (!convo || !mine) return fail('This conversation is not open to you.', 404);
  const lead = mine.role === 'owner' || mine.role === 'admin';
  const other = convo.kind === 'direct' ? (convo.pair ?? '').split(':').find((u) => u !== me) ?? '' : '';
  const sub = parts.slice(2);

  if (!sub.length && method === 'GET') {
    const after = Math.max(0, Number(new URL(request.url).searchParams.get('after')) || 0);
    const got = await messages(db, convo.id, me, after);
    const top = got.at(-1)?.n ?? 0;
    if (top > mine.seen) await db.prepare('UPDATE convo_members SET seen = ? WHERE convo = ? AND user = ? AND seen < ?').bind(top, convo.id, me, top).run();
    const people = after ? undefined : await members(db, convo.id, me);
    const blocked = other ? !!(await db.prepare('SELECT 1 FROM blocks WHERE user = ? AND blocked = ?').bind(me, other).first()) : false;
    return json({
      messages: got,
      ...(people ? { members: people } : {}),
      ...(after ? {} : { convo: { id: convo.id, kind: convo.kind, title: convo.kind === 'group' ? convo.title : people!.find((p) => !p.you)?.name ?? 'Someone', about: convo.about, role: mine.role, muted: !!mine.muted, invite: lead ? convo.invite : null, blocked, with: other ? people!.find((p) => p.id === other) ?? null : null } }),
    });
  }

  if (!sub.length && method === 'POST') {
    const body = await readBody(request);
    const text = clean(body?.text, LONGEST);
    if (!text) return fail('Write something first.', 400);
    if (other) {
      if (await blockedEither(db, me, other)) return fail('You cannot message this person.', 403);
      // They may have left the conversation: bring them back so they see it.
      await db.prepare('INSERT OR IGNORE INTO convo_members (convo, user, role, joined) VALUES (?, ?, ?, ?)').bind(convo.id, other, 'member', now).run();
    }
    if (await overLimit(db, 'message', request, now, me)) return fail('Too many messages. Wait a while and try again.', 429);
    const prayer = body?.prayer === true ? 1 : 0;
    const row = await db.prepare('INSERT INTO convo_messages (convo, user, text, prayer, at) VALUES (?, ?, ?, ?, ?) RETURNING n').bind(convo.id, me, text, prayer, now).first<{ n: number }>();
    await db.batch([
      db.prepare('UPDATE convos SET last = ? WHERE id = ?').bind(now, convo.id),
      db.prepare('UPDATE convo_members SET seen = ? WHERE convo = ? AND user = ?').bind(row!.n, convo.id, me),
      db.prepare('DELETE FROM convo_messages WHERE convo = ? AND n <= (SELECT n FROM convo_messages WHERE convo = ? ORDER BY n DESC LIMIT 1 OFFSET ?)').bind(convo.id, convo.id, KEEP),
    ]);
    const me_ = await db.prepare('SELECT id, name, colour FROM users WHERE id = ?').bind(me).first<Person>();
    const message: Message = { n: row!.n, from: me_ ?? { id: me, name: 'You', colour: 0 }, text, prayer: !!prayer, at: now, mine: true, praying: 0, iPray: false };
    return json({ message }, 201);
  }

  if (!sub.length && method === 'PATCH') {
    const body = await readBody(request);
    if (!body) return fail('That did not work. Try again.', 400);
    const steps = [];
    if (typeof body.muted === 'boolean') steps.push(db.prepare('UPDATE convo_members SET muted = ? WHERE convo = ? AND user = ?').bind(body.muted ? 1 : 0, convo.id, me));
    if (body.title !== undefined || body.about !== undefined) {
      if (convo.kind !== 'group' || !lead) return fail('Only the group’s owner and admins can change it.', 403);
      const title = body.title === undefined ? convo.title : oneLine(body.title, TITLE);
      if (!title) return fail('Give the group a name.', 400);
      const about = body.about === undefined ? convo.about : clean(body.about, ABOUT);
      steps.push(db.prepare('UPDATE convos SET title = ?, about = ? WHERE id = ?').bind(title, about, convo.id));
    }
    if (steps.length) await db.batch(steps);
    return json({ convo: await summary(db, me, convo.id) });
  }

  if (sub[0] === 'read' && sub.length === 1 && method === 'POST') {
    const top = await db.prepare('SELECT coalesce(max(n), 0) AS n FROM convo_messages WHERE convo = ?').bind(convo.id).first<{ n: number }>();
    await db.prepare('UPDATE convo_members SET seen = ? WHERE convo = ? AND user = ?').bind(top?.n ?? 0, convo.id, me).run();
    return json({ ok: true });
  }

  if (sub[0] === 'invite' && sub.length === 1 && (method === 'POST' || method === 'DELETE')) {
    if (convo.kind !== 'group' || !lead) return fail('Only the group’s owner and admins can change the invite link.', 403);
    const invite = method === 'POST' ? newCode(10) : null;
    await db.prepare('UPDATE convos SET invite = ? WHERE id = ?').bind(invite, convo.id).run();
    return json({ invite });
  }

  if (sub[0] === 'members' && sub.length === 2 && USER.test(sub[1])) {
    const who = sub[1];
    const theirs = await memberOf(db, convo.id, who);
    if (!theirs) return fail('They are not in this conversation.', 404);
    if (method === 'DELETE') {
      if (who !== me) {
        if (convo.kind !== 'group' || !lead) return fail('Only the group’s owner and admins can remove people.', 403);
        if (theirs.role === 'owner' || (theirs.role === 'admin' && mine.role !== 'owner')) return fail('Only the owner can remove an admin.', 403);
      }
      await leave(db, convo, who);
      return json({ ok: true });
    }
    if (method === 'PUT') {
      const body = await readBody(request);
      const role = body?.role;
      if (convo.kind !== 'group' || mine.role !== 'owner') return fail('Only the group’s owner can do that.', 403);
      if (role !== 'admin' && role !== 'member' && role !== 'owner') return fail('That did not work. Try again.', 400);
      if (who === me) return fail('That did not work. Try again.', 400);
      const steps = [db.prepare('UPDATE convo_members SET role = ? WHERE convo = ? AND user = ?').bind(role, convo.id, who)];
      // Handing the group on makes the old owner an admin.
      if (role === 'owner') steps.push(db.prepare("UPDATE convo_members SET role = 'admin' WHERE convo = ? AND user = ?").bind(convo.id, me));
      await db.batch(steps);
      return json({ members: await members(db, convo.id, me) });
    }
  }

  if (sub[0] === 'm' && sub.length >= 2) {
    const n = Number(sub[1]);
    if (!Number.isInteger(n) || n < 1) return fail('Not found', 404);
    const msg = await db.prepare('SELECT n, user, text, prayer FROM convo_messages WHERE n = ? AND convo = ?').bind(n, convo.id).first<{ n: number; user: string; text: string; prayer: number }>();
    if (!msg) return fail('That message is gone.', 404);

    if (sub.length === 2 && method === 'DELETE') {
      const theirs = await memberOf(db, convo.id, msg.user);
      const may = msg.user === me || (convo.kind === 'group' && lead && theirs?.role !== 'owner' && !(theirs?.role === 'admin' && mine.role !== 'owner'));
      if (!may) return fail('Only the person who wrote this can take it back.', 403);
      await db.prepare('DELETE FROM convo_messages WHERE n = ?').bind(n).run();
      return json({ ok: true });
    }

    if (sub.length === 3 && sub[2] === 'praying' && method === 'POST') {
      if (!msg.prayer) return fail('Not found', 404);
      const added = await db.prepare('INSERT INTO convo_praying (n, user) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(n, me).run();
      if (!changed(added)) await db.prepare('DELETE FROM convo_praying WHERE n = ? AND user = ?').bind(n, me).run();
      const count = await db.prepare('SELECT count(*) AS c FROM convo_praying WHERE n = ?').bind(n).first<{ c: number }>();
      return json({ praying: count?.c ?? 0, iPray: changed(added) });
    }

    if (sub.length === 3 && sub[2] === 'report' && method === 'POST') {
      const body = await readBody(request);
      const reason = clean(body?.reason, REASON) || 'No reason given';
      if (msg.user === me) return fail('That is your own message.', 400);
      await db.prepare('INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(me, convo.id, n, msg.user, msg.text, reason, now).run();
      return json({ ok: true });
    }
  }

  return fail('Not found', 404);
}
