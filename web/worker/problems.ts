// "Something's wrong": problem reports from the app and the website, under
// /StudyBible/api/problems (notes/BESIDE.md). Anyone can send one; only an
// admin (siege/access.ts) can read them, on public/admin.html.
//
//   POST /                    { app, version, page, phone, words, errors, shot }
//   GET  /                    admin: open problems, repeats together, most reported first
//   POST /done                admin: { sig } this one is dealt with
//   GET  /shot/<id>           admin: the picture
//   GET  /messages            admin: reported messages
//   POST /messages/<id>       admin: { remove } take the message away too, or only close the report
import { currentSession, fail, json, overLimit, sha256, type D1Database } from './account';
import { REPORTED, type OpenEnv } from './open';
import { isAdmin, type AccessEnv } from './siege/access';

export interface ProblemsEnv extends AccessEnv {
  DB?: D1Database;
  OPEN?: OpenEnv['OPEN'];
  FILES?: {
    put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream | null } | null>;
    delete(key: string | string[]): Promise<void>;
  };
}

const DAY = 86_400_000;
/** From one device in a day. */
export const A_DAY = 10;
const SHOT_BYTES = 1_500_000;
const KEEP = 180 * DAY;
const shotAt = (id: string) => `reports/${id}.jpg`;

const text = (v: unknown, most: number) =>
  typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, ' ').trim().slice(0, most) : '';

