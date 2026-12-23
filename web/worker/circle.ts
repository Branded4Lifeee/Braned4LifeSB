// "Pray with me now", under /StudyBible/api/circle (notes/BESIDE.md). A person
// chooses up to five people they already write with; each must say yes. The
// circle is a conversation of kind 'circle' that shows in no list: ringing it
// is an ordinary call (messages.ts, callroom.ts) that holds two people, so
// the first to answer is the one who prays with them.
//
//   GET    /               my circle, who has asked me, whose circle I am in, whom I can ask
//   PUT    /<user>         ask someone in      DELETE /<user>        take them out
//   POST   /<user>/yes     be in theirs        DELETE /<user>/yes    say no, or leave
//   POST   /request        { text } a prayer request to everyone in it, each in private
//   POST   /test           ring my own phones   DELETE /test          stop that
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';
import { blockedEither, clean, direct, LONGEST, newCode, tellMembers, type Convo, type MessagesEnv, type Person } from './messages';
import { notify } from './push';

export const MOST = 5;
const USER = /^[A-Za-z0-9_-]{8,40}$/;

/** People I have a private conversation with, neither of us blocking the other. */
const KNOWN = `SELECT u.id, u.name, u.colour FROM convo_members m JOIN convos c ON c.id = m.convo AND c.kind = 'direct'
  JOIN convo_members o ON o.convo = m.convo AND o.user != m.user JOIN users u ON u.id = o.user
  WHERE m.user = ? AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.user = m.user AND b.blocked = o.user) OR (b.user = o.user AND b.blocked = m.user))`;

const circleOf = (db: D1Database, owner: string) => db.prepare('SELECT id FROM convos WHERE circle = ?').bind(owner).first<{ id: string }>();
const RINGS = 'EXISTS (SELECT 1 FROM push_devices d LEFT JOIN push_prefs p ON p.user = d.user WHERE d.user = u.id AND coalesce(p.messages, 1) = 1)';

async function page(db: D1Database, me: string) {
  const mine = await circleOf(db, me);
  const inIt = mine
    ? (await db.prepare(`SELECT u.id, u.name, u.colour, ${RINGS} AS rings FROM convo_members m JOIN users u ON u.id = m.user WHERE m.convo = ? AND m.user != ? ORDER BY m.joined`).bind(mine.id, me).all<Person & { rings: number }>()).results
    : [];
  const asked = (await db.prepare('SELECT u.id, u.name, u.colour FROM circle_asks a JOIN users u ON u.id = a.friend WHERE a.owner = ? ORDER BY a.at').bind(me).all<Person>()).results;
  const asking = (await db.prepare('SELECT u.id, u.name, u.colour FROM circle_asks a JOIN users u ON u.id = a.owner WHERE a.friend = ? ORDER BY a.at').bind(me).all<Person>()).results;
  const of = (await db.prepare("SELECT u.id, u.name, u.colour FROM convo_members m JOIN convos c ON c.id = m.convo AND c.kind = 'circle' JOIN users u ON u.id = c.circle WHERE m.user = ? AND c.circle != ?").bind(me, me).all<Person>()).results;
  const taken = new Set([...inIt, ...asked].map((p) => p.id));
  const known = (await db.prepare(`${KNOWN} ORDER BY c.last DESC LIMIT 60`).bind(me).all<Person>()).results;
  const self = await db.prepare(`SELECT ${RINGS} AS rings FROM users u WHERE u.id = ?`).bind(me).first<{ rings: number }>();
  return {
    convo: mine?.id ?? null,
    people: [...inIt.map((p) => ({ ...p, rings: !!p.rings, state: 'in' })), ...asked.map((p) => ({ ...p, rings: false, state: 'asked' }))],
    asking,
    of,
    choices: known.filter((p) => !taken.has(p.id)),
    rings: !!self?.rings,
  };
}

