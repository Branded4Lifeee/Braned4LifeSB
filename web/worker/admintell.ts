// Tells the admins (siege/access.ts) that something waits for them on the
// admin page: a report, a problem, or something sent in that nobody sees until
// they say yes. It counts what waits once a minute, so whatever puts something
// there needs to do nothing. Off and on under Notifications (admins only).
import type { D1Database } from './account';
import { notify, type PushEnv } from './push';
import { isAdmin, type AccessEnv } from './siege/access';

/** Once told about a kind, more of it waits this long. */
export const QUIET = 5 * 60_000;

const KINDS: { what: string; count: string; one: string; many: string; tab: string }[] = [
  { what: 'rooms', count: "SELECT count(*) AS n FROM reports WHERE done IS NULL AND substr(convo, 1, 5) = 'open:'", one: 'A message in an open room was reported', many: '{n} reports from the open rooms are waiting', tab: 'reports' },
  { what: 'messages', count: "SELECT count(*) AS n FROM reports WHERE done IS NULL AND substr(convo, 1, 5) != 'open:'", one: 'Something was reported in messages or on a shared page', many: '{n} reports from messages and shared pages are waiting', tab: 'reports' },
  { what: 'problems', count: 'SELECT count(*) AS n FROM problems WHERE done IS NULL', one: 'Someone sent a problem report', many: '{n} problem reports are waiting', tab: 'reports' },
  { what: 'listings', count: 'SELECT count(*) AS n FROM sheets WHERE listed = 1', one: 'A group, church or listing waits for your yes', many: '{n} groups, churches and listings wait for your yes', tab: 'reports' },
  { what: 'churches', count: 'SELECT count(*) AS n FROM churches_sent WHERE state = 0', one: 'Someone sent in a church that was missing', many: '{n} churches sent in wait for your yes', tab: 'reports' },
  { what: 'sent', count: 'SELECT count(*) AS n FROM sent_in WHERE state = 1', one: 'Someone sent in a photo or a recording for your yes', many: '{n} photos and recordings wait for your yes', tab: 'give' },
];

/** Admins who have a device to tell. */
async function admins(db: D1Database, env: AccessEnv): Promise<string[]> {
  const out = [];
  for (const { user } of (await db.prepare('SELECT DISTINCT user FROM push_devices').bind().all<{ user: string }>()).results) if (await isAdmin(db, env, user)) out.push(user);
  return out;
}

/** Each minute (index.ts, scheduled). */
export async function adminTick(db: D1Database, env: AccessEnv & PushEnv, now: number) {
  const told = new Map((await db.prepare('SELECT what, n, at FROM admin_told').bind().all<{ what: string; n: number; at: number }>()).results.map((r) => [r.what, r]));
  let who: string[] | null = null;
  for (const k of KINDS) {
    const n = (await db.prepare(k.count).bind().first<{ n: number }>())?.n ?? 0;
    const had = told.get(k.what) ?? { n: 0, at: 0 };
    const keep = (at: number) => db.prepare('INSERT OR REPLACE INTO admin_told (what, n, at) VALUES (?, ?, ?)').bind(k.what, n, at).run();
    if (n === had.n) continue;
    if (n < had.n) {
      await keep(had.at);
      continue;
    }
    if (now - had.at < QUIET) continue;
    who ??= await admins(db, env);
    // Nobody to tell yet: it is told once an admin turns notifications on.
    if (!who.length) return;
    // Kept first, so a push that fails is not sent every minute.
    await keep(now);
    await notify(db, env, who, 'admin', { title: 'Branded 4 Life admin', body: n === 1 ? k.one : k.many.replace('{n}', String(n)), open: `live/admin-${k.tab}`, tag: `admin-${k.what}` }, now);
  }
}
