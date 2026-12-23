// A story read aloud by someone far away, for one child, under
// /StudyBible/api/tales. A parent makes a link; whoever has it records in the
// browser, without an account; the parent's device fetches the recording and
// keeps it. Here it waits at most 30 days (notes/ROOMS.md).
//
//   POST   /                    a new link: {child, story} -> {id, own}
//   GET    /<id>                what to read, for whom
//   POST   /<id>?by=&story=     a recording
//   GET    /<id>/tapes?own=     the recordings waiting
//   GET    /<id>/<n>?own=       one of them
//   DELETE /<id>/<n>?own=       fetched, so it need not wait
//   DELETE /<id>?own=           the link and all of it
import { fail, json, overLimit, sha256, type D1Database } from './account';
import type { MediaFiles } from './media';

export interface TalesEnv {
  DB?: D1Database;
  FILES?: MediaFiles;
}
const DAY = 86_400_000;
export const WAITS = 30 * DAY;
/** Twenty minutes of speech is about 7 MB. */
const BYTES = 15_000_000;
const MOST = 12;
const ID = /^[a-z0-9]{16}$/;
const OWN = /^[a-z0-9]{24}$/;
const STORY = /^\d{2}$/;
const newId = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');
const line = (v: unknown, most: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');
const at = (id: string, n: string) => `tales/${id}/${n}`;

/** The kind of recording the first bytes show, or null. */
export function soundOf(b: Uint8Array): string | null {
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (String.fromCharCode(...b.slice(4, 8)) === 'ftyp') return 'audio/mp4';
  return null;
}

interface Tale {
  id: string;
  user: string;
  data: string;
  until: number;
}

export async function talesApi(request: Request, rest: string, env: TalesEnv, now = Date.now()): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const [id, part] = rest.split('/').filter(Boolean);
  const method = request.method;
  const asked = new URL(request.url).searchParams;
  if (method !== 'GET' && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  if (await overLimit(db, method === 'GET' ? 'taleLook' : 'tale', request, now)) return fail('Too many tries. Wait an hour and try again.', 429);

  if (!id) {
    if (method !== 'POST') return fail('Not found', 404);
    const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const child = line(b?.child, 30);
    const story = typeof b?.story === 'string' && STORY.test(b.story) ? b.story : null;
    if (!child) return fail('Fill in the missing parts first.', 400);
    const made = { id: newId(16), own: newId(24) };
    await db
      .prepare("INSERT INTO things (id, kind, convo, user, data, at, until) VALUES (?, 'tale', NULL, ?, ?, ?, ?)")
      .bind(made.id, `t.${(await sha256(made.own)).slice(0, 30)}`, JSON.stringify({ child, story }), now, now + WAITS)
      .run();
    return json(made);
  }

  if (!ID.test(id)) return fail('Not found', 404);
  const tale = await db.prepare("SELECT id, user, data, until FROM things WHERE id = ? AND kind = 'tale'").bind(id).first<Tale>();
  if (!tale || tale.until < now) return fail('This link has run out. Ask for a new one.', 404);
  const own = asked.get('own') ?? '';
  const mine = OWN.test(own) && tale.user === `t.${(await sha256(own)).slice(0, 30)}`;

  if (!part && method === 'GET') return json({ ...JSON.parse(tale.data), until: tale.until });

  if (!part && method === 'POST') {
    const count = await db.prepare('SELECT count(*) AS n FROM thing_marks WHERE thing = ?').bind(id).first<{ n: number }>();
    if ((count?.n ?? 0) >= MOST) return fail('This link is full. Ask for a new one.', 400);
    if (Number(request.headers.get('content-length') ?? 0) > BYTES) return fail('That recording is too long. Try a shorter one.', 413);
    const sound = await request.arrayBuffer();
    if (sound.byteLength > BYTES) return fail('That recording is too long. Try a shorter one.', 413);
    const type = soundOf(new Uint8Array(sound, 0, Math.min(16, sound.byteLength)));
    if (!type) return fail('That recording did not arrive whole. Try again.', 400);
    const story = asked.get('story') ?? '';
    if (!STORY.test(story)) return fail('Fill in the missing parts first.', 400);
    const n = newId(8);
    await files.put(at(id, n), sound, { httpMetadata: { contentType: type } });
    await db
      .prepare('INSERT INTO thing_marks (thing, user, slot, data, at) VALUES (?, ?, ?, ?, ?)')
      .bind(id, `r.${n}`, n, JSON.stringify({ by: line(asked.get('by'), 40) || 'Someone who loves you', story }), now)
      .run();
    return json({ ok: true });
  }

  // From here on, only for the one who made the link.
  if (!mine) return fail('Not found', 404);
  if (!part && method === 'DELETE') {
    await forget(db, files, id);
    return json({ ok: true });
  }
  if (part === 'tapes' && method === 'GET') {
    const rows = (await db.prepare('SELECT slot, data, at FROM thing_marks WHERE thing = ? ORDER BY at').bind(id).all<{ slot: string; data: string; at: number }>()).results;
    return json({ tapes: rows.map((r) => ({ n: r.slot, at: r.at, ...JSON.parse(r.data) })) });
  }
  if (!/^[a-z0-9]{8}$/.test(part ?? '')) return fail('Not found', 404);
  if (method === 'GET') {
    const file = await files.get(at(id, part));
    if (!file) return fail('Not found', 404);
    return new Response(file.body, {
      headers: { 'content-type': file.httpMetadata?.contentType ?? 'audio/webm', 'content-length': String(file.size), 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" },
    });
  }
  if (method === 'DELETE') {
    await files.delete(at(id, part));
    await db.prepare('DELETE FROM thing_marks WHERE thing = ? AND slot = ?').bind(id, part).run();
    return json({ ok: true });
  }
  return fail('Not found', 404);
}

async function forget(db: D1Database, files: MediaFiles, id: string) {
  const kept = await files.list({ prefix: `tales/${id}/` });
  if (kept.objects.length) await files.delete(kept.objects.map((o) => o.key));
  await db.batch([db.prepare('DELETE FROM thing_marks WHERE thing = ?').bind(id), db.prepare("DELETE FROM things WHERE id = ? AND kind = 'tale'").bind(id)]);
}

/** Once a day: links that ran out, with what still waited in them. */
export async function tidyTales(db: D1Database, files: MediaFiles, now = Date.now()) {
  const old = (await db.prepare("SELECT id FROM things WHERE kind = 'tale' AND until < ? LIMIT 200").bind(now).all<{ id: string }>()).results;
  for (const { id } of old) await forget(db, files, id);
}
