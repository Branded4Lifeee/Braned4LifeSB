// Every day (notes/DAILY.md): what a session is made of, the memory house, the
// words around famous verses, and what the server says of a post or a retelling.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fakeD1 } from './d1';
import { siegeDb } from './siegedb';
import { siege } from '../worker/siege/index';
import { readVerdicts } from '../worker/siege/daily';
import { checkedShare } from '../worker/shares';
import { books as allBooks, type Book, type Db } from '../worker/siege/tools';
import samples from '../worker/siege/samples.json';
import around from '../src/lib/page/around.json';
import deeds from '../src/rooms/content/deeds.json';
import { setHost, typed, type Host } from '../src/rooms/host';
import { deedsFor } from '../src/rooms/deeds';
import { shareOut } from '../src/rooms/house';
import { build, breaths, FIRST, letters, long, wanted } from '../src/rooms/session';

const NAMES = [
  { id: 19, code: 'PSA', name: 'Psalms', section: '', chapters: 150 },
  { id: 43, code: 'JHN', name: 'John', section: '', chapters: 21 },
  { id: 45, code: 'ROM', name: 'Romans', section: '', chapters: 16 },
  { id: 62, code: '1JN', name: '1 John', section: '', chapters: 5 },
];
const host = (over: Partial<Host> = {}) =>
  setHost({
    state: null,
    books: NAMES,
    verses: async () => Array.from({ length: 30 }, (_, i) => ({ n: i + 1, text: `Verse ${i + 1} says something that is about twelve words long, more or less.` })),
    verse: async () => 'JHN 3:16',
    reading: async () => ({ plan: 'A plan', chapters: [{ book: 43, chapter: 3 }] }),
    due: async () => [{ book: 45, chapter: 8, verse: 28 }],
    praying: async () => ['For rain'],
    ...over,
  } as Host);

describe('Start my day', () => {
  it('fills the time and no more', async () => {
    await host();
    for (const minutes of [5, 10, 20]) {
      const beats = await build({ ...FIRST, minutes, sessions: 1 }, null);
      const secs = beats.reduce((n, b) => n + long(b.say ?? b.text) + b.rest, 0);
      expect(secs, String(minutes)).toBeGreaterThan(minutes * 60 * 0.6);
      expect(secs, String(minutes)).toBeLessThan(minutes * 60 * 1.15);
      expect(beats[0].kind).toBe('verse');
      expect(beats.at(-1)!.kind).toBe('deed');
    }
  });
  it('goes on where it stopped, and after the end of a chapter', async () => {
    await host();
    const five = await build({ ...FIRST }, null);
    const stopped = five.filter((b) => b.kind === 'reading').at(-1)!.next!;
    expect(stopped.verse).toBeGreaterThan(5);
    const next = await build({ ...FIRST, from: stopped }, null);
    expect(next.find((b) => b.kind === 'reading')!.place).toEqual(stopped);
    await host({ reading: async () => ({ plan: null, chapters: [{ book: 43, chapter: 1 }] }) });
    const own = await build({ ...FIRST, minutes: 20, from: { book: 62, chapter: 5, verse: 29 } }, null);
    expect(own.filter((b) => b.ends).map((b) => b.next)).toEqual([{ book: 62, chapter: 1, verse: 1 }]);
  });
  it('offers less of what is skipped', async () => {
    await host();
    const s = { ...FIRST, skips: { memory: 3 }, sessions: 1 };
    expect((await build(s, null)).some((b) => b.kind === 'memory')).toBe(false);
    expect(wanted({ ...s, sessions: 3 }, 'memory')).toBe(true);
  });
  it('hints with first letters, and takes a breath between verses', () => {
    expect(letters('For God so loved the world, that')).toBe('F G s l t w, t');
    expect(breaths([{ n: 1, text: 'a '.repeat(30) }, { n: 2, text: 'b '.repeat(30) }, { n: 3, text: 'c d' }]).map((b) => [b.from, b.to])).toEqual([[1, 1], [2, 3]]);
  });
});

describe('what the rooms hold', () => {
  it('things to do come from the chapter first', async () => {
    await host();
    const all = deedsFor({ book: 43, chapter: 13 }, '2026-12-23');
    expect(all[0].ref).toMatch(/^JHN 13:/);
    expect(new Set(all.map((d) => d.what)).size).toBe(deeds.length);
    expect(deeds.length).toBeGreaterThanOrEqual(300);
  });
  it('a hundred verses with their context, the same in the app', () => {
    expect(Object.keys(around).length).toBe(100);
    expect(readFileSync('../assets/around.json', 'utf8')).toBe(readFileSync('src/lib/page/around.json', 'utf8'));
  });
  it('shares a psalm out over the rooms of a house', () => {
    expect(shareOut(1, 6, 4)).toEqual([[1, 1], [2, 3], [4, 4], [5, 6]]);
    expect(shareOut(8, 9, 10)).toEqual([[8, 8], [9, 9]]);
  });
  it('reads a passage as people type it', async () => {
    await host();
    expect(typed('Psalm 23')).toEqual({ book: 19, chapter: 23, verse: undefined, to: undefined });
    expect(typed('rom 8:31-39')).toEqual({ book: 45, chapter: 8, verse: 31, to: 39 });
    expect(typed('1 John 4.8')).toMatchObject({ book: 62, chapter: 4, verse: 8 });
    expect(typed('John 40')).toBeNull();
    expect(typed('hello')).toBeNull();
  });
});

