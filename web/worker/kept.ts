// What the voices on verses (said.ts) and the sermon pages (pulpit.ts) share:
// each recording is one file in R2, <folder>/<id>, and goes when its row does.
import type { D1Database } from './account';
import type { MediaFiles } from './media';
import { soundOf } from './tales';

/** Once a day: recordings whose row is gone, whichever way it went. */
export async function tidyKept(db: D1Database, files: MediaFiles, folder: 'said' | 'talks', now = Date.now()) {
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const got = await files.list({ prefix: `${folder}/`, cursor, limit: 500 });
    const old = got.objects.filter((o) => o.uploaded.getTime() < now - 3_600_000).map((o) => o.key);
    for (let i = 0; i < old.length; i += 80) {
      const some = old.slice(i, i + 80);
      const rows = await db.prepare(`SELECT id FROM things WHERE id IN (${some.map(() => '?').join(',')})`).bind(...some.map((k) => k.slice(folder.length + 1))).all<{ id: string }>();
      const kept = new Set(rows.results.map((r) => `${folder}/${r.id}`));
      const gone = some.filter((k) => !kept.has(k));
      if (gone.length) await files.delete(gone);
    }
    if (!got.truncated) return;
    cursor = got.cursor;
  }
}

/** As soundOf, and an MP3 too, which is what most churches already have. */
const kindOf = (b: Uint8Array) => soundOf(b) ?? (String.fromCharCode(b[0], b[1], b[2]) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2) ? 'audio/mpeg' : null);

/** The recording sent, kept under [key]; an error text when it is not one. Streamed, as an hour of speech is large. */
export async function takeSound(request: Request, files: MediaFiles, key: string, most: number, picture = false): Promise<string | null> {
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > most) return 'That recording is too long. Try a shorter one.';
  if (!request.body) return 'That recording did not arrive whole. Try again.';
  // R2 takes a stream only when its length is known.
  const body = length ? request.body : await request.arrayBuffer();
  if (body instanceof ArrayBuffer && body.byteLength > most) return 'That recording is too long. Try a shorter one.';
  const asked = (request.headers.get('content-type') ?? '').split(';')[0].trim();
  const type = picture ? 'image/jpeg' : asked === 'audio/mp4' || asked === 'audio/mpeg' ? asked : 'audio/webm';
  await files.put(key, body, { httpMetadata: { contentType: type } });
  const start = await files.get(key, { range: { offset: 0, length: 16 } });
  const head = start?.body ? new Uint8Array(await new Response(start.body).arrayBuffer()) : null;
  const is = !head ? null : picture ? (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff ? 'image/jpeg' : null) : kindOf(head);
  if (is === type) return null;
  await files.delete(key);
  return 'That recording did not arrive whole. Try again.';
}