export async function circleApi(request: Request, rest: string, env: MessagesEnv, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Messages are not on yet.', 503);
  const [first, second] = rest.split('/').filter(Boolean);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in to use messages.', 401);
  const me = session.user;
  if (!first && method === 'GET') return json(await page(db, me));
  if (method !== 'GET' && (await overLimit(db, 'circle', request, now, me))) return fail('Too many changes. Wait an hour and try again.', 429);
  const my = (await db.prepare('SELECT id, name, colour FROM users WHERE id = ?').bind(me).first<Person>()) ?? { id: me, name: 'Someone', colour: 0 };

  if (first === 'test' && !second && (method === 'POST' || method === 'DELETE')) {
    const stop = method === 'DELETE';
    // Waited for, so the page can say it was sent.
    await notify(db, env, [me], 'messages', { title: stop ? '' : 'Branded 4 Life', body: stop ? '' : 'This is how a call to pray rings. Tap Answer.', open: stop ? '' : 'live/pray-heard', tag: 'call-test', ...(stop ? { stop: true } : {}) }, now);
    return json({ ok: true });
  }

  if (first === 'request' && !second && method === 'POST') {
    const words = clean((await readBody(request))?.text, LONGEST);
    if (!words) return fail('Write something first.', 400);
    const mine = await circleOf(db, me);
    const friends = mine ? (await db.prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ?').bind(mine.id, me).all<{ user: string }>()).results : [];
    let sent = 0;
    for (const f of friends) {
      if (await blockedEither(db, me, f.user)) continue;
      const id = await direct(db, me, f.user, now);
      const row = await db.prepare('INSERT INTO convo_messages (convo, user, text, prayer, at) VALUES (?, ?, ?, 1, ?) RETURNING n').bind(id, me, words, now).first<{ n: number }>();
      await db.batch([
        db.prepare('UPDATE convos SET last = ? WHERE id = ?').bind(now, id),
        db.prepare('UPDATE convo_members SET seen = ? WHERE convo = ? AND user = ?').bind(row!.n, id, me),
      ]);
      later(tellMembers(db, env, { id, kind: 'direct' } as Convo, my, words, true, now));
      sent++;
    }
    return json({ sent });
  }

  if (!USER.test(first ?? '') || first === me) return fail('Not found', 404);
  const them = first;

  if (!second && method === 'PUT') {
    if (!(await db.prepare(`${KNOWN} AND o.user = ?`).bind(me, them).first())) return fail('Choose someone you already write with.', 403);
    const got = await page(db, me);
    if (!got.people.some((p) => p.id === them)) {
      if (got.people.length >= MOST) return fail('A prayer circle holds five people.', 400);
      await db.prepare('INSERT OR IGNORE INTO circle_asks (owner, friend, at) VALUES (?, ?, ?)').bind(me, them, now).run();
      later(notify(db, env, [them], 'messages', { title: my.name, body: `${my.name} asks you to be in their prayer circle`, open: 'live/pray', tag: `circle-${me}` }, now));
    }
    return json(await page(db, me));
  }
  if (!second && method === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM circle_asks WHERE owner = ? AND friend = ?').bind(me, them),
      db.prepare('DELETE FROM convo_members WHERE user = ? AND convo IN (SELECT id FROM convos WHERE circle = ?)').bind(them, me),
    ]);
    return json(await page(db, me));
  }
  if (second === 'yes' && method === 'POST') {
    if (!(await db.prepare('SELECT 1 FROM circle_asks WHERE owner = ? AND friend = ?').bind(them, me).first())) return fail('That did not work. Try again.', 404);
    let id = (await circleOf(db, them))?.id;
    if (!id) {
      await db.prepare("INSERT OR IGNORE INTO convos (id, kind, circle, made, last) VALUES (?, 'circle', ?, ?, ?)").bind(newCode(12), them, now, now).run();
      id = (await circleOf(db, them))!.id;
    }
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO convo_members (convo, user, role, joined) VALUES (?, ?, 'owner', ?)").bind(id, them, now),
      db.prepare("INSERT OR IGNORE INTO convo_members (convo, user, role, joined) VALUES (?, ?, 'member', ?)").bind(id, me, now),
      db.prepare('DELETE FROM circle_asks WHERE owner = ? AND friend = ?').bind(them, me),
    ]);
    later(notify(db, env, [them], 'messages', { title: my.name, body: `${my.name} is in your prayer circle now`, open: 'live/pray', tag: `circle-${me}` }, now));
    return json(await page(db, me));
  }
  if (second === 'yes' && method === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM circle_asks WHERE owner = ? AND friend = ?').bind(them, me),
      db.prepare('DELETE FROM convo_members WHERE user = ? AND convo IN (SELECT id FROM convos WHERE circle = ?)').bind(me, them),
    ]);
    return json(await page(db, me));
  }
  return fail('Not found', 404);
}
