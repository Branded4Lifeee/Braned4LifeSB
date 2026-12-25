import { describe, expect, it } from 'vitest';
import { digits, named, readAloud, sentencesOf } from '../src/lib/live/spokenrefs';
import { whole } from '../src/lib/live/preaching.svelte';
import { quickPieces, quickWords } from '../src/lib/siege/sermon/quick';
import { Stretches, RATE } from '../src/lib/siege/sermon/stretch';
import { apply, newRoom, viewFor, MOST_LINES } from '../worker/roomstate';

const books = [[19, 'PSA', 'Psalms', 150], [23, 'ISA', 'Isaiah', 66], [41, 'MRK', 'Mark', 16], [43, 'JHN', 'John', 21], [44, 'ACT', 'Acts', 28], [45, 'ROM', 'Romans', 16], [46, '1CO', '1 Corinthians', 16], [62, '1JN', '1 John', 5], [65, 'JUD', 'Jude', 1]].map(([id, code, name, chapters]) => ({ id, code, name, chapters, section: '' })) as never;

describe('the Bible in what is said', () => {
  it('reads numbers as people say them', () => {
    expect(digits('chapter eight, verse twenty eight')).toBe('chapter 8, verse 28');
    expect(digits('Psalm one hundred and nineteen')).toBe('Psalm 119');
    expect(digits('Romans eight twenty-eight')).toBe('Romans 8 28');
    expect(digits('one hundred twenty one.')).toBe('121.');
    expect(digits('three sixteen')).toBe('3 16');
  });
  it('finds places, and leaves other words alone', () => {
    const at = (s: string, last = null as never) => named(s, books, last).map((p) => `${p.book} ${p.chapter}:${p.verse ?? ''}`);
    expect(at('Turn to Romans chapter eight, verse twenty eight.')).toEqual(['45 8:28']);
    expect(at('First Corinthians 13:4 says love is patient')).toEqual(['46 13:4']);
    expect(at('In First John four, verse nineteen')).toEqual(['62 4:19']);
    expect(at('John 3:16')).toEqual(['43 3:16']);
    expect(at('Look at Psalm twenty three.')).toEqual(['19 23:']);
    expect(at('Jude 3')).toEqual(['65 1:3']);
    expect(at('Look at Isaiah 53. Now verse five.')).toEqual(['23 53:', '23 53:5']);
    expect(at('Now verse nine', { book: 45, chapter: 5 } as never)).toEqual(['45 5:9']);
    expect(at('I put a mark 5 feet up, and in 4 days he acts 10 times')).toEqual([]);
  });
  it('knows a verse being read aloud', () => {
    const vs = [{ n: 1, texts: ['Therefore, there is now no condemnation for those who are in Christ Jesus.'] }, { n: 28, texts: ['And we know that God works all things together for the good of those who love Him, who are called according to His purpose.', 'And we know that all things work together for good to them that love God'] }];
    expect(readAloud('And we know that all things work together for good to them that love God.', vs)).toBe(28);
    expect(readAloud('I want you to know that God has a good plan for this church today.', vs)).toBeNull();
    expect(readAloud('Amen.', vs)).toBeNull();
  });
  it('cuts sentences', () => expect(sentencesOf('He is risen! He is risen indeed. Go')).toEqual(['He is risen!', 'He is risen indeed.', 'Go']));
});

describe('the leader’s phone', () => {
  it('holds back what broke off in the middle', () => {
    expect(whole('', 'God is good. And he', false)).toEqual({ say: 'God is good.', rest: 'And he' });
    expect(whole('And he', 'loves you.', true)).toEqual({ say: 'And he loves you.', rest: '' });
  });
  it('puts word pieces together, bytes too', () => {
    const p = quickPieces({ model: { vocab: { '▁Je': 3, sus: 4, '<0xC3>': 5, '<0xA9>': 6 } }, added_tokens: [{ id: 1 }] });
    expect(quickWords([1, 3, 4, 5, 6], p)).toBe('Jesusé');
  });
  it('never loses sound when a stretch is cut without a pause', () => {
    const got: { n: number; paused: boolean }[] = [];
    const s = new Stretches((x, _a, _b, paused) => got.push({ n: x.length, paused }), { good: 5, most: 11, soft: true });
    const loud = Float32Array.from({ length: RATE * 30 }, (_, i) => Math.sin(i / 9) * 0.3);
    s.hear(loud);
    s.end();
    expect(got.reduce((a, b) => a + b.n, 0)).toBe(loud.length);
    expect(got[0].paused).toBe(false);
    expect(got.at(-1)!.paused).toBe(true);
    expect(Math.max(...got.map((g) => g.n))).toBeLessThanOrEqual(11 * RATE);
  });
});

describe('the room', () => {
  const host = { id: 'h', name: 'Pastor', host: true };
  const guest = { id: 'g', name: '', host: false };
  it('passes the words on only from the leader, only while shared, and keeps the last of them', () => {
    const r = newRoom('Sunday', 'sermon', 'k', 0);
    expect(apply(r, host, { t: 'said', text: 'Hello' }, 1)).toBe(false);
    expect(apply(r, guest, { t: 'saying', on: true }, 1)).toBe(false);
    expect(apply(r, host, { t: 'saying', on: true }, 1)).toBe(true);
    expect(apply(r, guest, { t: 'said', text: 'Mischief' }, 1)).toBe(false);
    expect(apply(r, host, { t: 'said', text: 'Hello' }, 1)).toMatchObject({ t: 'said', text: 'Hello' });
    for (let i = 0; i < 60; i++) apply(r, host, { t: 'said', text: `Line ${i}` }, 1);
    expect(r.said!.lines).toHaveLength(MOST_LINES);
    const v = viewFor(r, guest, [host, guest], 2);
    expect(v.saying).toBe(true);
    expect(JSON.stringify(v)).not.toContain('Line 59');
  });
});
