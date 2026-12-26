import { expect, it } from 'vitest';
import { giveApi, tidyGive } from '../worker/giveback';
import { fakeD1 } from './d1';

const files = () => {
  const kept = new Map<string, ArrayBuffer>();
  return { kept, put: async (k: string, v: ArrayBuffer) => void kept.set(k, v), get: async (k: string) => (kept.has(k) ? { body: new Response(kept.get(k)).body, httpMetadata: { contentType: 'image/jpeg' } } : null), delete: async (k: string) => void kept.delete(k), list: async () => ({ objects: [...kept.keys()].filter((k) => k.startsWith('sentin/')).map((key) => ({ key, uploaded: new Date(0) })), truncated: false }) };
};
const ask = async (env: object, path: string, body?: unknown) => {
  const raw = body instanceof Uint8Array;
  const r = await giveApi(new Request('https://x/', body === undefined ? {} : { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: raw ? (body as Uint8Array<ArrayBuffer>) : JSON.stringify(body) }), path, env as never);
  return { status: r.status, data: (r.headers.get('content-type') ?? '').includes('json') ? ((await r.json()) as any) : null };
};
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);

it('shows a photograph only once the owner let it through, and its sender can take it back', async () => {
  const env = { DB: fakeD1(), FILES: files() };
  expect((await ask(env, '/sent/photo', { words: 'On the road' })).status).toBe(400);
  const { id, key } = (await ask(env, '/sent/photo', { words: 'On the road', name: 'Ray', adult: true })).data;
  expect((await ask(env, `/sent/${id}/file/${key}`, new Uint8Array([1, 2, 3]))).status).toBe(400);
  expect((await ask(env, `/sent/${id}/file/nope`, JPG)).status).toBe(404);
  expect((await ask(env, `/sent/${id}/file/${key}`, JPG)).status).toBe(200);
  expect((await ask(env, '/sent/photo')).data.all).toEqual([]);
  expect((await ask(env, `/sent/${id}/file`)).status).toBe(404);
  expect((await ask(env, `/sent/${id}/show`, {})).status).toBe(403);
  expect((await ask(env, '/waiting')).status).toBe(403);
  await env.DB.prepare('UPDATE sent_in SET state = 2').run();
  expect((await ask(env, '/sent/photo')).data.all[0].data).toEqual({ name: 'Ray', words: 'On the road' });
  expect((await ask(env, `/sent/${id}/file`)).status).toBe(200);
  expect((await ask(env, `/sent/${id}/drop`, { key: 'no' })).status).toBe(403);
  await ask(env, `/sent/${id}/drop`, { key });
  expect(env.FILES.kept.size).toBe(0);
});

it('keeps the books in the owner’s hands and asks for no gifts until it is said who holds them', async () => {
  const env = { DB: fakeD1(), FILES: files() };
  expect((await ask(env, '/entry', { day: '2027-01-02', way: 'in', cents: 500, what: 'A gift' })).status).toBe(403);
  expect((await ask(env, '/set', { open: true })).status).toBe(403);
  await env.DB.prepare("INSERT INTO books VALUES ('a', '2027-01-02', 'in', 5000, 'Gifts', 0, 0, 1), ('b', '2027-01-09', 'out', 3000, 'Bibles', 6, 0, 2)").run();
  expect((await ask(env, '/')).data).toMatchObject({ sum: { came: 5000, went: 3000, bibles: 6 }, gifts: null, entries: [{ id: 'b' }, { id: 'a' }] });
});

it('counts one vote for each device', async () => {
  const env = { DB: fakeD1(), FILES: files() };
  const who = 'a'.repeat(24);
  await ask(env, '/vote', { who, tongue: 'pt' });
  await ask(env, '/vote', { who, tongue: 'tl' });
  expect((await ask(env, '/vote', { who, tongue: 'es' })).status).toBe(400);
  expect((await ask(env, '/')).data.votes).toEqual({ tl: 1 });
  await tidyGive(env.DB as never, env.FILES as never);
});
