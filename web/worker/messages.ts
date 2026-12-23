// Messages between accounts, under /StudyBible/api/messages (notes/MESSAGING.md).
//
// Groups stand on their own: made by anyone signed in, joined with an invite
// link, run by an owner and admins. Private conversations are between two
// accounts, opened with a person's message link or from a group both are in.
// There is no search of accounts. New messages are fetched by polling.
import { notify } from './push';
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';
import { takeMedia, serveMedia, firstLink, linkPreview, linkImage, type MediaFiles, type Link } from './media';
import { iceServers, CALL_QUIET_MS } from './calls';

export interface MessagesEnv {
  DB?: D1Database;
  /** Where voice notes are kept, under voice/<conversation>/. */
  FILES?: {
    put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream | null; httpMetadata?: { contentType?: string } } | null>;
    delete(key: string | string[]): Promise<void>;
    list(options: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string; uploaded: Date }[]; truncated: boolean; cursor?: string }>;
  };
  FIREBASE_SERVICE_ACCOUNT?: string;
  /** Calls: one CallRoom per conversation (worker/calls.ts). */
  CALLS?: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
  CALLS_TURN_KEY_ID?: string;
  CALLS_TURN_TOKEN?: string;
}

/** What a message carries besides words: a picture, GIF or video, a link's preview, or a call. */
export interface Attached {
  media: { kind: 'image' | 'gif' | 'video'; w: number | null; h: number | null } | null;
  link: Omit<Link, 'image'> & { image: boolean } | null;
  call: { video: boolean; seconds: number | null; missed: boolean } | null;
}

/** A call ringing for someone. */
export interface Ringing {
  convo: string;
  /** Someone in need is ringing their prayer circle (circle.ts). */
  pray?: boolean;
  title: string;
  group: boolean;
  from: Person;
  video: boolean;
  started: number;
}

const parseJson = <T>(s: string | null): T | null => {
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
};

function attached(r: { media: string | null; media_kind: string | null; media_w: number | null; media_h: number | null; link: string | null; call: string | null }): Attached {
  const link = parseJson<Link>(r.link);
  return {
    media: r.media ? { kind: (r.media_kind as 'image' | 'gif' | 'video') ?? 'image', w: r.media_w, h: r.media_h } : null,
    link: link ? { url: link.url, title: link.title, about: link.about, site: link.site, image: !!link.image } : null,
    call: parseJson(r.call),
  };
}

/** Calls ringing for [me] now: in their conversations, started by someone else, not muted or blocked. */
export async function ringing(db: D1Database, me: string, now: number): Promise<Ringing[]> {
  type Row = { convo: string; kind: string; title: string; by: string; name: string | null; colour: number | null; video: number; started: number; pair: string | null };
  const rows = await db
    .prepare(
      `SELECT k.convo, c.kind, c.title, c.pair, k.by, u.name, u.colour, k.video, k.started FROM calls k
       JOIN convo_members m ON m.convo = k.convo AND m.user = ?
       JOIN convos c ON c.id = k.convo LEFT JOIN users u ON u.id = k.by
       WHERE k.by != ? AND k.seen > ? AND m.muted = 0 AND k.by NOT IN (SELECT blocked FROM blocks WHERE user = ?)
       AND (c.kind != 'circle' OR k.answered IS NULL)`,
    )
    .bind(me, me, now - CALL_QUIET_MS, me)
    .all<Row>();
  return rows.results.map((r) => ({
    convo: r.convo,
    title: r.kind === 'group' ? r.title : r.name ?? 'Someone',
    group: r.kind === 'group',
    from: { id: r.by, name: r.name ?? 'Someone', colour: r.colour ?? 0 },
    video: !!r.video,
    started: r.started,
    ...(r.kind === 'circle' ? { pray: true } : {}),
  }));
}

/** Voice notes: a minute and a half at most, in what phones record. */
const VOICE_SECONDS = 90;
const VOICE_BYTES = 2_000_000;
const VOICE_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/aac', 'audio/mpeg'];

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

