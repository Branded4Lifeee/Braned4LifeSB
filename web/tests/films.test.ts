import { expect, it } from 'vitest';
import { sha256 } from '../worker/account';
import { filmsApi, partFor } from '../worker/films';
import { fakeD1 } from './d1';

function files() {
  const kept = new Map<string, Uint8Array>();
  const meta = new Map<string, Record<string, string> | undefined>();
  const ups = new Map<string, Map<number, Uint8Array>>();
  const up = (key: string, id: string) => ({
    uploadId: id,
    uploadPart: async (n: number, body: ReadableStream) => {
      if (!ups.has(id)) throw new Error('uploadPart: The specified multipart upload does not exist. (10024)');
      ups.get(id)!.set(n, new Uint8Array(await new Response(body).arrayBuffer()));
      return { partNumber: n, etag: `e/${n}`.padEnd(900, '=') };
    },
    complete: async (parts: { partNumber: number }[]) => {
      const all = new Uint8Array(await new Blob(parts.map((p) => ups.get(id)!.get(p.partNumber)! as Uint8Array<ArrayBuffer>)).arrayBuffer());
      kept.set(key, all);
      ups.delete(id);
      return { size: all.length };
    },
    abort: async () => void ups.delete(id),
  });
  let n = 0;
  return {
    kept,
    ups,
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length, httpMetadata: { contentType: 'video/mp4' } } : null),
    get: async (k: string, o?: { range?: { offset: number; length: number } }) => {
      const b = kept.get(k);
      return b ? { body: new Response((o?.range ? b.slice(o.range.offset, o.range.offset + o.range.length) : b) as Uint8Array<ArrayBuffer>).body, size: b.length } : null;
    },
    put: async (k: string, v: ArrayBuffer, o?: { customMetadata?: Record<string, string> }) => { kept.set(k, new Uint8Array(v)); meta.set(k, o?.customMetadata); },
    delete: async (k: string | string[]) => void [k].flat().forEach((x) => kept.delete(x)),
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, customMetadata: meta.get(key) })), truncated: false }),
    createMultipartUpload: async (key: string) => { ups.set(`u${++n}`, new Map()); return up(key, `u${n}`); },
    resumeMultipartUpload: up,
  };
}

it('takes a film in pieces, goes on after a stop, and only for the owner', async () => {
  const db = fakeD1();
  const env = { DB: db, FILES: files(), SIEGE_ADMINS: 'owner' };
  for (const id of ['owner', 'other']) {
    await db.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 0, 1, 1)').bind(id, id).run();
    await db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, \'\', 1, ?)').bind(id, await sha256(id.repeat(8)), id, Date.now()).run();
  }
  const ask = (path: string, init: RequestInit = {}, who = 'owner') =>
    filmsApi(new Request('https://x/', { ...init, headers: { authorization: `Bearer ${who.repeat(8)}`, 'x-b4l': '1', ...(init.headers as object) } }), path, env as never);
  const post = async (path: string, body: object) => (await ask(path, { method: 'POST', body: JSON.stringify(body) })).json() as Promise<any>;
  const PART = partFor(1);
  const film = new Uint8Array(PART + 5).fill(7);
  const piece = (tag: string, n: number) => {
    const body = film.slice((n - 1) * PART, n * PART);
    return ask(`/jesus-ja/${tag}/${n}`, { method: 'PUT', body, headers: { 'content-length': String(body.length) } });
  };

  expect((await ask('/', {}, 'other')).status).toBe(403);
  expect((await ask('/', { headers: { authorization: '' } })).status).toBe(401);
  const { tag } = await post('/jesus-ja/start', { size: film.length, name: 'a.mp4' });
  expect((await piece(tag, 2)).status).toBe(200);
  expect((await ask(`/jesus-ja/${tag}/1`, { method: 'PUT', body: 'x', headers: { 'content-length': '1' } })).status).toBe(400);
  expect((await post('/jesus-ja/finish', { tag })).error).toBeTruthy();
  expect(await post('/jesus-ja/start', { size: film.length })).toMatchObject({ tag, have: [2] });
  expect((await piece(tag, 1)).status).toBe(200);
  expect(await post('/jesus-ja/finish', { tag })).toEqual({ ok: true });
  expect(((await (await ask('/')).json()) as any).films['jesus-ja']).toMatchObject({ film: { size: film.length }, upload: null });
  expect([...env.FILES.kept.keys()].sort()).toEqual([`films/jesus-ja-${tag}.mp4`, 'films/jesus-ja.json']);
  const part = await ask('/jesus-ja', { headers: { range: 'bytes=-5' } });
  expect([part.status, part.headers.get('content-range')]).toEqual([206, `bytes ${PART}-${PART + 4}/${film.length}`]);
  // Everyone can watch; only the owner can change anything.
  expect((await ask('/jesus-ja', { headers: { authorization: '' } })).status).toBe(200);
  expect(((await (await ask('/shown', { headers: { authorization: '' } })).json()) as any).films).toEqual({ 'jesus-ja': { size: film.length, at: expect.any(Number) } });
  expect((await ask('/jesus-ja/drop', { method: 'POST', body: '{}' }, 'other')).status).toBe(403);

  // An upload the storage has let go starts over.
  const second = await post('/jesus-en/start', { size: 10 });
  env.FILES.ups.clear();
  expect((await ask(`/jesus-en/${second.tag}/1`, { method: 'PUT', body: '0123456789', headers: { 'content-length': '10' } })).status).toBe(409);
  expect((await post('/jesus-en/start', { size: 10 })).tag).not.toBe(second.tag);
  await post('/jesus-ja/drop', {});
  await post('/jesus-en/drop', {});
  expect(env.FILES.kept.size).toBe(0);
});
