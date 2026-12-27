// The smaller helps of Siege (worker/siege/more.ts).
import { describe, expect, it } from 'vitest';
import { HELPS, readParts } from '../worker/siege/more';
import type { Book } from '../worker/siege/tools';

const books = [{ id: 43, code: 'JHN', name: 'John', chapters: 21 }] as unknown as Book[];
describe('Siege’s smaller helps', () => {
  it('every help asks for the marks it needs, and none is too short to be read', () => {
    for (const [name, h] of Object.entries(HELPS)) {
      const ask = h.ask('words', 'about', 'English').join('\n');
      for (const k of h.marks) { expect(ask, `${name} ${k}`).toContain(k); expect(k.length, k).toBeGreaterThan(2); }
      for (const k of h.need) expect(h.marks).toContain(k);
    }
  });
  it('reads the marked lines, and only passages that can exist', () => {
    const raw = '**ASKED:** Why me?\nSAY: You are not alone in asking.\nREAD: Start here | [[JHN.3.16-17]] [[JHN.99.1]]\nNOISE: x\nPRAY: Lord, help.';
    expect(readParts(raw, HELPS.mail, books)).toEqual([
      { k: 'ASKED', t: 'Why me?', refs: [] }, { k: 'SAY', t: 'You are not alone in asking.', refs: [] },
      { k: 'READ', t: 'Start here', refs: ['JHN.3.16-17'] }, { k: 'PRAY', t: 'Lord, help.', refs: [] },
    ]);
    expect(readParts('SAY: only this', HELPS.mail, books)).toBeNull();
  });
  it('reads passages written the way people write them', () => {
    const raw = 'ASKED: In John 3:16 Jesus speaks to one man.\nSAY: He came for you. John 3:17\nREAD: Start here | [[John 3:16-17]]\nPRAY: Lord, help.';
    expect(readParts(raw, HELPS.mail, books)!.slice(0, 3)).toEqual([
      { k: 'ASKED', t: 'In John 3:16 Jesus speaks to one man.', refs: ['JHN.3.16'] }, { k: 'SAY', t: 'He came for you.', refs: ['JHN.3.17'] },
      { k: 'READ', t: 'Start here', refs: ['JHN.3.16-17'] },
    ]);
  });
});

it('secret good: a draw nobody can look into, the maker neither', async () => {
  const { sheetsApi } = await import('../worker/sheets');
  const { fakeD1 } = await import('./d1');
  const db = fakeD1();
  const ask = async (path: string, body: unknown) => (await (await sheetsApi(new Request('https://x/', { method: 'POST', headers: { 'x-b4l': '1', 'cf-connecting-ip': '1' }, body: JSON.stringify(body) }), path, { DB: db } as never)).json()) as any;
  const made = await ask('', { kind: 'good', title: 'Tuesday', about: {} });
  const keys: string[] = [];
  for (const name of ['Ann', 'Bo', 'Cy', 'Di']) keys.push((await ask(`/${made.id}/line`, { data: { name, got: 'x' } })).me);
  await ask(`/${made.id}/draw`, { key: made.key });
  const seen = (await ask(`/${made.id}`, { key: made.key, me: keys[1] })).lines;
  expect(seen.filter((l: any) => l.got)).toHaveLength(1);
  const got = await Promise.all(keys.map(async (k) => (await ask(`/${made.id}`, { me: k })).lines.find((l: any) => l.me)));
  expect(got.map((l) => l.got).sort()).toEqual(['Ann', 'Bo', 'Cy', 'Di']);
  expect(got.every((l) => l.got !== l.name)).toBe(true);
  await ask(`/${made.id}/line`, { me: keys[0], data: { name: 'Ann', did: 'Coffee' } });
  expect((await ask(`/${made.id}`, { me: keys[0] })).lines[0]).toMatchObject({ did: 'Coffee', got: got[0].got });
  expect((await ask(`/${made.id}`, { key: made.key })).lines[0].did).toBeUndefined();
  await ask(`/${made.id}/change`, { key: made.key, title: 'Tuesday', about: { open: '1' } });
  expect((await ask(`/${made.id}`, {})).lines.every((l: any) => l.got)).toBe(true);
});