export interface Convo {
  id: string;
  /** 'circle': someone's prayer circle, which is only rung (circle.ts). */
  kind: 'group' | 'direct' | 'circle';
  circle: string | null;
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
  /** Seconds of speech, for a voice note. */
  voice: number | null;
  answered: boolean;
  media: Attached['media'];
  link: Attached['link'];
  call: Attached['call'];
  /** A Siege answer someone wants a person's word on. */
  ask: Ask | null;
  /** The Siege answer this replies to, with the quick reply chosen. */
  re: { n: number; kind: ReKind | null } | null;
}

export interface Ask {
  /** Marks the answer in the asker's own history. */
  key: string;
  q: string;
  a: string;
  refs: string[];
}
const RE_KINDS = ['agree', 'add', 'talk'] as const;
type ReKind = (typeof RE_KINDS)[number];
/** What an app that does not know quick replies shows. */
const RE_TEXT: Record<ReKind, string> = { agree: 'I agree.', add: 'I’d add something.', talk: 'Let’s talk about this.' };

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

export function newCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

export const clean = (s: unknown, most: number) =>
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

export async function blockedEither(db: D1Database, a: string, b: string) {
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
  const select = `SELECT c.n, c.user, u.name, u.colour, c.text, c.prayer, c.at, c.voice, c.seconds, c.answered, c.media, c.media_kind, c.media_w, c.media_h, c.link, c.call, c.ask, c.re, c.re_kind,
    (SELECT count(*) FROM convo_praying p WHERE p.n = c.n) AS praying,
    (SELECT count(*) FROM convo_praying p WHERE p.n = c.n AND p.user = ?) AS mine_praying
    FROM convo_messages c LEFT JOIN users u ON u.id = c.user
    WHERE c.convo = ? AND c.user NOT IN (SELECT blocked FROM blocks WHERE user = ?)`;
  type Row = { n: number; user: string; name: string | null; colour: number | null; text: string; prayer: number; at: number; praying: number; mine_praying: number; voice: string | null; seconds: number | null; answered: number | null; media: string | null; media_kind: string | null; media_w: number | null; media_h: number | null; link: string | null; call: string | null; ask: string | null; re: number | null; re_kind: ReKind | null };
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
    voice: r.voice ? r.seconds ?? 0 : null,
    answered: !!r.answered,
    ...attached(r),
    ask: parseJson<Ask>(r.ask),
    re: r.re ? { n: r.re, kind: r.re_kind } : null,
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
       WHERE m.user = ? AND c.kind != 'circle' ORDER BY c.last DESC LIMIT ${MOST_CONVOS}`,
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
      kind: r.kind as 'group' | 'direct',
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
export async function direct(db: D1Database, me: string, other: string, now: number): Promise<string> {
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
    db.prepare('DELETE FROM circle_asks WHERE owner = ? OR friend = ?').bind(user, user),
    db.prepare('DELETE FROM convos WHERE circle = ?').bind(user),
    db.prepare('DELETE FROM pair_people WHERE user = ?').bind(user),
    db.prepare('DELETE FROM pair_members WHERE user = ?').bind(user),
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
    db.prepare(`DELETE FROM convos WHERE kind = 'circle' AND circle ${gone}`),
    db.prepare(`DELETE FROM circle_asks WHERE owner ${gone} OR friend ${gone}`),
    db.prepare(`DELETE FROM pair_people WHERE user ${gone}`),
    db.prepare(`DELETE FROM pair_members WHERE user ${gone}`),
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

/** Notifies the others in a conversation, except who muted it or blocked the writer. */
export async function tellMembers(db: D1Database, env: MessagesEnv, convo: Convo, from: Person, text: string, prayer: boolean, now: number) {
  const rows = await db
    .prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ? AND muted = 0 AND user NOT IN (SELECT user FROM blocks WHERE blocked = ?)')
    .bind(convo.id, from.id, from.id)
    .all<{ user: string }>();
  const group = convo.kind === 'group';
  const words = `${prayer ? '🙏 ' : ''}${text.length > 160 ? `${text.slice(0, 157)}…` : text}`;
  await notify(db, env, rows.results.map((r) => r.user), 'messages', { title: group ? convo.title : from.name, body: group ? `${from.name}: ${words}` : words, plain: prayer ? 'A new prayer request' : 'A new message', open: `messages/${convo.id}`, tag: convo.id }, now);
}

/** Once a day: voice notes whose message is gone, whichever way it went. */
export async function tidyVoices(db: D1Database, files: NonNullable<MessagesEnv['FILES']>, now = Date.now()) {
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const got = await files.list({ prefix: 'voice/', cursor, limit: 500 });
    const old = got.objects.filter((o) => o.uploaded.getTime() < now - 3_600_000).map((o) => o.key);
    const kept = new Set<string>();
    for (let i = 0; i < old.length; i += 80) {
      const some = old.slice(i, i + 80);
      for (const r of (await db.prepare(`SELECT voice FROM convo_messages WHERE voice IN (${some.map(() => '?').join(',')})`).bind(...some).all<{ voice: string }>()).results) kept.add(r.voice);
    }
    const gone = old.filter((k) => !kept.has(k));
    if (gone.length) await files.delete(gone);
    if (!got.truncated) return;
    cursor = got.cursor;
  }
}

export async function messagesApi(request: Request, rest: string, env: MessagesEnv, now = Date.now(), later: (p: Promise<unknown>) => void = () => {}): Promise<Response> {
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
  if (parts[0] === 'unread' && parts.length === 1 && method === 'GET') return json({ unread: await unreadCount(db, me), calls: await ringing(db, me, now).catch(() => []) });
  if (parts[0] === 'ice' && parts.length === 1 && method === 'GET') return json({ iceServers: await iceServers(env) });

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

  // Siege answers I asked people about, with what they said (Siege pins it beside the answer).
  if (parts[0] === 'asks' && parts.length === 1 && method === 'GET') {
    const asks = await db.prepare('SELECT n, convo, ask, at FROM convo_messages WHERE user = ? AND ask IS NOT NULL ORDER BY n DESC LIMIT 40').bind(me).all<{ n: number; convo: string; ask: string; at: number }>();
    const said = asks.results.length
      ? (await db.prepare(`SELECT c.re, c.re_kind, c.text, c.at, u.name FROM convo_messages c LEFT JOIN users u ON u.id = c.user WHERE c.re IN (${asks.results.map(() => '?').join(',')}) AND c.user != ? AND c.user NOT IN (SELECT blocked FROM blocks WHERE user = ?) ORDER BY c.n`).bind(...asks.results.map((a) => a.n), me, me).all<{ re: number; re_kind: ReKind | null; text: string; at: number; name: string | null }>()).results
      : [];
    return json({ asks: asks.results.map((a) => ({ key: parseJson<Ask>(a.ask)?.key ?? '', convo: a.convo, at: a.at, replies: said.filter((r) => r.re === a.n).map((r) => ({ from: r.name ?? 'Someone', kind: r.re_kind, text: r.text, at: r.at })) })) });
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
  // A prayer circle is only rung. Whoever is in it sees the one who rings, and not who else is.
  const circle = convo.kind === 'circle' ? convo.circle! : '';
  if (circle && sub[0] !== 'call') {
    if (sub.length || method !== 'GET') return fail('This conversation is not open to you.', 404);
    const owner = await db.prepare('SELECT id, name, colour FROM users WHERE id = ?').bind(circle).first<Person>();
    const people = (await members(db, convo.id, me)).filter((p) => p.you || p.id === circle);
    return json({ messages: [], members: people, convo: { id: convo.id, kind: 'direct', title: owner?.name ?? 'Someone', about: '', role: 'member', muted: false, invite: null, blocked: false, with: me === circle ? null : people.find((p) => p.id === circle) ?? null, circle: me === circle ? '' : await direct(db, me, circle, now) } });
  }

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

  const voicePost = sub[0] === 'voice' && sub.length === 1 && method === 'POST';
  const mediaPost = sub[0] === 'media' && sub.length === 1 && method === 'POST';
  if ((!sub.length && method === 'POST') || voicePost || mediaPost) {
    let media: Awaited<ReturnType<typeof takeMedia>> | null = null;
    let link: Link | null = null;
    let text = '';
    let prayer = 0;
    let voice: string | null = null;
    let seconds: number | null = null;
    let sound: ArrayBuffer | null = null;
    let ask: Ask | null = null;
    let re: Message['re'] = null;
    const type = (request.headers.get('content-type') ?? '').split(';')[0].trim();
    if (voicePost) {
      if (!env.FILES) return fail('Voice notes are not on yet.', 503);
      const asked = new URL(request.url).searchParams;
      prayer = asked.get('prayer') === '1' ? 1 : 0;
      seconds = Math.min(VOICE_SECONDS, Math.max(1, Math.round(Number(asked.get('seconds')) || 1)));
      if (!VOICE_TYPES.includes(type) || Number(request.headers.get('content-length') ?? 0) > VOICE_BYTES) return fail('That recording cannot be sent.', 400);
      sound = await request.arrayBuffer();
      if (!sound.byteLength || sound.byteLength > VOICE_BYTES) return fail('That recording cannot be sent.', 400);
      voice = `voice/${convo.id}/${newCode(16)}`;
      // What an app from before voice notes shows.
      text = `🎙 ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    } else if (mediaPost) {
      if (!env.FILES) return fail('Photos and videos are not on yet.', 503);
      const asked = new URL(request.url).searchParams;
      prayer = asked.get('prayer') === '1' ? 1 : 0;
      text = clean(asked.get('text'), LONGEST);
    } else {
      const body = await readBody(request);
      text = clean(body?.text, LONGEST);
      const b = body?.ask as Record<string, unknown> | undefined;
      if (b && typeof b === 'object') {
        ask = { key: oneLine(b.key, 60), q: clean(b.q, 1000), a: clean(b.a, 8000), refs: (Array.isArray(b.refs) ? b.refs : []).slice(0, 12).map((r) => oneLine(r, 40)).filter(Boolean) };
        if (!ask.q || !ask.a) return fail('That did not work. Try again.', 400);
      }
      if (typeof body?.re === 'number' && Number.isInteger(body.re)) {
        if (!(await db.prepare('SELECT 1 FROM convo_messages WHERE n = ? AND convo = ? AND ask IS NOT NULL').bind(body.re, convo.id).first())) return fail('That message is gone.', 404);
        const kind = RE_KINDS.find((k) => k === body.kind) ?? null;
        re = { n: body.re, kind };
        if (!text && kind) text = RE_TEXT[kind];
      }
      if (!text) return fail('Write something first.', 400);
      prayer = body?.prayer === true ? 1 : 0;
    }
    if (other && (await blockedEither(db, me, other))) return fail('You cannot message this person.', 403);
    if (mediaPost) {
      if (await overLimit(db, 'media', request, now, me)) return fail('Too many photos and videos. Wait a while and try again.', 429);
      media = await takeMedia(request, convo.id, env.FILES as unknown as MediaFiles, `media/${convo.id}/${newCode(16)}`);
      if (typeof media === 'string') return fail(media, 400);
      // What an app from before photos shows, and the list of conversations.
      const label = media.kind === 'video' ? '🎞 Video' : media.kind === 'gif' ? 'GIF' : '📷 Photo';
      text = text ? `${label}: ${text}` : label;
    }
    const linkAt = !voicePost && !ask ? firstLink(text) : null;
    if (linkAt) link = await linkPreview(linkAt);
    if (other) {
      // They may have left the conversation: bring them back so they see it.
      await db.prepare('INSERT OR IGNORE INTO convo_members (convo, user, role, joined) VALUES (?, ?, ?, ?)').bind(convo.id, other, 'member', now).run();
    }
    if (await overLimit(db, 'message', request, now, me)) return fail('Too many messages. Wait a while and try again.', 429);
    if (voice) {
      if (await overLimit(db, 'voice', request, now, me)) return fail('Too many messages. Wait a while and try again.', 429);
      await env.FILES!.put(voice, sound!, { httpMetadata: { contentType: type } });
    }
    const m = media && typeof media !== 'string' ? media : null;
    const row = await db
      .prepare('INSERT INTO convo_messages (convo, user, text, prayer, at, voice, seconds, media, media_kind, media_w, media_h, link, ask, re, re_kind) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING n')
      .bind(convo.id, me, text, prayer, now, voice, seconds, m?.key ?? null, m?.kind ?? null, m?.w ?? null, m?.h ?? null, link ? JSON.stringify(link) : null, ask ? JSON.stringify(ask) : null, re?.n ?? null, re?.kind ?? null)
      .first<{ n: number }>();
    await db.batch([
      db.prepare('UPDATE convos SET last = ? WHERE id = ?').bind(now, convo.id),
      db.prepare('UPDATE convo_members SET seen = ? WHERE convo = ? AND user = ?').bind(row!.n, convo.id, me),
      db.prepare('DELETE FROM convo_messages WHERE convo = ? AND n <= (SELECT n FROM convo_messages WHERE convo = ? ORDER BY n DESC LIMIT 1 OFFSET ?)').bind(convo.id, convo.id, KEEP),
    ]);
    const me_ = await db.prepare('SELECT id, name, colour FROM users WHERE id = ?').bind(me).first<Person>();
    const from = me_ ?? { id: me, name: 'You', colour: 0 };
    later(tellMembers(db, env, convo, from, voice ? (prayer ? 'A spoken prayer' : 'A voice note') : text, !!prayer, now));
    const message: Message = {
      n: row!.n, from, text, prayer: !!prayer, at: now, mine: true, praying: 0, iPray: false, voice: seconds, answered: false,
      ...attached({ media: m?.key ?? null, media_kind: m?.kind ?? null, media_w: m?.w ?? null, media_h: m?.h ?? null, link: link ? JSON.stringify(link) : null, call: null }),
      ask, re,
    };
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

  if (sub[0] === 'call' && sub.length === 1) {
    // Start a call, or join the one going on.
    if (method === 'POST') {
      if (other && (await blockedEither(db, me, other))) return fail('You cannot message this person.', 403);
      const body = await readBody(request);
      const video = body?.video === true && !circle;
      const going = await db.prepare('SELECT by, video, started FROM calls WHERE convo = ? AND seen > ?').bind(convo.id, now - CALL_QUIET_MS).first<{ by: string; video: number; started: number }>();
      if (going) return json({ call: { by: going.by, video: !!going.video, started: going.started, mine: going.by === me } });
      if (circle && circle !== me) return fail('This call has ended.', 404);
      if (await overLimit(db, 'call', request, now, me)) return fail('Too many calls. Wait a while and try again.', 429);
      const people = await db.prepare('SELECT count(*) AS n FROM convo_members WHERE convo = ?').bind(convo.id).first<{ n: number }>();
      if ((people?.n ?? 0) > 50) return fail('Calls are for groups of up to 50 members, with 8 on a call at once.', 403);
      await db.prepare('INSERT OR REPLACE INTO calls (convo, by, video, started, answered, seen) VALUES (?, ?, ?, ?, NULL, ?)').bind(convo.id, me, video ? 1 : 0, now, now).run();
      const me_ = await db.prepare('SELECT id, name, colour FROM users WHERE id = ?').bind(me).first<Person>();
      const name = me_?.name ?? 'Someone';
      const rows = await db
        .prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ? AND muted = 0 AND user NOT IN (SELECT user FROM blocks WHERE blocked = ?)')
        .bind(convo.id, me, me)
        .all<{ user: string }>();
      const what = video ? 'video call' : 'voice call';
      later(
        notify(db, env, rows.results.map((r) => r.user), 'messages', {
          title: convo.kind === 'group' ? convo.title : name,
          body: circle ? `${name} asks you to pray with them now` : convo.kind === 'group' ? `${name} started a ${what}` : `Incoming ${what}`,
          plain: circle ? 'Asks you to pray with them now' : `Incoming ${what}`,
          open: `messages/${convo.id}?call=${video ? 'video' : 'voice'}`,
          tag: `call-${convo.id}`,
        }, now),
      );
      return json({ call: { by: me, video, started: now, mine: true } }, 201);
    }
    // The call's room: introductions between the phones and browsers in it.
    if (method === 'GET' && request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      if (!env.CALLS) return fail('Calls are not on yet.', 503);
      const going = await db.prepare('SELECT 1 FROM calls WHERE convo = ? AND seen > ?').bind(convo.id, now - CALL_QUIET_MS).first();
      if (!going) return fail('This call has ended.', 404);
      const me_ = await db.prepare('SELECT name, colour FROM users WHERE id = ?').bind(me).first<{ name: string; colour: number }>();
      const headers = new Headers(request.headers);
      headers.set('x-convo', convo.id);
      headers.set('x-user', me);
      headers.set('x-name', encodeURIComponent(me_?.name ?? 'Someone'));
      headers.set('x-colour', String(me_?.colour ?? 0));
      // The first to answer is the one who prays with them.
      if (circle) headers.set('x-most', '2');
      else headers.delete('x-most');
      return env.CALLS.get(env.CALLS.idFromName(convo.id)).fetch(new Request(request.url, { headers }));
    }
    // Saying no to a ringing call.
    if (method === 'DELETE') {
      // In a prayer circle the others are still being rung.
      if (env.CALLS && !circle) {
        const headers = new Headers({ 'x-convo': convo.id, 'x-user': me });
        await env.CALLS.get(env.CALLS.idFromName(convo.id)).fetch(new Request('https://call/decline', { method: 'POST', headers }));
      }
      return json({ ok: true });
    }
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
    const msg = await db
      .prepare('SELECT n, user, text, prayer, voice, answered, media, link FROM convo_messages WHERE n = ? AND convo = ?')
      .bind(n, convo.id)
      .first<{ n: number; user: string; text: string; prayer: number; voice: string | null; answered: number | null; media: string | null; link: string | null }>();
    if (!msg) return fail('That message is gone.', 404);

    if (sub.length === 2 && method === 'DELETE') {
      const theirs = await memberOf(db, convo.id, msg.user);
      const may = msg.user === me || (convo.kind === 'group' && lead && theirs?.role !== 'owner' && !(theirs?.role === 'admin' && mine.role !== 'owner'));
      if (!may) return fail('Only the person who wrote this can take it back.', 403);
      await db.prepare('DELETE FROM convo_messages WHERE n = ?').bind(n).run();
      if (msg.voice) await env.FILES?.delete(msg.voice);
      if (msg.media) await env.FILES?.delete(msg.media);
      return json({ ok: true });
    }

    if (sub.length === 3 && sub[2] === 'media' && (method === 'GET' || method === 'HEAD')) {
      if (!msg.media || !env.FILES) return fail('That message is gone.', 404);
      return serveMedia(request, env.FILES as unknown as MediaFiles, msg.media);
    }

    if (sub.length === 3 && sub[2] === 'link-image' && method === 'GET') {
      const image = parseJson<Link>(msg.link)?.image;
      return image ? linkImage(image) : fail('That message is gone.', 404);
    }

    if (sub.length === 3 && sub[2] === 'voice' && method === 'GET') {
      const file = msg.voice ? await env.FILES?.get(msg.voice) : null;
      if (!file) return fail('That message is gone.', 404);
      return new Response(file.body, { headers: { 'content-type': file.httpMetadata?.contentType ?? 'audio/webm', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
    }

    if (sub.length === 3 && sub[2] === 'answered' && method === 'POST') {
      if (!msg.prayer || msg.user !== me) return fail('Only the person who asked can mark this answered.', 403);
      await db.prepare('UPDATE convo_messages SET answered = ? WHERE n = ?').bind(msg.answered ? null : now, n).run();
      return json({ answered: !msg.answered });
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
