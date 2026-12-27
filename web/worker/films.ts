// The owner's long films (notes/FILMS.md), under /StudyBible/api/films. A film
// is hours long, so it comes in pieces that R2 puts together,
// and an upload that stops goes on where it was. Only an admin can
// send or delete one (public/upload.html); everyone can watch.
//
//   GET    /shown        { films: { <slot>: { size, at } } }, what there is to watch
//   GET    /             { films: { <slot>: { film, upload } } }
//   GET    /<slot>       the film, with ranges
//   POST   /<slot>/start { size, name } → { tag, part, have }: the same size goes on, another starts over
//   PUT    /<slot>/<tag>/<n>   piece n, from 1
//   POST   /<slot>/finish      { tag }
//   POST   /<slot>/drop        takes the film and any upload away
//
// In the bucket: films/<slot>.json says which film is kept, films/<slot>-<tag>.mp4
// is it, films/up/<slot>.json is an upload under way, and an empty file
// films/up/<slot>/<tag>/<n> stands for each piece that has come, with the name
// R2 gave the piece (its etag, which can be long) in its metadata.
import { currentSession, fail, json, random, type D1Database } from './account';
import { serveMedia, type MediaFiles } from './media';
import { isAdmin, type AccessEnv } from './siege/access';

const MB = 1024 * 1024;
/** Small pieces get through a slow connection; R2 takes none under 5 MB, and a long film would need too many. */
export const partFor = (size: number) => (size <= 1_000_000_000 ? 5 : 16) * MB;
const MOST = 20_000_000_000;
export const SLOTS = ['jesus-ja', 'jesus-en'];

interface Piece { partNumber: number; etag: string }
interface Upload { uploadPart(n: number, body: ReadableStream | ArrayBuffer): Promise<Piece>; complete(parts: Piece[]): Promise<{ size: number }>; abort(): Promise<void> }
interface FilmFiles extends Omit<MediaFiles, 'put' | 'list'> {
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<unknown>;
  list(options: { prefix: string; cursor?: string; include?: 'customMetadata'[] }): Promise<{ objects: { key: string; customMetadata?: Record<string, string> }[]; truncated: boolean; cursor?: string }>;
  createMultipartUpload(key: string, options?: { httpMetadata?: { contentType?: string } }): Promise<Upload & { uploadId: string }>;
  resumeMultipartUpload(key: string, id: string): Upload;
}
export interface FilmsEnv extends AccessEnv { DB?: D1Database; FILES?: FilmFiles }
interface Film { key: string; size: number; name: string; at: number }
interface Coming { tag: string; id: string; size: number; part: number; name: string; at: number }

const keyOf = (slot: string, tag: string) => `films/${slot}-${tag}.mp4`;
const upOf = (slot: string) => `films/up/${slot}.json`;
const pieces = (up: Coming) => Math.ceil(up.size / up.part);

async function read<T>(files: FilmFiles, key: string): Promise<T | null> {
  const got = await files.get(key);
  return got?.body ? ((await new Response(got.body).json()) as T) : null;
}
const write = (files: FilmFiles, key: string, value: unknown) => files.put(key, new TextEncoder().encode(JSON.stringify(value)).buffer as ArrayBuffer, { httpMetadata: { contentType: 'application/json' } });

