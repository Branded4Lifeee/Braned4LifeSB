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
  expect((await ask(db, `/${made.id}`, { me: ann.me })).data.lines).toMatchObject([{ n: 1, me: true, name: 'Ann', size: 'M', count: '1' }]);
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

it('serving: a job runs out, and can be handed on', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'serve', title: 'Sundays', about: { jobs: ['2027-01-03 Greeter', '2027-01-03 Kids|2'] } })).data;
  const ann = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', job: '2027-01-03 Greeter' } })).data;
  expect((await ask(db, `/${made.id}/line`, { data: { name: 'Bo', job: '2027-01-03 Greeter' } })).status).toBe(409);
  const two = (await ask(db, `/${made.id}/line`, { data: { name: 'Ann', job: '2027-01-03 Kids' } })).data;
  expect((await ask(db, `/${made.id}/take`, { n: 1, data: { name: 'Bo' } })).status).toBe(409);
  await ask(db, `/${made.id}/line`, { me: ann.me, n: 1, data: { name: 'Ann', job: '2027-01-03 Greeter', swap: '1' } });
  const bo = (await ask(db, `/${made.id}/take`, { n: 1, data: { name: 'Bo' } })).data;
  const seen = (await ask(db, `/${made.id}`, { me: [bo.me] })).data.lines;
  expect(seen.map((l: any) => [l.name, l.job, l.me, l.swap])).toEqual([['Bo', '2027-01-03 Greeter', true, undefined], ['Ann', '2027-01-03 Kids', false, undefined]]);
  expect((await ask(db, `/${made.id}`, { me: [ann.me, two.me] })).data.lines[0].me).toBe(false);
});

it('the prayer desk: only the maker reads the requests and gives them out', async () => {
  const db = fakeD1();
  const made = (await ask(db, '', { kind: 'desk', title: 'Prayer', about: {} })).data;
  const one = (await ask(db, `/${made.id}/line`, { data: { text: 'My brother', who: 'evil' } })).data;
  expect((await ask(db, `/${made.id}`, {})).data.lines).toEqual([]);
  expect((await ask(db, `/${made.id}/note`, { n: 1, data: { who: 'Lou' } })).status).toBe(403);
  await ask(db, `/${made.id}/note`, { key: made.key, n: 1, data: { who: 'Lou' } });
  expect((await ask(db, `/${made.id}`, { key: made.key })).data.lines[0]).toMatchObject({ text: 'My brother', who: 'Lou' });
  expect((await ask(db, `/${made.id}`, { me: one.me })).data.lines[0].who).toBeUndefined();
});
