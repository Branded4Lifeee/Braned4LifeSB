// A reading group's chat, under /StudyBible/api/groups/<id>/chat.
//
//   GET    /chat?after=N      messages after N (the newest 80 when N is 0)
//   POST   /chat              { name, text, prayer? } posts one
//   DELETE /chat/<n>          takes back one of your own
//   POST   /chat/<n>/praying  "I'm praying" on a prayer request (again to undo)
//
// No accounts: the device sends its group token (the same one it ticks days
// under) in x-b4l-who, and only a hash of it is stored, so no one can post as
// someone else or see who is who beyond the first name given.
import { sha256, type D1Database } from './account';

export interface ChatEnv {
  DB?: D1Database;
  FILES: { head(key: string): Promise<unknown> };
}

const TOKEN = /^[a-z0-9]{12,40}$/;
export const LONGEST = 1000;
const NAME = 30;
const KEEP = 500;
const FIRST = 80;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });

interface Row {
  n: number;
  who: string;
  name: string;
  text: string;
  prayer: number;
  at: number;
  praying: number;
  mine_praying: number;
}

export interface Message {
  n: number;
  name: string;
  text: string;
  prayer: boolean;
  at: number;
  mine: boolean;
  praying: number;
  iPray: boolean;
}

const clean = (s: unknown, most: number) =>
  typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, most) : '';

export async function groupChat(request: Request, id: string, rest: string, env: ChatEnv, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return json({ error: 'The group chat is not on yet.' }, 503);
  const token = request.headers.get('x-b4l-who') ?? '';
  if (!TOKEN.test(token)) return json({ error: 'Not found' }, 404);
  const who = (await sha256(`b4l chat ${token}`)).slice(0, 32);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;
  if (!(await env.FILES.head(`groups/${id}/plan.json`))) return json({ error: 'There is no plan at this link.' }, 404);

  if (!parts.length && method === 'GET') {
    const after = Math.max(0, Number(new URL(request.url).searchParams.get('after')) || 0);
    const select = `SELECT c.n, c.who, c.name, c.text, c.prayer, c.at,
      (SELECT count(*) FROM group_chat_praying p WHERE p.n = c.n) AS praying,
      (SELECT count(*) FROM group_chat_praying p WHERE p.n = c.n AND p.who = ?) AS mine_praying
      FROM group_chat c WHERE c.grp = ?`;
    const rows = after
      ? (await db.prepare(`${select} AND c.n > ? ORDER BY c.n LIMIT 200`).bind(who, id, after).all<Row>()).results
      : (await db.prepare(`${select} ORDER BY c.n DESC LIMIT ?`).bind(who, id, FIRST).all<Row>()).results.reverse();
    const messages: Message[] = rows.map((r) => ({ n: r.n, name: r.name, text: r.text, prayer: !!r.prayer, at: r.at, mine: r.who === who, praying: r.praying, iPray: !!r.mine_praying }));
    return json({ messages });
  }

  if (!parts.length && method === 'POST') {
    const body = (await request.json().catch(() => null)) as { name?: unknown; text?: unknown; prayer?: unknown } | null;
    const name = clean(body?.name, NAME).replace(/[<>\n]/g, '');
    const text = clean(body?.text, LONGEST);
    if (!name) return json({ error: 'Give the group your first name to talk.' }, 400);
    if (!text) return json({ error: 'Write something first.' }, 400);
    const prayer = body?.prayer === true ? 1 : 0;
    const row = await db
      .prepare('INSERT INTO group_chat (grp, who, name, text, prayer, at) VALUES (?, ?, ?, ?, ?, ?) RETURNING n')
      .bind(id, who, name, text, prayer, now)
      .first<{ n: number }>();
    await db
      .prepare('DELETE FROM group_chat WHERE grp = ? AND n <= (SELECT n FROM group_chat WHERE grp = ? ORDER BY n DESC LIMIT 1 OFFSET ?)')
      .bind(id, id, KEEP)
      .run();
    const message: Message = { n: row!.n, name, text, prayer: !!prayer, at: now, mine: true, praying: 0, iPray: false };
    return json({ message }, 201);
  }

  const n = Number(parts[0]);
  if (!Number.isInteger(n) || n < 1) return json({ error: 'Not found' }, 404);

  if (parts.length === 1 && method === 'DELETE') {
    const gone = (await db.prepare('DELETE FROM group_chat WHERE n = ? AND grp = ? AND who = ?').bind(n, id, who).run()) as { meta?: { changes?: number } };
    return gone.meta?.changes ? json({ ok: true }) : json({ error: 'Only the person who wrote this can take it back.' }, 403);
  }

  if (parts.length === 2 && parts[1] === 'praying' && method === 'POST') {
    const msg = await db.prepare('SELECT prayer FROM group_chat WHERE n = ? AND grp = ?').bind(n, id).first<{ prayer: number }>();
    if (!msg?.prayer) return json({ error: 'Not found' }, 404);
    const added = (await db.prepare('INSERT INTO group_chat_praying (n, who) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(n, who).run()) as { meta?: { changes?: number } };
    if (!added.meta?.changes) await db.prepare('DELETE FROM group_chat_praying WHERE n = ? AND who = ?').bind(n, who).run();
    const count = await db.prepare('SELECT count(*) AS c FROM group_chat_praying WHERE n = ?').bind(n).first<{ c: number }>();
    return json({ praying: count?.c ?? 0, iPray: !!added.meta?.changes });
  }
  return json({ error: 'Not found' }, 404);
}
