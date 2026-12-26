// The locked backup of the rooms' private things (src/rooms/safe.ts), under
// /StudyBible/api/vault. It arrives locked with a code this server never sees,
// so nothing here can be read by anyone but its owner.
//
//   GET    /          -> { main: { at, size } | null, files: [name] }
//   POST   /<name>    "main", or a recording's own random name
//   GET    /<name>
//   DELETE /<name>    or DELETE / for all of it
import { currentSession, fail, json, overLimit, type D1Database } from './account';
import { deleteAll, type Env as FilesEnv } from './sync';

const NAME = /^(main|[a-f0-9]{24})$/;
const MAGIC = [0x42, 0x34, 0x4c, 0x31];
const EACH = 10_000_000;
/** A new copy goes up beside the one it replaces. */
const MOST = 130;
const at = (user: string) => `vault/${user}/`;
export const forgetVault = (files: FilesEnv['FILES'], user: string) => deleteAll({ FILES: files }, at(user));

export async function vaultApi(request: Request, rest: string, env: { DB?: D1Database; FILES?: FilesEnv['FILES'] }, now = Date.now()): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const method = request.method;
  if (method !== 'GET' && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in first.', 401);
  const [name, more] = rest.split('/').filter(Boolean);
  if (more || (name && !NAME.test(name))) return fail('Not found', 404);
  const base = at(session.user);

  if (method === 'GET' && !name) {
    const got = await files.list({ prefix: base, limit: 1000 });
    const main = got.objects.find((o) => o.key === `${base}main`);
    return json({ main: main ? { at: main.uploaded.getTime(), size: got.objects.reduce((n, o) => n + o.size, 0) } : null, files: got.objects.map((o) => o.key.slice(base.length)).filter((n) => n !== 'main') });
  }
  if (method === 'GET') {
    const o = await files.get(base + name);
    if (!o) return fail('Not found', 404);
    return new Response(await o.arrayBuffer(), { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'private, no-store' } });
  }
  if (await overLimit(db, 'vault', request, now, session.user)) return fail('Too many tries. Wait an hour and try again.', 429);
  if (method === 'DELETE') {
    if (name) await files.delete(base + name);
    else await deleteAll({ FILES: files }, base);
    return json({ ok: true });
  }
  if (method !== 'POST' || !name) return fail('Not found', 404);
  if (Number(request.headers.get('content-length') ?? 0) > EACH) return fail('That is too big to keep.', 413);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.length > EACH) return fail('That is too big to keep.', 413);
  if (body.length < 48 || !MAGIC.every((m, i) => body[i] === m)) return fail('That did not work. Try again.', 400);
  if (name !== 'main' && (await files.list({ prefix: base, limit: 1000 })).objects.length >= MOST) return fail('That is too big to keep.', 413);
  await files.put(base + name, body);
  return json({ ok: true });
}