/** Repeats of one problem get the same mark: the page's kind and its newest error, without numbers or names of things. */
export function sigOf(page: string, errors: string[]): string {
  const kind = page.replace(/^\/?(StudyBible\/)?/, '').split(/[/?#]/)[0] || 'today';
  const error = (errors.at(-1) ?? '').split('\n')[0].replace(/https?:\S+/g, '').replace(/(["'“‘]).*?["'”’]/g, '…').replace(/\d+/g, '#').trim().slice(0, 160);
  return error ? `${kind} | ${error}` : kind;
}

interface Problem { id: string; sig: string; device: string; app: string; version: string; page: string; phone: string; words: string; errors: string; shot: number; at: number }

/** Repeats together: the one most devices met on top, then the newest. */
export function grouped(rows: Problem[]) {
  const by = new Map<string, Problem[]>();
  for (const r of rows) by.set(r.sig, [...(by.get(r.sig) ?? []), r]);
  return [...by]
    .map(([sig, all]) => ({
      sig,
      count: all.length,
      devices: new Set(all.map((r) => r.device)).size,
      last: Math.max(...all.map((r) => r.at)),
      versions: [...new Set(all.map((r) => `${r.app} ${r.version}`))].slice(0, 6),
      latest: all.slice(0, 5).map((r) => ({ id: r.id, app: r.app, version: r.version, page: r.page, phone: r.phone, words: r.words, errors: JSON.parse(r.errors) as string[], shot: !!r.shot, at: r.at })),
    }))
    .sort((a, b) => b.devices - a.devices || b.count - a.count || b.last - a.last);
}

export async function problemsApi(request: Request, rest: string, env: ProblemsEnv, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('This is not on yet.', 503);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);

  if (!parts.length && method === 'POST') {
    if (Number(request.headers.get('content-length') ?? 0) > SHOT_BYTES * 1.4 + 40_000) return fail('That picture is too big. Send it without the picture.', 413);
    const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const page = text(b?.page, 120);
    if (!b || typeof b !== 'object' || !page) return fail('That did not work. Try again.', 400);
    if (await overLimit(db, 'problem', request, now)) return fail('Thank you. That is all we can take from here today.', 429);
    const device = (await sha256(`b4l problem ${text(request.headers.get('x-b4l-who'), 60) || request.headers.get('cf-connecting-ip') || 'unknown'}`)).slice(0, 24);
    const sent = await db.prepare('SELECT count(*) AS n FROM problems WHERE device = ? AND at > ?').bind(device, now - DAY).first<{ n: number }>();
    if ((sent?.n ?? 0) >= A_DAY) return fail('Thank you. That is all we can take from here today.', 429);
    const errors = (Array.isArray(b.errors) ? b.errors : []).slice(-5).map((e) => text(e, 600)).filter(Boolean);
    let shot: Uint8Array<ArrayBuffer> | null = null;
    if (typeof b.shot === 'string' && b.shot && env.FILES) {
      try {
        shot = Uint8Array.from(atob(b.shot), (c) => c.charCodeAt(0));
      } catch {
        shot = null;
      }
      // JPEG or PNG only.
      if (shot && !((shot[0] === 0xff && shot[1] === 0xd8) || (shot[0] === 0x89 && shot[1] === 0x50))) shot = null;
      if (shot && shot.length > SHOT_BYTES) return fail('That picture is too big. Send it without the picture.', 413);
    }
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => (x % 36).toString(36)).join('');
    if (shot) await env.FILES!.put(shotAt(id), shot.buffer, { httpMetadata: { contentType: shot[0] === 0xff ? 'image/jpeg' : 'image/png' } });
    await db
      .prepare('INSERT INTO problems (id, sig, device, app, version, page, phone, words, errors, shot, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, sigOf(page, errors), device, b.app === 'app' ? 'app' : 'web', text(b.version, 40), page, text(b.phone, 200), text(b.words, 1000), JSON.stringify(errors), shot ? 1 : 0, now)
      .run();
    return json({ ok: true }, 201);
  }

  const session = await currentSession(db, request, now);
  if (!session || !(await isAdmin(db, env, session.user))) return fail('Not allowed.', 403);

  if (!parts.length && method === 'GET') {
    const rows = await db.prepare('SELECT * FROM problems WHERE done IS NULL ORDER BY at DESC LIMIT 1000').bind().all<Problem>();
    return json({ problems: grouped(rows.results).slice(0, 100) });
  }
  if (parts[0] === 'done' && method === 'POST') {
    const b = (await request.json().catch(() => null)) as { sig?: unknown } | null;
    if (typeof b?.sig !== 'string') return fail('That did not work. Try again.', 400);
    await db.prepare('UPDATE problems SET done = ? WHERE sig = ? AND done IS NULL').bind(now, b.sig).run();
    return json({ ok: true });
  }
  if (parts[0] === 'shot' && /^[a-z0-9]{12}$/.test(parts[1] ?? '') && method === 'GET') {
    const file = await env.FILES?.get(shotAt(parts[1]));
    if (!file) return fail('Not found', 404);
    return new Response(file.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } });
  }
  if (parts[0] === 'messages' && parts.length === 1 && method === 'GET') {
    const rows = await db
      .prepare(
        `SELECT r.id, r.text, r.reason, r.at, r.n, a.name AS author, w.name AS reporter, c.kind, c.title,
          (EXISTS (SELECT 1 FROM convo_messages m WHERE m.n = r.n AND m.convo = r.convo) OR EXISTS (SELECT 1 FROM open_posts o WHERE o.n = r.n AND r.convo = 'open:' || o.room)) AS there, r.convo
         FROM reports r LEFT JOIN users a ON a.id = r.author LEFT JOIN users w ON w.id = r.reporter LEFT JOIN convos c ON c.id = r.convo
         WHERE r.done IS NULL ORDER BY r.at DESC LIMIT 200`,
      )
      .bind()
      .all<{ id: number; text: string; reason: string; at: number; n: number; author: string | null; reporter: string | null; kind: string | null; title: string | null; there: number; convo: string }>();
    return json({ reports: rows.results.map(({ convo, ...r }) => ({ ...r, ...(convo.startsWith(REPORTED) ? { kind: 'open', title: convo.slice(REPORTED.length) } : {}), there: !!r.there })) });
  }
  if (parts[0] === 'messages' && /^\d+$/.test(parts[1] ?? '') && method === 'POST') {
    const b = (await request.json().catch(() => null)) as { remove?: unknown } | null;
    const r = await db.prepare('SELECT convo, n FROM reports WHERE id = ?').bind(Number(parts[1])).first<{ convo: string; n: number }>();
    if (!r) return fail('Not found', 404);
    // The daily tidying takes its picture or sound out of the files.
    if (b?.remove === true) await db.prepare('DELETE FROM convo_messages WHERE n = ? AND convo = ?').bind(r.n, r.convo).run();
    // In an open room, one the owner lets stand is shown again, whoever hid it.
    const open = r.convo.startsWith(REPORTED);
    if (open) await db.prepare(b?.remove === true ? 'DELETE FROM open_posts WHERE n = ?' : 'UPDATE open_posts SET hidden = 0 WHERE n = ?').bind(r.n).run();
    if (open && b?.remove === true && env.OPEN) await env.OPEN.get(env.OPEN.idFromName(r.convo.slice(REPORTED.length))).fetch(new Request('https://open/tell', { method: 'POST', body: JSON.stringify({ t: 'gone', n: r.n }) })).catch(() => {});
    await db.prepare('UPDATE reports SET done = ? WHERE convo = ? AND n = ? AND (id = ? OR ? = 1)').bind(now, r.convo, r.n, Number(parts[1]), b?.remove === true || open ? 1 : 0).run();
    return json({ ok: true });
  }
  return fail('Not found', 404);
}

/** Once a day: reports older than half a year go, with their pictures. */
export async function tidyProblems(db: D1Database, files: ProblemsEnv['FILES'], now: number) {
  const old = (await db.prepare('SELECT id, shot FROM problems WHERE at < ? LIMIT 200').bind(now - KEEP).all<{ id: string; shot: number }>()).results;
  if (!old.length) return;
  const shots = old.filter((r) => r.shot).map((r) => shotAt(r.id));
  if (shots.length) await files?.delete(shots);
  for (let i = 0; i < old.length; i += 80) {
    const some = old.slice(i, i + 80);
    await db.prepare(`DELETE FROM problems WHERE id IN (${some.map(() => '?').join(',')})`).bind(...some.map((r) => r.id)).run();
  }
}
