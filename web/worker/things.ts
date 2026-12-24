// What a group, a friend or a church makes together, under
// /StudyBible/api/live (notes/LIVE.md). Two tables hold all of it: a "thing"
// (a need, a relay, a story...) and the marks people put on it.
//
// In a conversation (worker/messages.ts), for its members only:
//   need     serve board: something someone needs, taken by one person
//   relay    one book read by a group, each chapter opened by the one before
//   season   a friendly league between groups, joined with a code
//   mentor   two people a leader paired; seen by them and the leaders
//   story    a testimony beside its verses (also private, or by link)
//   checkin  in a private conversation: tell this friend if I go quiet
//   bible    one Bible marked by everyone in the conversation
// By link, open to anyone who has it:
//   gift     a marked-up Bible for someone, shut until its day
//   pass     a verse handed on; only numbers are kept
//   night    the whole Bible read in one night, a chapter each
//   church   a church's page, with its groups, plans and services
//   hour     one a day: who prayed at noon, zone by zone
import { currentSession, fail, json, overLimit, type D1Database } from './account';
import { notify, type PushEnv } from './push';
import { BIBLE } from './bible';

export type LiveEnv = PushEnv;
type Data = Record<string, unknown>;
interface Thing {
  id: string;
  kind: string;
  convo: string | null;
  user: string;
  data: string;
  at: number;
  until: number | null;
}
interface Mark {
  user: string;
  name: string | null;
  slot: string;
  data: string;
  at: number;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;
const QUIET = 7 * DAY;
const CLAIM = 40 * 60_000;
const MOST = 200;
const WHO = /^[a-z0-9]{12,40}$/;
const CONVO = /^[a-z0-9]{12}$/;
const THING = /^[a-z0-9-]{3,40}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const GIFT_BYTES = 400_000;
const BODY = 40_000;

const newId = (n = 10) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');
const text = (v: unknown, most: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, '').trim().slice(0, most) : '';
const line = (v: unknown, most: number) => text(v, most).replace(/\s+/g, ' ');
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const isDate = (v: unknown): v is string => typeof v === 'string' && DATE.test(v) && !isNaN(Date.parse(v));
const isoDay = (now: number) => new Date(now).toISOString().slice(0, 10);

function place(v: unknown): { book: number; chapter: number; verse: number } | null {
  const p = v as Data | null;
  return p && typeof p === 'object' && int(p.book, 1, 400) && int(p.chapter, 1, 200) && int(p.verse, 0, 200) ? { book: p.book, chapter: p.chapter, verse: p.verse } : null;
}

/** What each kind holds, checked; null when it is not one. */
export function checked(kind: string, b: Data): Data | null {
  switch (kind) {
    case 'need': {
      const title = line(b.title, 80);
      return title ? { title, note: text(b.note, 400), when: line(b.when, 60) } : null;
    }
    case 'relay': {
      const book = BIBLE.find(([id]) => id === b.book);
      return book ? { book: book[0], chapters: book[1] } : null;
    }
    case 'season': {
      const title = line(b.title, 60);
      return title && int(b.weeks, 1, 12) ? { title, weeks: b.weeks } : null;
    }
    case 'mentor':
      return typeof b.guide === 'string' && typeof b.friend === 'string' && b.guide !== b.friend ? { guide: b.guide, friend: b.friend } : null;
    case 'story': {
      const title = line(b.title, 80);
      if (!title || !Array.isArray(b.steps) || !b.steps.length || b.steps.length > 40) return null;
      const steps = b.steps.map((s: Data) => ({ when: line(s?.when, 40), text: text(s?.text, 1000), at: place(s?.at) })).filter((s) => s.text || s.at);
      return steps.length ? { title, by: line(b.by, 40), steps, link: b.link === true } : null;
    }
    case 'checkin':
      return {};
    case 'gift': {
      const to = line(b.to, 40);
      if (!to || !isDate(b.open) || !Array.isArray(b.marks) || b.marks.length > 5000) return null;
      const marks: unknown[] = [];
      for (const m of b.marks) {
        if (!Array.isArray(m) || !int(m[0], 1, 400) || !int(m[1], 1, 200) || !int(m[2], 0, 200)) return null;
        marks.push([m[0], m[1], m[2], int(m[3], 0, 20) ? m[3] : null, text(m[4], 2000)]);
      }
      return { to, from: line(b.from, 40), open: b.open, letter: text(b.letter, 4000), marks };
    }
    case 'pass': {
      const at = place(b.at);
      return at && at.verse ? { at, note: text(b.note, 200) } : null;
    }
    case 'night': {
      const title = line(b.title, 60);
      return title && typeof b.start === 'number' && int(b.hours, 1, 48) ? { title, start: b.start, hours: b.hours } : null;
    }
    case 'church': {
      const name = line(b.name, 80);
      if (!name) return null;
      const times = (Array.isArray(b.times) ? b.times : []).slice(0, 12).map((x) => line(x, 80)).filter(Boolean);
      const links = (Array.isArray(b.links) ? b.links : [])
        .slice(0, 40)
        .map((l: Data) => ({ title: line(l?.title, 80), to: line(l?.to, 300) }))
        // Pages of this site, or a church's own https address.
        .filter((l) => l.title && (/^\/(?:s\/|StudyBible\/)[\w\-/.]*$/.test(l.to) || /^https:\/\/[^\s"'<>]+$/.test(l.to)));
      return { name, where: line(b.where, 120), about: text(b.about, 600), times, links };
    }
  }
  return null;
}

async function body(request: Request, most = BODY): Promise<Data | null> {
  const s = await request.text();
  if (s.length > most) return null;
  try {
    const v = JSON.parse(s || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

const thing = (db: D1Database, id: string) => db.prepare('SELECT * FROM things WHERE id = ?').bind(id).first<Thing>();
const add = (db: D1Database, t: Omit<Thing, 'data'> & { data: Data }) =>
  db.prepare('INSERT INTO things (id, kind, convo, user, data, at, until) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(t.id, t.kind, t.convo, t.user, JSON.stringify(t.data), t.at, t.until).run();
const mark = (db: D1Database, id: string, user: string, slot: string, data: string, now: number) =>
  db.prepare('INSERT OR REPLACE INTO thing_marks (thing, user, slot, data, at) VALUES (?, ?, ?, ?, ?)').bind(id, user, slot, data, now).run();
const marks = async (db: D1Database, id: string) =>
  (await db.prepare('SELECT m.user, u.name, m.slot, m.data, m.at FROM thing_marks m LEFT JOIN users u ON u.id = m.user WHERE m.thing = ? ORDER BY m.at').bind(id).all<Mark>()).results;
const role = async (db: D1Database, convo: string, user: string) =>
  (await db.prepare("SELECT m.role FROM convo_members m JOIN convos c ON c.id = m.convo WHERE m.convo = ? AND m.user = ? AND c.kind != 'circle'").bind(convo, user).first<{ role: string }>())?.role ?? null;
const memberIds = async (db: D1Database, convo: string) => (await db.prepare('SELECT user FROM convo_members WHERE convo = ? AND muted = 0').bind(convo).all<{ user: string }>()).results.map((r) => r.user);
const nameOf = async (db: D1Database, user: string) => (await db.prepare('SELECT name FROM users WHERE id = ?').bind(user).first<{ name: string }>())?.name ?? 'Someone';

/** Each team's days of taking part, shared out over its members, so a small group can win. */
export function standings(all: Mark[], members: Map<string, number>) {
  return all
    .filter((m) => m.slot.startsWith('team:'))
    .map((m) => {
      const convo = m.slot.slice(5);
      const days = all.filter((x) => x.slot.startsWith('day:') && x.slot.endsWith(`:${convo}`));
      const people = Math.max(1, members.get(convo) ?? 1);
      return { convo, title: m.data, days: days.length, people, each: Math.round((days.length / people) * 10) / 10 };
    })
    .sort((a, b) => b.each - a.each || a.title.localeCompare(b.title));
}

/** Whether [me] may open the next chapter of a relay: nobody runs two legs in a row while others wait. */
export function mayRun(done: Pick<Mark, 'user' | 'at'>[], me: string, people: number, now: number): boolean {
  const last = done.at(-1);
  return !last || last.user !== me || people < 2 || now - last.at > 20 * HOUR;
}

async function groupPage(db: D1Database, convo: string, me: string, lead: boolean, now: number) {
  const rows = (await db.prepare(`SELECT * FROM things WHERE convo = ? OR id IN (SELECT thing FROM thing_marks WHERE slot = ?) ORDER BY at DESC LIMIT ${MOST}`).bind(convo, `team:${convo}`).all<Thing>()).results;
  const people = (await db.prepare('SELECT u.id, u.name, u.colour FROM convo_members m JOIN users u ON u.id = m.user WHERE m.convo = ? ORDER BY m.joined').bind(convo).all<{ id: string; name: string; colour: number }>()).results;
  const out: Data[] = [];
  for (const t of rows) {
    // Voices on verses have their own page and rules (said.ts).
    if (t.kind === 'bible' || t.kind === 'said') continue;
    const data = JSON.parse(t.data) as Data;
    if (t.kind === 'mentor' && !lead && data.guide !== me && data.friend !== me) continue;
    const all = await marks(db, t.id);
    const base = { id: t.id, kind: t.kind, mine: t.user === me, by: people.find((p) => p.id === t.user)?.name ?? 'Someone', at: t.at, data };
    if (t.kind === 'season') {
      const teams = all.filter((m) => m.slot.startsWith('team:')).map((m) => m.slot.slice(5));
      const sizes = new Map<string, number>();
      for (const c of teams) sizes.set(c, (await db.prepare('SELECT count(*) AS n FROM convo_members WHERE convo = ?').bind(c).first<{ n: number }>())?.n ?? 1);
      // Other groups are only names here: who is in them is their own business.
      out.push({ ...base, until: t.until, over: (t.until ?? 0) < now, teams: standings(all, sizes).map(({ convo: c, ...s }) => ({ ...s, ours: c === convo })), today: all.some((m) => m.user === me && m.slot === `day:${isoDay(now)}:${convo}`) });
    } else {
      out.push({ ...base, marks: all.map((m) => ({ slot: m.slot, name: m.name ?? 'Someone', mine: m.user === me, at: m.at })), ...(t.kind === 'relay' ? { mayRun: mayRun(all, me, people.length, now) } : {}) });
    }
  }
  const candles = await db
    .prepare(
      `SELECT c.n, c.text, c.at, c.answered, c.voice IS NOT NULL AS voice, u.name, c.user = ? AS mine, (SELECT count(*) FROM convo_praying p WHERE p.n = c.n) AS praying,
        (SELECT count(*) FROM convo_praying p WHERE p.n = c.n AND p.user = ?) AS iPray
       FROM convo_messages c LEFT JOIN users u ON u.id = c.user WHERE c.convo = ? AND c.prayer = 1 AND c.user NOT IN (SELECT blocked FROM blocks WHERE user = ?) ORDER BY c.n DESC LIMIT 80`,
    )
    .bind(me, me, convo, me)
    .all<Data>();
  return { things: out, people, candles: candles.results.map((c) => ({ ...c, voice: !!c.voice, mine: !!c.mine, iPray: !!c.iPray })) };
}

/** A group's year, in numbers. Counts only: nobody is ranked. */
async function recap(db: D1Database, convo: string, year: number) {
  const from = Date.UTC(year, 0, 1);
  const to = Date.UTC(year + 1, 0, 1);
  const one = async (sql: string, ...args: (string | number)[]) => (await db.prepare(sql).bind(...args).first<{ n: number }>())?.n ?? 0;
  const talk = (more: string) => one(`SELECT count(*) AS n FROM convo_messages WHERE convo = ? AND at >= ? AND at < ? ${more}`, convo, from, to);
  const acts = (kind: string, more = '') => one(`SELECT count(*) AS n FROM thing_marks m JOIN things t ON t.id = m.thing WHERE t.convo = ? AND t.kind = ? AND m.at >= ? AND m.at < ? ${more}`, convo, kind, from, to);
  return {
    year,
    people: await one('SELECT count(*) AS n FROM convo_members WHERE convo = ?', convo),
    messages: await talk(''),
    prayers: await talk('AND prayer = 1'),
    answered: await talk('AND answered IS NOT NULL'),
    voices: await talk('AND voice IS NOT NULL'),
    prayed: await one('SELECT count(*) AS n FROM convo_praying p JOIN convo_messages c ON c.n = p.n WHERE c.convo = ? AND c.at >= ? AND c.at < ?', convo, from, to),
    chapters: await acts('relay'),
    served: await acts('need', "AND m.slot = 'done'"),
    marked: await acts('bible'),
  };
}

const nightView = (all: Mark[], now: number, who: string) => {
  const done: string[] = [];
  const claimed: string[] = [];
  const dots = new Map<string, number>();
  const mine: string[] = [];
  const people = new Set<string>();
  for (const m of all) {
    const [state, dot] = m.data.split('|');
    if (state !== 'done' && now - m.at > CLAIM) continue;
    (state === 'done' ? done : claimed).push(m.slot);
    people.add(m.user);
    if (dot) dots.set(dot, (dots.get(dot) ?? 0) + 1);
    if (m.user === who && state !== 'done') mine.push(m.slot);
  }
  return { done: [...new Set(done)], claimed: claimed.filter((c) => !done.includes(c)), people: people.size, dots: [...dots].map(([k, n]) => [...k.split(',').map(Number), n]), mine };
};

/** Answers /StudyBible/api/live/…; [rest] is the path after "live". */
export async function liveApi(request: Request, rest: string, env: LiveEnv, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('This is not on yet.', 503);
  const [first, second, third, fourth] = rest.split('/').filter(Boolean).map(decodeURIComponent);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  const me = session?.user ?? null;
  const token = request.headers.get('x-b4l-who') ?? '';
  /** An account, or else this device's random token. */
  const who = me ?? (WHO.test(token) ? `d.${token}` : null);
  const cf = (request as { cf?: Record<string, unknown> }).cf ?? {};
  if (method !== 'GET' && (await overLimit(db, me ? 'live' : 'liveOpen', request, now, me ?? undefined))) return fail('Too many changes. Wait an hour and try again.', 429);
  const signIn = () => fail('Sign in first.', 401);
  const tell = (users: string[], title: string, words: string, open: string, tag: string, plain?: string) =>
    later(notify(db, env, users.filter((u) => u !== me), 'groups', { title, body: words, ...(plain ? { plain } : {}), open, tag }, now));

  // The prayer hour: noon, moving round the world.
  if (first === 'hour' && !second) {
    const id = `hour-${isoDay(now)}`;
    if (method === 'POST') {
      const b = await body(request);
      if (!who || !int(b?.zone, -840, 840)) return fail('That did not work. Try again.', 400);
      await db.prepare("INSERT OR IGNORE INTO things (id, kind, convo, user, data, at, until) VALUES (?, 'hour', NULL, 'server', '{}', ?, ?)").bind(id, now, now + 3 * DAY).run();
      const had = await db.prepare('SELECT 1 FROM thing_marks WHERE thing = ? AND user = ?').bind(id, who).first();
      if (!had) await mark(db, id, who, String(b!.zone), '', now);
    } else if (method !== 'GET') return fail('Not found', 404);
    const zones = (await db.prepare('SELECT slot, count(*) AS n FROM thing_marks WHERE thing = ? GROUP BY slot').bind(id).all<{ slot: string; n: number }>()).results;
    const mine = who ? !!(await db.prepare('SELECT 1 FROM thing_marks WHERE thing = ? AND user = ?').bind(id, who).first()) : false;
    return json({ zones: zones.map((z) => [Number(z.slot), z.n]), mine });
  }

  // Everything of mine that is not in a conversation.
  if (first === 'mine' && method === 'GET') {
    if (!me) return signIn();
    const rows = (await db.prepare("SELECT id, kind, convo, user, at, until, CASE WHEN kind = 'gift' THEN json_remove(data, '$.marks') ELSE data END AS data FROM things WHERE user = ? AND kind IN ('gift', 'pass', 'night', 'church', 'story', 'checkin') ORDER BY at DESC LIMIT 100").bind(me).all<Thing>()).results;
    return json({ things: rows.map((t) => ({ id: t.id, kind: t.kind, convo: t.convo, at: t.at, data: JSON.parse(t.data) })) });
  }

  if (first === 'convo' && CONVO.test(second ?? '')) {
    if (!me) return signIn();
    const mine = await role(db, second, me);
    if (!mine) return fail('This conversation is not open to you.', 404);
    const lead = mine !== 'member';
    if (!third && method === 'GET') {
      const page = await groupPage(db, second, me, lead, now);
      const c = await db.prepare('SELECT kind, title FROM convos WHERE id = ?').bind(second).first<{ kind: string; title: string }>();
      const direct = c?.kind === 'direct';
      return json({ ...page, title: direct ? (page.people.find((p) => p.id !== me)?.name ?? 'Someone') : c?.title, direct, lead });
    }
    if (third === 'recap' && method === 'GET') return json(await recap(db, second, Math.min(9999, Math.max(2000, Number(fourth) || new Date(now).getUTCFullYear()))));

    if (third === 'bible') {
      const id = `bible-${second}`;
      if (method === 'GET') {
        const [b, c] = (fourth ?? '').split('.').map(Number);
        const rows = fourth
          ? (await db.prepare('SELECT m.user, u.name, u.colour, m.slot, m.data, m.at FROM thing_marks m LEFT JOIN users u ON u.id = m.user WHERE m.thing = ? AND m.slot LIKE ? ORDER BY m.at').bind(id, `${b || 0}.${c || 0}.%`).all<Mark & { colour: number }>()).results
          : (await db.prepare('SELECT m.user, u.name, u.colour, m.slot, m.data, m.at FROM thing_marks m LEFT JOIN users u ON u.id = m.user WHERE m.thing = ? ORDER BY m.at DESC LIMIT 60').bind(id).all<Mark & { colour: number }>()).results;
        return json({ marks: rows.map((m) => ({ at: m.slot, name: m.name ?? 'Someone', colour: m.colour ?? 0, mine: m.user === me, when: m.at, ...(JSON.parse(m.data) as Data) })) });
      }
      if (method === 'PUT' && /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(fourth ?? '')) {
        const b = await body(request);
        const h = int(b?.h, 0, 3) ? b!.h : null;
        const n = text(b?.n, 1000);
        if (h === null && !n) {
          await db.prepare('DELETE FROM thing_marks WHERE thing = ? AND slot = ? AND user = ?').bind(id, fourth, me).run();
          return json({ ok: true });
        }
        await db.prepare("INSERT OR IGNORE INTO things (id, kind, convo, user, data, at) VALUES (?, 'bible', ?, ?, '{}', ?)").bind(id, second, me, now).run();
        await mark(db, id, me, fourth, JSON.stringify({ h, n }), now);
        return json({ ok: true });
      }
      return fail('Not found', 404);
    }

    if (method === 'POST' && ['need', 'relay', 'season', 'mentor', 'checkin'].includes(third ?? '')) {
      const b = await body(request);
      const data = b && checked(third, b);
      if (!data) return fail('Fill in the missing parts first.', 400);
      const convo = await db.prepare('SELECT kind, title FROM convos WHERE id = ?').bind(second).first<{ kind: string; title: string }>();
      if ((third === 'season' || third === 'mentor') && !lead) return fail('Only the group’s owner and admins can do that.', 403);
      if ((third === 'checkin') !== (convo?.kind === 'direct')) return fail('That did not work. Try again.', 400);
      const count = await db.prepare('SELECT count(*) AS n FROM things WHERE convo = ? AND kind = ?').bind(second, third).first<{ n: number }>();
      if ((count?.n ?? 0) >= 60) return fail('There are too many of these. Remove one first.', 400);
      if (third === 'mentor') {
        for (const u of [data.guide, data.friend] as string[]) if (!(await role(db, second, u))) return fail('They are not in this conversation.', 404);
      }
      if (third === 'checkin') await db.prepare("DELETE FROM things WHERE kind = 'checkin' AND convo = ? AND user = ?").bind(second, me).run();
      const id = newId();
      await add(db, { id, kind: third, convo: second, user: me, data, at: now, until: third === 'season' ? now + (data.weeks as number) * 7 * DAY : null });
      if (third === 'season') await mark(db, id, me, `team:${second}`, convo!.title, now);
      const open = `live/group-${second}`;
      const by = await nameOf(db, me);
      if (third === 'need') tell(await memberIds(db, second), convo!.title, `${by}: ${data.title}`, open, id, `${by} added to the serve board`);
      if (third === 'relay') tell(await memberIds(db, second), convo!.title, `${by} started a reading relay`, open, id);
      if (third === 'season') tell(await memberIds(db, second), convo!.title, `A new season has begun: ${data.title}`, open, id, 'A new season has begun');
      if (third === 'mentor') tell([data.guide, data.friend] as string[], convo!.title, 'You have been paired to walk together', open, id);
      return json({ id }, 201);
    }
    return fail('Not found', 404);
  }

  // A group joins another group's season with its code (the thing's id).
  if (first === 'season' && THING.test(second ?? '') && method === 'POST') {
    if (!me) return signIn();
    const t = await thing(db, second);
    const b = await body(request);
    const convo = typeof b?.convo === 'string' ? b.convo : '';
    if (!t || t.kind !== 'season' || (t.until ?? 0) < now) return fail('There is no season with this code.', 404);
    const mine = await role(db, convo, me);
    if (!mine || mine === 'member') return fail('Only the group’s owner and admins can do that.', 403);
    const all = await marks(db, t.id);
    if (!all.some((m) => m.slot === `team:${convo}`)) {
      if (all.filter((m) => m.slot.startsWith('team:')).length >= 30) return fail('This season is full.', 403);
      const c = await db.prepare("SELECT title FROM convos WHERE id = ? AND kind = 'group'").bind(convo).first<{ title: string }>();
      if (!c) return fail('That did not work. Try again.', 400);
      await mark(db, t.id, me, `team:${convo}`, c.title, now);
    }
    return json({ ok: true });
  }

  // Making something that opens by link.
  if (first === 'new' && ['gift', 'pass', 'night', 'church', 'story'].includes(second ?? '') && method === 'POST') {
    const owner = second === 'pass' ? who : me;
    if (!owner) return signIn();
    const b = await body(request, second === 'gift' ? GIFT_BYTES : BODY);
    const data = b && checked(second, b);
    if (!data) return fail('Fill in the missing parts first.', 400);
    const count = await db.prepare('SELECT count(*) AS n FROM things WHERE user = ? AND kind = ?').bind(owner, second).first<{ n: number }>();
    if ((count?.n ?? 0) >= 40) return fail('There are too many of these. Remove one first.', 400);
    if (second === 'night' && ((data.start as number) < now - DAY || (data.start as number) > now + 400 * DAY)) return fail('Choose a date in the coming year.', 400);
    let id = newId();
    if (second === 'church') {
      id = (data.name as string).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
      if (id.length < 3 || /^(hour|bible)-/.test(id) || (await thing(db, id))) id = `${id.replace(/^(hour|bible)-/, '') || 'church'}-${newId(4)}`;
    }
    const until = second === 'pass' ? now + 366 * DAY : second === 'night' ? (data.start as number) + 30 * DAY : null;
    await add(db, { id, kind: second, convo: null, user: owner, data, at: now, until });
    return json({ id }, 201);
  }

  if (first !== 'thing' || !THING.test(second ?? '')) return fail('Not found', 404);
  const t = await thing(db, second);
  // Those with recordings are answered by said.ts and pulpit.ts alone.
  if (!t || t.kind === 'said' || t.kind === 'talk') return fail('There is nothing at this link any more.', 404);
  const data = JSON.parse(t.data) as Data;
  const mine = !!who && t.user === who;
  const inConvo = t.convo && me ? await role(db, t.convo, me) : null;
  const byLink = ['gift', 'pass', 'night', 'church'].includes(t.kind) || (t.kind === 'story' && data.link === true);
  if (!mine && !inConvo && !byLink && t.kind !== 'season') return fail('There is nothing at this link any more.', 404);

  if (!third) {
    if (method === 'GET') {
      const base = { id: t.id, kind: t.kind, mine, at: t.at };
      if (t.kind === 'gift') {
        // The whole world's morning: a day starts 14 hours before UTC's in the far east.
        const shut = now < Date.parse(data.open as string) - 14 * HOUR;
        return json({ ...base, shut, data: shut ? { to: data.to, from: data.from, open: data.open } : data });
      }
      if (t.kind === 'pass') {
        const all = await marks(db, t.id);
        return json({ ...base, data, people: all.length, cities: new Set(all.map((m) => m.data).filter(Boolean)).size, countries: new Set(all.map((m) => m.data.split('|')[1]).filter(Boolean)).size, seen: all.some((m) => m.user === who) });
      }
      if (t.kind === 'night') return json({ ...base, data, now, ...nightView(await marks(db, t.id), now, who ?? '') });
      if (t.kind === 'church') {
        const room = await db.prepare("SELECT data, at FROM thing_marks WHERE thing = ? AND slot = 'room' ORDER BY at DESC LIMIT 1").bind(t.id).first<{ data: string; at: number }>();
        return json({ ...base, data, room: room && now - room.at < 6 * HOUR ? room.data : null });
      }
      if (t.kind === 'season') return json({ ...base, data, over: (t.until ?? 0) < now });
      return json({ ...base, data });
    }
    if (method === 'DELETE') {
      if (!mine && !(inConvo && inConvo !== 'member')) return fail('Only the person who made this can do that.', 403);
      await db.prepare('DELETE FROM things WHERE id = ?').bind(t.id).run();
      return json({ ok: true });
    }
    if (method === 'PUT') {
      if (!mine) return fail('Only the person who made this can do that.', 403);
      if (t.kind !== 'story' && t.kind !== 'church') return fail('Not found', 404);
      const b = await body(request);
      const next = b && checked(t.kind, b);
      if (!next) return fail('Fill in the missing parts first.', 400);
      let convo = t.convo;
      if (t.kind === 'story') {
        convo = typeof b!.convo === 'string' ? b!.convo : null;
        if (convo && !(await role(db, convo, me!))) return fail('This conversation is not open to you.', 404);
      }
      await db.prepare('UPDATE things SET data = ?, convo = ? WHERE id = ?').bind(JSON.stringify(next), convo, t.id).run();
      if (convo && convo !== t.convo) tell(await memberIds(db, convo), (await db.prepare('SELECT title FROM convos WHERE id = ?').bind(convo).first<{ title: string }>())?.title || 'Branded 4 Life', `${await nameOf(db, me!)} shared their story`, `live/group-${convo}`, t.id);
      return json({ ok: true });
    }
    return fail('Not found', 404);
  }

  if (third === 'report' && method === 'POST') {
    const b = await body(request);
    await db.prepare('INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES (?, ?, 0, ?, ?, ?, ?)').bind(me, t.id, t.user, t.data.slice(0, 2000), text(b?.reason, 300) || 'No reason given', now).run();
    return json({ ok: true });
  }

  // Marks. What each slot means depends on the kind.
  if (!who || (method !== 'PUT' && method !== 'DELETE')) return fail('Not found', 404);
  const drop = async () => {
    await db.prepare('DELETE FROM thing_marks WHERE thing = ? AND slot = ? AND user = ?').bind(t.id, third, who).run();
    return json({ ok: true });
  };
  if (t.kind === 'need' && inConvo) {
    if (third !== 'taken' && third !== 'done') return fail('Not found', 404);
    if (method === 'DELETE') return drop();
    const has = await db.prepare('SELECT user FROM thing_marks WHERE thing = ? AND slot = ?').bind(t.id, third).first<{ user: string }>();
    if (has && has.user !== me) return fail('Someone already has this one. Thank you!', 409);
    await mark(db, t.id, me!, third, '', now);
    if (third === 'taken') tell([t.user], await nameOf(db, me!), `I can help: ${data.title}`, `live/group-${t.convo}`, t.id, 'Someone can help with your need');
    return json({ ok: true });
  }
  if (t.kind === 'relay' && inConvo && method === 'PUT') {
    const all = await marks(db, t.id);
    const next = all.length + 1;
    if (Number(third) !== next || next > (data.chapters as number)) return fail('That chapter is not open yet.', 409);
    const people = await memberIds(db, t.convo!);
    const size = (await db.prepare('SELECT count(*) AS n FROM convo_members WHERE convo = ?').bind(t.convo!).first<{ n: number }>())?.n ?? 1;
    if (!mayRun(all, me!, size, now)) return fail('You ran the last leg. Let someone else take this one, or come back tomorrow.', 409);
    // A chapter is opened once, whoever gets there first.
    await db.prepare('INSERT INTO thing_marks (thing, user, slot, data, at) SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM thing_marks WHERE thing = ? AND slot = ?)').bind(t.id, me!, third, '', now, t.id, third).run();
    const by = await nameOf(db, me!);
    tell(people, 'Reading relay', next === data.chapters ? `${by} finished the book!` : `${by} opened chapter ${next + 1}`, `live/group-${t.convo}`, t.id);
    return json({ ok: true });
  }
  if (t.kind === 'season' && third === 'today' && method === 'PUT' && me) {
    const b = await body(request);
    const convo = typeof b?.convo === 'string' ? b.convo : '';
    if ((t.until ?? 0) < now || !(await role(db, convo, me)) || !(await db.prepare('SELECT 1 FROM thing_marks WHERE thing = ? AND slot = ?').bind(t.id, `team:${convo}`).first())) return fail('This season is over.', 409);
    await mark(db, t.id, me, `day:${isoDay(now)}:${convo}`, '', now);
    return json({ ok: true });
  }
  if (t.kind === 'mentor' && third === 'met' && method === 'PUT' && (data.guide === me || data.friend === me)) {
    await mark(db, t.id, me!, `met:${isoDay(now)}`, '', now);
    return json({ ok: true });
  }
  if (t.kind === 'pass' && third === 'open' && method === 'PUT') {
    // Only that this device opened it, and a scrambled city, to count places.
    const city = typeof cf.city === 'string' && typeof cf.country === 'string' ? `${Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${t.id} ${cf.city} ${cf.region ?? ''} ${cf.country}`))).slice(0, 8), (x) => x.toString(16).padStart(2, '0')).join('')}|${cf.country}` : '';
    await db.prepare('INSERT OR IGNORE INTO thing_marks (thing, user, slot, data, at) VALUES (?, ?, ?, ?, ?)').bind(t.id, who, 'open', city, now).run();
    return json({ ok: true });
  }
  if (t.kind === 'night') {
    const [b, c] = third.split('.').map(Number);
    const book = BIBLE.find(([id]) => id === b);
    if (!book || !int(c, 1, book[1]) || third !== `${b}.${c}`) return fail('Not found', 404);
    if (method === 'DELETE') return drop();
    const start = data.start as number;
    if (now < start) return fail('It has not started yet.', 409);
    if (now > start + (data.hours as number) * HOUR) return fail('The night is over. Thank you for reading!', 409);
    const state = (await body(request))?.done === true ? 'done' : 'claim';
    const has = (await db.prepare('SELECT user, data, at FROM thing_marks WHERE thing = ? AND slot = ?').bind(t.id, third).all<Mark>()).results.find((m) => m.user !== who && (m.data.startsWith('done') || now - m.at < CLAIM));
    if (has) return fail('Someone is reading that one. Choose another.', 409);
    // A dot on the map, to the nearest two degrees: a region, never a street.
    const la = Number(cf.latitude);
    const lo = Number(cf.longitude);
    const dot = cf.latitude !== undefined && isFinite(la) && isFinite(lo) ? `${Math.round(la / 2) * 2},${Math.round(lo / 2) * 2}` : '';
    await mark(db, t.id, who, third, `${state}|${dot}`, now);
    return json(nightView(await marks(db, t.id), now, who));
  }
  if (t.kind === 'church' && third === 'room' && mine) {
    if (method === 'DELETE') return drop();
    const code = line((await body(request))?.code, 8);
    if (!/^[A-Z2-9]{5}$/.test(code)) return fail('That did not work. Try again.', 400);
    await mark(db, t.id, who, 'room', code, now);
    return json({ ok: true });
  }
  return fail('Not found', 404);
}

/** Everything an account made or marked here. Called when it is deleted. */
export async function forgetThings(db: D1Database, user: string) {
  await db.batch([
    db.prepare('DELETE FROM things WHERE user = ?').bind(user),
    db.prepare("DELETE FROM things WHERE kind = 'mentor' AND (json_extract(data, '$.guide') = ? OR json_extract(data, '$.friend') = ?)").bind(user, user),
    db.prepare('DELETE FROM thing_marks WHERE user = ?').bind(user),
  ]);
}

/** What a person made here, for their account export. */
export async function exportThings(db: D1Database, user: string) {
  const rows = (await db.prepare("SELECT kind, data, at FROM things WHERE user = ? AND kind != 'bible'").bind(user).all<Thing>()).results;
  const own = (await db.prepare("SELECT m.slot, m.data, m.at FROM thing_marks m JOIN things t ON t.id = m.thing WHERE m.user = ? AND t.kind = 'bible'").bind(user).all<Mark>()).results;
  return { made: rows.map((r) => ({ kind: r.kind, ...(JSON.parse(r.data) as Data), at: new Date(r.at).toISOString() })), sharedBible: own.map((m) => ({ at: m.slot, ...(JSON.parse(m.data) as Data) })) };
}

/** Once a day: friends of anyone quiet for a week, and what has run out. */
export async function daily(db: D1Database, env: LiveEnv, now: number) {
  await db.prepare("DELETE FROM things WHERE until IS NOT NULL AND until < ? AND kind != 'tale'").bind(now - 30 * DAY).run();
  await db.prepare('DELETE FROM push_queue WHERE at < ?').bind(now - DAY).run();
  // Accounts unused for two years are deleted elsewhere (account.ts, tidy).
  await db.batch([
    db.prepare('DELETE FROM push_devices WHERE user NOT IN (SELECT id FROM users)'),
    db.prepare('DELETE FROM push_prefs WHERE user NOT IN (SELECT id FROM users)'),
    db.prepare("DELETE FROM things WHERE kind NOT IN ('hour', 'pass', 'tale') AND user NOT IN (SELECT id FROM users)"),
  ]);
  const quiet = await db
    .prepare(
      `SELECT t.id, t.convo, t.user, u.name FROM things t JOIN users u ON u.id = t.user
       WHERE t.kind = 'checkin' AND u.seen < ? AND t.at < ? AND NOT EXISTS (SELECT 1 FROM thing_marks m WHERE m.thing = t.id AND m.slot = 'told' AND m.at > u.seen) LIMIT 20`,
    )
    .bind(now - QUIET, now - QUIET)
    .all<{ id: string; convo: string; user: string; name: string }>();
  for (const q of quiet.results) {
    const friends = (await db.prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ?').bind(q.convo, q.user).all<{ user: string }>()).results.map((r) => r.user);
    await mark(db, q.id, q.user, 'told', '', now);
    await notify(db, env, friends, 'nudges', { title: q.name, body: `${q.name} has been quiet for a week, and asked that you would know. Say hello?`, open: `messages/${q.convo}`, tag: `quiet-${q.id}` }, now);
  }
}

/** Each half hour: noon has come somewhere. */
export async function noon(db: D1Database, env: LiveEnv, now: number) {
  const d = new Date(now);
  const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
  // Zones run from -12 to +14 hours, so noon can be in two at once.
  const zones = [720 - minutes, 720 - minutes + 1440, 720 - minutes - 1440].filter((z) => z >= -720 && z <= 840);
  if (!zones.length) return;
  const rows = await db.prepare(`SELECT user FROM push_prefs WHERE hour = 1 AND zone IN (${zones.map(() => '?').join(',')}) LIMIT 5000`).bind(...zones).all<{ user: string }>();
  if (rows.results.length) await notify(db, env, rows.results.map((r) => r.user), 'hour', { title: 'It is noon where you are', body: 'The prayer hour has reached you. Take your place in it.', open: 'live/hour', tag: 'hour' }, now);
}
