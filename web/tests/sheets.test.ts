import { expect, it } from 'vitest';
import { sheetsApi, tidySheets, wanted } from '../worker/sheets';
import { fakeD1 } from './d1';

const ask = async (DB: unknown, path: string, body: unknown, now?: number) => {
  const r = await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB } as never, now);
  return { status: r.status, data: (await r.json()) as any };
};

it('a group order: each sees their own line, the maker sees all', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'crew', title: 'Black shirts', about: { item: 'Shirt', sizes: ['M', 'L'], evil: 'x' } })).data;
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', size: 'M', count: '1' } })).data;
  await ask(db, `/${made.id}/line`, { data: { name: 'Bo', size: 'L', count: '2' } });
  expect((await ask(db, `/${made.id}/line`, { data: { name: 'Cy' } })).status).toBe(400);
  const stranger = (await ask(db, `/${made.id}`, {})).data;
  expect(stranger).toMatchObject({ count: 2, lines: [], mine: false, about: { item: 'Shirt', sizes: ['M', 'L'] } });
  expect(stranger.about.evil).toBeUndefined();
  expect((await ask(db, `/${made.id}`, { me: ann.me })).data.lines).toEqual([{ n: 1, me: true, name: 'Ann', size: 'M', count: '1' }]);
  await ask(db, `/${made.id}/line`, { me: ann.me, data: { name: 'Ann', size: 'L', count: '3' } });
  const all = (await ask(db, `/${made.id}`, { key: made.key })).data;
  expect(all.lines.map((l: any) => [l.name, l.size, l.count])).toEqual([['Ann', 'L', '3'], ['Bo', 'L', '2']]);
});

it('only the maker changes or ends it, and it erases itself', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'crew', title: 'Shirts', about: {} })).data;
  expect((await ask(db, `/${made.id}/end`, { key: 'no' })).status).toBe(403);
  expect((await ask(db, `/${made.id}/unline`, {})).status).toBe(403);
  await tidySheets(db as never, Date.now() + 100 * 86_400_000);
  expect((await ask(db, `/${made.id}`, {})).status).toBe(200);
  await tidySheets(db as never, Date.now() + 130 * 86_400_000);
  expect((await ask(db, `/${made.id}`, {})).status).toBe(404);
  expect((await ask(db, '', { kind: 'nope', title: 'x' })).status).toBe(400);
});

it('counts how many are wanted', () => {
  expect(wanted(['Bread|2', 'Greeter'], 'Bread')).toBe(2);
  expect(wanted(['Bread|2', 'Greeter'], 'Greeter')).toBe(1);
  expect(wanted(['Bread|2'], 'Milk')).toBe(0);
});
