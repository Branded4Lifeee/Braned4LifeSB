// Who has Siege unlocked, and the owner's admin routes under
// /StudyBible/api/siege/admin/ (the page is public/admin.html).
//
// Everyone may ask on the quick model. Unlocked accounts (the owner unlocks
// them, for example after a donation) get the heavy model for every question,
// "go deeper" and sermon plans, within the daily limits. Fully unlocked
// accounts have no daily limit either: that list is closed to everyone, and
// only an admin can add an account to it (a gift never does). The admins are listed in the SIEGE_ADMINS
// variable (wrangler.jsonc), comma separated: an account's email (the one
// checked with a code, or the one its Google sign-in gives), its id, or "sha256:" and the hash of
// "b4l admin <email>" (adminHash), for an address that should not be readable
// in the code. Admins are always fully unlocked.
//
//   GET  /admin/me              { id, admin }: who is signed in here
//   GET  /admin/accounts?q=     accounts matching a name, email or id; with no
//                               q, the unlocked ones
//   POST /admin/unlock          { user, note, full }: full true for no daily limit
//   POST /admin/lock            { user }
import { sha256, type D1Database } from '../account';
import { claimGifts } from './kofi';

export interface AccessEnv {
  SIEGE_ADMINS?: string;
}

export const admins = (env: AccessEnv) =>
  new Set(
    (env.SIEGE_ADMINS ?? '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

export const adminHash = async (email: string) => `sha256:${await sha256(`b4l admin ${email.trim().toLowerCase()}`)}`;

/** Whether this account id, with these emails, is an admin. */
async function listed(list: Set<string>, id: string, emails: (string | null)[]): Promise<boolean> {
  if (list.has(id.toLowerCase())) return true;
  for (const email of emails) if (email && (list.has(email.toLowerCase()) || list.has(await adminHash(email)))) return true;
  return false;
}

/** The account's checked email and the emails of its Google sign-ins. */
async function emailsOf(db: D1Database, id: string, email: string | null): Promise<(string | null)[]> {
  const google = (await db.prepare("SELECT email FROM identities WHERE user = ? AND provider = 'google'").bind(id).all<{ email: string | null }>()).results;
  return [email, ...google.map((g) => g.email)];
}

export async function isAdmin(db: D1Database, env: AccessEnv, user: string | null): Promise<boolean> {
  if (!user) return false;
  const list = admins(env);
  if (!list.size) return false;
  const row = await db.prepare('SELECT email FROM users WHERE id = ?').bind(user).first<{ email: string | null }>();
  return !!row && (await listed(list, user, await emailsOf(db, user, row.email)));
}

/** free: the quick model. unlocked: the heavy one, within the daily limits. full: no daily limit. */
export type Tier = 'free' | 'unlocked' | 'full';

export async function tierOf(db: D1Database, env: AccessEnv, user: string | null): Promise<Tier> {
  if (!user) return 'free';
  if (await isAdmin(db, env, user)) return 'full';
  const row = await db.prepare('SELECT full FROM siege_access WHERE user = ?').bind(user).first<{ full: number }>();
  if (row) return row.full === 1 ? 'full' : 'unlocked';
  // A gift on Ko-fi made before this account existed, or before its email was added.
  const me = await db.prepare('SELECT email FROM users WHERE id = ?').bind(user).first<{ email: string | null }>();
  return !!me && (await claimGifts(db, user, await emailsOf(db, user, me.email))) ? 'unlocked' : 'free';
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });

interface Row {
  id: string;
  name: string;
  email: string | null;
  created: number;
  seen: number;
  note: string | null;
  granted: number | null;
  full: number | null;
}

async function shape(db: D1Database, list: Set<string>, r: Row) {
  const admin = await listed(list, r.id, await emailsOf(db, r.id, r.email));
  return { id: r.id, name: r.name, email: r.email, created: r.created, seen: r.seen, unlocked: r.granted !== null || admin, full: r.full === 1 || admin, admin, note: r.note ?? '', granted: r.granted };
}

const SELECT = 'SELECT u.id, u.name, u.email, u.created, u.seen, a.note, a.granted, a.full FROM users u LEFT JOIN siege_access a ON a.user = u.id';

export async function adminRoutes(request: Request, parts: string[], db: D1Database, env: AccessEnv, user: string | null, now: number): Promise<Response> {
  const method = request.method;
  const admin = await isAdmin(db, env, user);
  if (parts[1] === 'me' && method === 'GET') return json({ id: user, admin });
  if (!user) return json({ error: 'sign in' }, 401);
  if (!admin) return json({ error: 'not allowed' }, 403);
  const list = admins(env);
  // Changes must carry the site's own header, which other sites cannot add.
  if (method !== 'GET' && request.headers.get('x-b4l') !== '1') return json({ error: 'not allowed' }, 403);

  if (parts[1] === 'accounts' && method === 'GET') {
    const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
    let rows: Row[];
    if (!q) {
      rows = (await db.prepare(`${SELECT} WHERE a.user IS NOT NULL ORDER BY a.granted DESC LIMIT 200`).all<Row>()).results;
    } else {
      const like = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
      rows = (
        await db
          .prepare(`${SELECT} WHERE u.id = ? OR lower(u.name) LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.id IN (SELECT user FROM identities WHERE email LIKE ? ESCAPE '\\') ORDER BY u.seen DESC LIMIT 30`)
          .bind(q, like, like, like)
          .all<Row>()
      ).results;
    }
    return json({ accounts: await Promise.all(rows.map((r) => shape(db, list, r))) });
  }

  if ((parts[1] === 'unlock' || parts[1] === 'lock') && method === 'POST') {
    const body = (await request.json().catch(() => null)) as { user?: unknown; note?: unknown; full?: unknown } | null;
    const id = typeof body?.user === 'string' ? body.user.trim() : '';
    if (!id) return json({ error: 'bad request' }, 400);
    const found = await db.prepare(`${SELECT} WHERE u.id = ?`).bind(id).first<Row>();
    if (!found) return json({ error: 'no such account' }, 404);
    if (parts[1] === 'unlock') {
      const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 200) : '';
      await db
        .prepare('INSERT INTO siege_access (user, note, granted, full) VALUES (?, ?, ?, ?) ON CONFLICT (user) DO UPDATE SET note = excluded.note, full = excluded.full')
        .bind(id, note, now, body?.full === true ? 1 : 0)
        .run();
    } else {
      await db.prepare('DELETE FROM siege_access WHERE user = ?').bind(id).run();
    }
    const after = await db.prepare(`${SELECT} WHERE u.id = ?`).bind(id).first<Row>();
    return json({ account: await shape(db, list, after!) });
  }
  return json({ error: 'not found' }, 404);
}
