// The public gallery of studies, under /StudyBible/api/public.
//
//   GET    /public?q=&sort=new|popular&from=0   the listed studies, 30 at a time
//   POST   /public/<id>          list a study shared by link (Bearer: its edit key)
//   DELETE /public/<id>          take it off (its edit key, or a signed-in admin)
//   POST   /public/<id>/follow   counted once per address
//   POST   /public/<id>/report   counted once per address; three hide it
//
// Only studies are listed. The study itself stays at its share link, so a
// change made there shows here on the next publish.
import { sha256, currentSession, type D1Database } from './account';
import { isAdmin, type AccessEnv } from './siege/access';
import type { ShareObject } from './shares';

export interface PublicEnv extends AccessEnv {
  DB?: D1Database;
  FILES?: { get(key: string): Promise<ShareObject | null> };
}

const SHARE_ID = /^[a-z0-9]{10}$/;
export const HIDE_AFTER = 3;
const PAGE = 30;
const json = (body: unknown, status = 200, cache = 'private, no-store') => Response.json(body, { status, headers: { 'cache-control': cache } });

interface Row {
  id: string;
  title: string;
  intro: string;
  steps: number;
  books: string;
  published: number;
  follows: number;
}

/** What the gallery shows of a study's share body: its intro, steps and books. */
export function summary(body: unknown): { intro: string; steps: number; books: string } | null {
  const b = body as { v?: unknown; intro?: unknown; steps?: unknown } | null;
  if (!b || b.v !== 1 || !Array.isArray(b.steps) || !b.steps.length) return null;
  const books: string[] = [];
  for (const s of b.steps) if (Array.isArray(s) && typeof s[0] === 'string' && !books.includes(s[0])) books.push(s[0]);
  return { intro: typeof b.intro === 'string' ? b.intro.trim().slice(0, 300) : '', steps: b.steps.length, books: books.slice(0, 12).join(' ') };
}

async function ownsShare(request: Request, o: ShareObject): Promise<boolean> {
  const key = /^Bearer ([A-Za-z0-9_-]{32})$/.exec(request.headers.get('authorization') ?? '')?.[1];
  return !!key && (await sha256(key)) === o.customMetadata?.edit;
}

async function adminHere(db: D1Database, env: PublicEnv, request: Request, now: number): Promise<boolean> {
  try {
    const s = await currentSession(db, request, now);
    return await isAdmin(db, env, s?.user ?? null);
  } catch {
    return false;
  }
}

const who = async (request: Request) => (await sha256(`b4l public ${request.headers.get('cf-connecting-ip') ?? 'unknown'}`)).slice(0, 24);

export async function publicStudies(request: Request, rest: string, env: PublicEnv, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db || !env.FILES) return json({ error: 'The gallery is not on yet.' }, 503);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;

  if (!parts.length && method === 'GET') {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 80);
    const from = Math.max(0, Math.min(10_000, Number(url.searchParams.get('from')) || 0));
    const order = url.searchParams.get('sort') === 'popular' ? 'follows DESC, published DESC' : 'published DESC';
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const rows = (
      await db
        .prepare(
          `SELECT id, title, intro, steps, books, published, follows FROM public_studies WHERE reports < ? ${q ? "AND (lower(title) LIKE ? ESCAPE '\\' OR lower(intro) LIKE ? ESCAPE '\\' OR lower(books) LIKE ? ESCAPE '\\')" : ''} ORDER BY ${order} LIMIT ? OFFSET ?`,
        )
        .bind(...(q ? [HIDE_AFTER, like, like, like, PAGE + 1, from] : [HIDE_AFTER, PAGE + 1, from]))
        .all<Row>()
    ).results;
    return json({ studies: rows.slice(0, PAGE), more: rows.length > PAGE }, 200, 'public, max-age=60');
  }

  const id = parts[0];
  if (!id || !SHARE_ID.test(id)) return json({ error: 'Not found' }, 404);

  if (parts.length === 1 && method === 'POST') {
    const o = await env.FILES.get(`shares/${id}.json`);
    if (!o) return json({ error: 'There is nothing shared at this link.' }, 404);
    if (!(await ownsShare(request, o))) return json({ error: 'Only the person who shared this can publish it.' }, 403);
    const s = JSON.parse(await o.text()) as { kind: string; title: string; body: unknown };
    if (s.kind !== 'study') return json({ error: 'Only studies can go in the gallery.' }, 400);
    const sum = summary(s.body);
    if (!sum) return json({ error: 'This study has no steps yet.' }, 400);
    await db
      .prepare(
        'INSERT INTO public_studies (id, title, intro, steps, books, published, changed) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET title = excluded.title, intro = excluded.intro, steps = excluded.steps, books = excluded.books, changed = excluded.changed',
      )
      .bind(id, s.title.slice(0, 120), sum.intro, sum.steps, sum.books, now, now)
      .run();
    return json({ ok: true });
  }

  if (parts.length === 1 && method === 'DELETE') {
    const o = await env.FILES.get(`shares/${id}.json`);
    const mine = o ? await ownsShare(request, o) : false;
    if (!mine && !(await adminHere(db, env, request, now))) return json({ error: 'Only the person who shared this can take it off.' }, 403);
    await db.prepare('DELETE FROM public_studies WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  if (parts.length === 2 && method === 'POST' && (parts[1] === 'follow' || parts[1] === 'report')) {
    const listed = await db.prepare('SELECT 1 AS y FROM public_studies WHERE id = ?').bind(id).first<{ y: number }>();
    if (!listed) return json({ error: 'Not found' }, 404);
    const added = (await db.prepare('INSERT INTO public_marks (id, what, who) VALUES (?, ?, ?) ON CONFLICT DO NOTHING').bind(id, parts[1], await who(request)).run()) as { meta?: { changes?: number } };
    if (added.meta?.changes) {
      const column = parts[1] === 'follow' ? 'follows' : 'reports';
      await db.prepare(`UPDATE public_studies SET ${column} = ${column} + 1 WHERE id = ?`).bind(id).run();
    }
    return json({ ok: true });
  }
  return json({ error: 'Not found' }, 404);
}