describe('Siege on a teaching', () => {
  let bible: Db;
  let books: Book[];
  beforeAll(async () => {
    bible = siegeDb();
    books = await allBooks(bible);
  }, 120_000);
  const say = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 900, completion_tokens: 90 } });
  const env = (turns: string[], open = true) => {
    const sent: any[] = [];
    const FILES = { get: async () => (open ? { text: async () => '{"open":true}' } : null) };
    return { sent, FILES, DB: fakeD1(), BIBLE: bible, AI: { run: async (_m: string, input: unknown) => (sent.push(input), say(turns.shift() ?? 'Nothing.')) } } as any;
  };
  const post = async (e: any, path: string, body: unknown) => {
    const r = await siege(new Request(`https://x/StudyBible/api/siege${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.9' }, body: JSON.stringify(body) }), path, e);
    return { status: r.status, data: (await r.json()) as any };
  };

  it('is closed until the owner opens it', async () => {
    expect(await post(env([], false), '/check', { text: samples[0] })).toMatchObject({ status: 403, data: { error: 'soon' } });
    expect(samples.length).toBe(10);
  });
  it('weighs each claim beside the verses it opened', async () => {
    const e = env([
      'CLAIM: God never gives you more than you can handle. | God never gives you more than you can handle. | [[1CO.10.13]] [[JHN.16.33]]\nCLAIM: God gives his toughest battles to his strongest soldiers. | God gives hard battles to strong soldiers. |',
      'VERDICT 1: CONTEXT | The verse is about temptation, and God gives a way out. | [[1CO.10.13]] [[JHN.3.16]]\nVERDICT 2: SCRIPTURE | It is a well known saying. |',
    ]);
    const { status, data } = await post(e, '/check', { text: samples[0] });
    expect(status).toBe(200);
    // Only passages that were opened may be shown, and nothing is Scripture without its verse.
    expect(data.claims[0]).toMatchObject({ verdict: 'context', refs: ['1CO.10.13'] });
    expect(data.claims[1]).toMatchObject({ verdict: 'unsure', why: '' });
    const asked = JSON.stringify(e.sent[1]);
    expect(asked).toContain('1CO.10.10');
    expect(asked).toContain('JHN.16.32');
    expect(readVerdicts('', [{ claim: 'x', refs: [], text: '' }], books)[0].verdict).toBe('unsure');
  });
  it('says so when there is nothing to look up', async () => {
    expect((await post(env(['NONE']), '/check', { text: 'Good morning everyone, have a great day' })).data.claims).toEqual([]);
  });
  it('sets a retelling beside the passage', async () => {
    const e = env([
      'POINT: The Lord is a shepherd who gives what is needed. | [[PSA.23.1]]\nPOINT: He is there in the darkest valley. | [[PSA.23.4]]',
      'CAUGHT 1: yes\nMISSED 2: yes\nADDED: The sheep that ran away is from another place.\nWORD: You saw how well he cares.',
    ]);
    const { data } = await post(e, '/teach', { ref: 'PSA.23.1-6', words: 'God is like a shepherd and he looks for the one sheep that ran away.' });
    expect(data.points.map((p: any) => [p.ref, p.caught])).toEqual([['PSA.23.1', true], ['PSA.23.4', false]]);
    expect(data.added).toMatch(/ran away/);
    expect((await post(env([]), '/teach', { ref: 'PSA.23', words: 'short' })).status).toBe(400);
  });
  it('shares the answer without the post', () => {
    const claims = [{ claim: 'c', verdict: 'absent', why: 'w', refs: ['PRO.3.5-6'], post: 'private' }];
    expect(checkedShare({ kind: 'check', title: 'T', body: { claims, post: 'private' } })).toEqual({ kind: 'check', title: 'T', body: { claims: [{ claim: 'c', verdict: 'absent', why: 'w', refs: ['PRO.3.5-6'] }] } });
    expect(typeof checkedShare({ kind: 'check', title: 'T', body: { claims: [{ ...claims[0], refs: ['<b>'] }] } })).toBe('string');
  });
});
