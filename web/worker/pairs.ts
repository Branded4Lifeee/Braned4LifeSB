// Prayer pairs, under /StudyBible/api/pairs (notes/BESIDE.md). A group's owner
// turns them on, each member joins by choice, and every Monday the server
// shuffles those who joined into pairs. Wednesday brings one nudge, Friday
// asks both what changed.
//
//   GET  /                    my groups, and my pairs this week
//   PUT  /g/<convo>           { on } the owner's switch
//   PUT  /g/<convo>/me        { in } take part, or not
//   POST /g/<convo>/now       the owner: this week's pairs now, not on Monday
//   PUT  /<pair>              { request } or { changed }: my own words
//   POST /<pair>/prayed       I prayed for them
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';
import { clean, newCode } from './messages';
import { notify, type PushEnv } from './push';

const DAY = 86_400_000;
const WORDS = 500;
const ID = /^[a-z0-9]{12}$/;

/** The Monday of [now]'s week, in UTC. */
export function weekOf(now: number): string {
  const day = new Date(now).getUTCDay();
  return new Date(now - ((day + 6) % 7) * DAY).toISOString().slice(0, 10);
}

const key = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`);

/** Shuffles [people] into pairs, one of three when they are odd. [last] are last week's pairs, avoided where they
 * can be; [never] are two people who blocked each other, who are left out rather than put together. */
export function shuffled(people: string[], last: Set<string>, never: Set<string>, random: () => number = Math.random): string[][] {
  if (people.length < 2) return [];
  let best: string[][] = [];
  let least = Infinity;
  const inside = (g: string[]) => g.flatMap((a, i) => g.slice(i + 1).map((b) => key(a, b)));
  for (let turn = 0; turn < 300 && least > 0; turn++) {
    const all = [...people];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    const groups: string[][] = [];
    for (let i = 0; i + 1 < all.length; i += 2) groups.push([all[i], all[i + 1]]);
    if (all.length % 2) groups.at(-1)!.push(all.at(-1)!);
    const cost = groups.flatMap(inside).reduce((n, k) => n + (never.has(k) ? 1000 : last.has(k) ? 1 : 0), 0);
    if (cost < least) {
      least = cost;
      best = groups;
    }
  }
  return best.filter((g) => !inside(g).some((k) => never.has(k)));
}

const LIVE = 'JOIN convo_members m ON m.convo = p.convo AND m.user = p.user';

/** Makes one group's pairs for [week] and tells everyone in them. */
export async function makePairs(db: D1Database, env: PushEnv, convo: string, week: string, now: number): Promise<number> {
  // Taken first, so two runs at once cannot both make them.
  const took = (await db.prepare('UPDATE pair_groups SET week = ? WHERE convo = ? AND (week IS NULL OR week != ?)').bind(week, convo, week).run()) as { meta?: { changes?: number } };
  if (!took.meta?.changes) return 0;
  const people = (await db.prepare(`SELECT p.user FROM pair_members p ${LIVE} WHERE p.convo = ?`).bind(convo).all<{ user: string }>()).results.map((r) => r.user);
  if (people.length < 2) return 0;
  const before = (await db.prepare('SELECT p.id, x.user FROM pairs p JOIN pair_people x ON x.pair = p.id WHERE p.convo = ? AND p.week = (SELECT max(week) FROM pairs WHERE convo = ? AND week < ?)').bind(convo, convo, week).all<{ id: string; user: string }>()).results;
  const last = new Set(before.flatMap((a) => before.filter((b) => b.id === a.id && b.user > a.user).map((b) => key(a.user, b.user))));
  const never = new Set((await db.prepare('SELECT b.user, b.blocked FROM blocks b JOIN pair_members p ON p.user = b.user AND p.convo = ?').bind(convo).all<{ user: string; blocked: string }>()).results.map((b) => key(b.user, b.blocked)));
  const groups = shuffled(people, last, never);
  const title = (await db.prepare('SELECT title FROM convos WHERE id = ?').bind(convo).first<{ title: string }>())?.title ?? 'Branded 4 Life';
  const steps = groups.flatMap((g) => {
    const id = newCode(12);
    return [
      db.prepare('INSERT INTO pairs (id, convo, week, at) VALUES (?, ?, ?, ?)').bind(id, convo, week, now),
      ...g.map((u) => db.prepare('INSERT INTO pair_people (pair, user) VALUES (?, ?)').bind(id, u)),
    ];
  });
  for (let i = 0; i < steps.length; i += 50) await db.batch(steps.slice(i, i + 50));
  await notify(db, env, groups.flat(), 'groups', { title, body: 'You have a new prayer partner this week. See who, and tell them what to pray for.', open: 'live/pairs', tag: `pairs-${convo}` }, now);
  return groups.length;
}

/** Called each minute: Monday's shuffle, Wednesday's nudge and Friday's question, a few groups at a time. */
export async function pairsTick(db: D1Database, env: PushEnv, now: number) {
  const day = new Date(now).getUTCDay();
  const hour = new Date(now).getUTCHours();
  if (hour < 14 || ![1, 3, 5].includes(day)) return;
  const week = weekOf(now);
  if (day === 1) {
    const due = await db.prepare('SELECT convo FROM pair_groups WHERE week IS NULL OR week != ? LIMIT 3').bind(week).all<{ convo: string }>();
    for (const g of due.results) await makePairs(db, env, g.convo, week, now);
    return;
  }
  const step = day === 3 ? 1 : 2;
  const due = await db.prepare('SELECT id, convo FROM pairs WHERE week = ? AND told < ? LIMIT 10').bind(week, step).all<{ id: string; convo: string }>();
  for (const p of due.results) {
    await db.prepare('UPDATE pairs SET told = ? WHERE id = ?').bind(step, p.id).run();
    const people = (await db.prepare(`SELECT x.user, x.prayed, u.name FROM pair_people x JOIN convo_members m ON m.user = x.user AND m.convo = ? JOIN users u ON u.id = x.user WHERE x.pair = ?`).bind(p.convo, p.id).all<{ user: string; prayed: number | null; name: string }>()).results;
    for (const x of people) {
      if (people.length < 2 || (step === 1 && x.prayed)) continue;
      const names = people.filter((o) => o.user !== x.user).map((o) => o.name).join(' and ');
      await notify(db, env, [x.user], 'groups', step === 1 ? { title: 'Prayer pairs', body: `Have you prayed for ${names} yet this week?`, open: 'live/pairs', tag: `pair-${p.id}` } : { title: 'Prayer pairs', body: `The week is closing. Tell ${names} what changed.`, open: 'live/pairs', tag: `pair-${p.id}` }, now);
    }
  }
}

async function mine(db: D1Database, me: string, now: number) {
  type G = { convo: string; title: string; role: string; is_on: number; joined: number; count: number };
  const groups = await db
    .prepare(
      `SELECT c.id AS convo, c.title, m.role, g.convo IS NOT NULL AS is_on, EXISTS (SELECT 1 FROM pair_members p WHERE p.convo = c.id AND p.user = m.user) AS joined,
        (SELECT count(*) FROM pair_members p ${LIVE} WHERE p.convo = c.id) AS count
       FROM convo_members m JOIN convos c ON c.id = m.convo AND c.kind = 'group' LEFT JOIN pair_groups g ON g.convo = c.id WHERE m.user = ? AND (g.convo IS NOT NULL OR m.role = 'owner') ORDER BY c.last DESC LIMIT 60`,
    )
    .bind(me)
    .all<G>();
  type P = { id: string; convo: string; title: string; user: string; name: string; colour: number; request: string; prayed: number | null; changed: string };
  const rows = await db
    .prepare(
      `SELECT p.id, p.convo, c.title, x.user, u.name, u.colour, x.request, x.prayed, x.changed FROM pairs p JOIN convos c ON c.id = p.convo
       JOIN pair_people x ON x.pair = p.id JOIN users u ON u.id = x.user JOIN convo_members m ON m.convo = p.convo AND m.user = x.user
       WHERE p.week = ? AND p.id IN (SELECT pair FROM pair_people WHERE user = ?) ORDER BY p.at DESC`,
    )
    .bind(weekOf(now), me)
    .all<P>();
  const day = new Date(now).getUTCDay();
  const by = new Map<string, P[]>();
  for (const r of rows.results) by.set(r.id, [...(by.get(r.id) ?? []), r]);
  return {
    /** Friday to Sunday: time to say what changed. */
    closing: day === 5 || day === 6 || day === 0,
    groups: groups.results.map((g) => ({ convo: g.convo, title: g.title, owner: g.role === 'owner', on: !!g.is_on, in: !!g.joined, count: g.count })),
    pairs: [...by.values()].flatMap((all) => {
      const my = all.find((r) => r.user === me);
      if (!my || all.length < 2) return [];
      return [{
        id: my.id, convo: my.convo, title: my.title,
        mine: { request: my.request, changed: my.changed, prayed: my.prayed },
        with: all.filter((r) => r !== my).map((r) => ({ id: r.user, name: r.name, colour: r.colour, request: r.request, changed: r.changed, prayed: r.prayed })),
      }];
    }),
  };
}

export async function pairsApi(request: Request, rest: string, env: PushEnv, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('This is not on yet.', 503);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in first.', 401);
  const me = session.user;
  if (!parts.length && method === 'GET') return json(await mine(db, me, now));
  if (method !== 'GET' && (await overLimit(db, 'pairs', request, now, me))) return fail('Too many changes. Wait an hour and try again.', 429);

  if (parts[0] === 'g' && ID.test(parts[1] ?? '')) {
    const convo = parts[1];
    const role = (await db.prepare("SELECT m.role FROM convo_members m JOIN convos c ON c.id = m.convo WHERE m.convo = ? AND m.user = ? AND c.kind = 'group'").bind(convo, me).first<{ role: string }>())?.role;
    if (!role) return fail('This conversation is not open to you.', 404);
    const on = !!(await db.prepare('SELECT 1 FROM pair_groups WHERE convo = ?').bind(convo).first());
    if (parts.length === 2 && method === 'PUT') {
      if (role !== 'owner') return fail('Only the group’s owner can do that.', 403);
      const want = (await readBody(request))?.on === true;
      if (want && !on) {
        await db.prepare('INSERT OR IGNORE INTO pair_groups (convo, at) VALUES (?, ?)').bind(convo, now).run();
        const c = await db.prepare('SELECT title FROM convos WHERE id = ?').bind(convo).first<{ title: string }>();
        const others = (await db.prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ? AND muted = 0').bind(convo, me).all<{ user: string }>()).results.map((r) => r.user);
        later(notify(db, env, others, 'groups', { title: c?.title ?? '', body: 'Prayer pairs are on. Join, and each week you get someone to pray for.', open: 'live/pairs', tag: `pairs-${convo}` }, now));
      } else if (!want && on) {
        await db.batch([db.prepare('DELETE FROM pair_groups WHERE convo = ?').bind(convo), db.prepare('DELETE FROM pair_members WHERE convo = ?').bind(convo), db.prepare('DELETE FROM pairs WHERE convo = ?').bind(convo)]);
      }
      return json(await mine(db, me, now));
    }
    if (!on) return fail('Prayer pairs are not on in this group.', 409);
    if (parts[2] === 'me' && method === 'PUT') {
      const want = (await readBody(request))?.in === true;
      await db.prepare(want ? 'INSERT OR IGNORE INTO pair_members (convo, user) VALUES (?, ?)' : 'DELETE FROM pair_members WHERE convo = ? AND user = ?').bind(convo, me).run();
      return json(await mine(db, me, now));
    }
    if (parts[2] === 'now' && method === 'POST') {
      if (role !== 'owner') return fail('Only the group’s owner can do that.', 403);
      const count = await db.prepare(`SELECT count(*) AS n FROM pair_members p ${LIVE} WHERE p.convo = ?`).bind(convo).first<{ n: number }>();
      if ((count?.n ?? 0) < 2) return fail('At least two people have to join first.', 409);
      if (await db.prepare('SELECT 1 FROM pairs WHERE convo = ? AND week = ?').bind(convo, weekOf(now)).first()) return fail('This week’s pairs are already made.', 409);
      await db.prepare('UPDATE pair_groups SET week = NULL WHERE convo = ?').bind(convo).run();
      await makePairs(db, env, convo, weekOf(now), now);
      return json(await mine(db, me, now));
    }
    return fail('Not found', 404);
  }

  if (!ID.test(parts[0] ?? '')) return fail('Not found', 404);
  const all = (await db.prepare('SELECT x.user, x.prayed, u.name FROM pair_people x JOIN pairs p ON p.id = x.pair JOIN convo_members m ON m.convo = p.convo AND m.user = x.user JOIN users u ON u.id = x.user WHERE x.pair = ? AND p.week = ?').bind(parts[0], weekOf(now)).all<{ user: string; prayed: number | null; name: string }>()).results;
  const my = all.find((x) => x.user === me);
  if (!my) return fail('That did not work. Try again.', 404);
  const others = all.filter((x) => x !== my).map((x) => x.user);
  const tell = (body: string) => later(notify(db, env, others, 'groups', { title: 'Prayer pairs', body, open: 'live/pairs', tag: `pair-${parts[0]}` }, now));

  if (parts.length === 1 && method === 'PUT') {
    const b = await readBody(request);
    if (typeof b?.request === 'string') {
      const words = clean(b.request, WORDS);
      await db.prepare('UPDATE pair_people SET request = ? WHERE pair = ? AND user = ?').bind(words, parts[0], me).run();
      if (words) tell(`${my.name} told you what to pray for`);
    } else if (typeof b?.changed === 'string') {
      const words = clean(b.changed, WORDS);
      await db.prepare('UPDATE pair_people SET changed = ? WHERE pair = ? AND user = ?').bind(words, parts[0], me).run();
      if (words) tell(`${my.name} told you what changed this week`);
    } else return fail('That did not work. Try again.', 400);
    return json(await mine(db, me, now));
  }
  if (parts[1] === 'prayed' && method === 'POST') {
    await db.prepare('UPDATE pair_people SET prayed = ? WHERE pair = ? AND user = ?').bind(now, parts[0], me).run();
    // Said once a day at most, however often it is tapped.
    if (!my.prayed || now - my.prayed > 20 * 3_600_000) tell(`${my.name} prayed for you`);
    return json(await mine(db, me, now));
  }
  return fail('Not found', 404);
}

/** Once a day: pairs older than five weeks go, with what was asked. */
export const tidyPairs = (db: D1Database, now: number) => db.prepare('DELETE FROM pairs WHERE week < ?').bind(new Date(now - 35 * DAY).toISOString().slice(0, 10)).run();