async function marks(files: FilmFiles, slot: string, tag?: string): Promise<{ keys: string[]; have: Map<number, string> }> {
  const prefix = `films/up/${slot}/${tag ? `${tag}/` : ''}`;
  const keys: string[] = [];
  const have = new Map<number, string>();
  let cursor: string | undefined;
  do {
    const page = await files.list({ prefix, cursor, include: ['customMetadata'] });
    for (const { key, customMetadata } of page.objects) {
      keys.push(key);
      const n = Number(key.slice(key.lastIndexOf('/') + 1));
      if (n && customMetadata?.etag) have.set(n, customMetadata.etag);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return { keys, have };
}

async function forget(files: FilmFiles, slot: string) {
  const { keys } = await marks(files, slot);
  for (let i = 0; i < keys.length; i += 1000) await files.delete(keys.slice(i, i + 1000));
  await files.delete(upOf(slot));
}

/** Gives up an upload; one R2 has already let go is no trouble. */
async function giveUp(files: FilmFiles, slot: string, up: Coming | null) {
  if (up) await files.resumeMultipartUpload(keyOf(slot, up.tag), up.id).abort().catch(() => {});
  await forget(files, slot);
}

/** Only the owner gets this far, so what went wrong is said as it is. */
export async function filmsApi(request: Request, rest: string, env: FilmsEnv, now = Date.now()): Promise<Response> {
  try {
    return await films(request, rest, env, now);
  } catch (e) {
    return fail(`The website could not do that. ${String(e).slice(0, 200)}`, 500);
  }
}

async function films(request: Request, rest: string, env: FilmsEnv, now: number): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const [slot = '', a = '', b = ''] = rest.split('/').filter(Boolean);
  const read_ = request.method === 'GET' || request.method === 'HEAD';
  if (read_ && slot === 'shown') {
    const all = await Promise.all(SLOTS.map(async (s) => [s, await read<Film>(files, `films/${s}.json`)] as const));
    return json({ films: Object.fromEntries(all.filter(([, f]) => f).map(([s, f]) => [s, { size: f!.size, at: f!.at }])) }, 200, { 'cache-control': 'public, max-age=60' });
  }
  if (read_ && !a && SLOTS.includes(slot)) {
    const film = await read<Film>(files, `films/${slot}.json`);
    return film ? serveMedia(request, files as unknown as MediaFiles, film.key) : fail('Not found.', 404);
  }
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in first.', 401);
  if (!(await isAdmin(db, env, session.user))) return fail('Not allowed.', 403);

  if (read_ && !slot) {
    const all = await Promise.all(
      SLOTS.map(async (s) => {
        const [film, up] = await Promise.all([read<Film>(files, `films/${s}.json`), read<Coming>(files, upOf(s))]);
        const have = up ? (await marks(files, s, up.tag)).have.size : 0;
        return [s, { film: film && { size: film.size, name: film.name, at: film.at }, upload: up && { size: up.size, name: up.name, have, of: pieces(up) } }];
      }),
    );
    return json({ films: Object.fromEntries(all) });
  }
  if (!SLOTS.includes(slot)) return fail('Not found.', 404);
  if (request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const up = await read<Coming>(files, upOf(slot));

  if (request.method === 'PUT') {
    const n = Number(b);
    if (!up || up.tag !== a) return fail('This upload is over. Start it again.', 409);
    const last = pieces(up);
    if (!Number.isInteger(n) || n < 1 || n > last || !request.body) return fail('Not found.', 400);
    const size = n === last ? up.size - (last - 1) * up.part : up.part;
    if (Number(request.headers.get('content-length')) !== size) return fail('That piece is not whole.', 400);
    let piece: Piece;
    try {
      piece = await files.resumeMultipartUpload(keyOf(slot, up.tag), up.id).uploadPart(n, request.body);
    } catch (e) {
      // R2 lets an upload go after a week.
      if (/10024|NoSuchUpload|does not exist/i.test(String(e))) {
        await forget(files, slot);
        return fail('This upload is over. Start it again.', 409);
      }
      return fail(`The storage did not take that piece. ${String(e).slice(0, 200)}`, 503);
    }
    await files.put(`films/up/${slot}/${up.tag}/${n}`, new ArrayBuffer(0), { customMetadata: { etag: piece.etag } });
    return json({ ok: true });
  }
  if (request.method !== 'POST') return fail('Not found.', 404);
  const body = ((await request.json().catch(() => null)) ?? {}) as { size?: unknown; name?: unknown; tag?: unknown };

  if (a === 'start') {
    const size = Number(body.size);
    if (!Number.isInteger(size) || size < 1 || size > MOST) return fail('That film is too big. Send one under 20 GB.', 400);
    // The first uploads did not say their piece size; those start over.
    if (up?.part && up.size === size) return json({ tag: up.tag, part: up.part, have: [...(await marks(files, slot, up.tag)).have.keys()] });
    await giveUp(files, slot, up);
    const tag = random(9);
    const part = partFor(size);
    const made = await files.createMultipartUpload(keyOf(slot, tag), { httpMetadata: { contentType: 'video/mp4' } });
    await write(files, upOf(slot), { tag, id: made.uploadId, size, part, name: String(body.name ?? '').slice(0, 200), at: now } satisfies Coming);
    return json({ tag, part, have: [] });
  }
  if (a === 'finish') {
    if (!up || up.tag !== body.tag) return fail('This upload is over. Start it again.', 409);
    const { have } = await marks(files, slot, up.tag);
    if (have.size !== pieces(up)) return fail('Some pieces are still missing.', 409);
    const key = keyOf(slot, up.tag);
    // Put together already, when the answer to the first asking was lost.
    if (!(await files.head(key))) await files.resumeMultipartUpload(key, up.id).complete([...have].sort((x, y) => x[0] - y[0]).map(([partNumber, etag]) => ({ partNumber, etag })));
    const old = await read<Film>(files, `films/${slot}.json`);
    await write(files, `films/${slot}.json`, { key, size: up.size, name: up.name, at: now } satisfies Film);
    if (old && old.key !== key) await files.delete(old.key);
    await forget(files, slot);
    return json({ ok: true });
  }
  if (a === 'drop') {
    await giveUp(files, slot, up);
    const film = await read<Film>(files, `films/${slot}.json`);
    if (film) await files.delete([film.key, `films/${slot}.json`]);
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}
