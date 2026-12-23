// The rest of phase 9 on the page: what comes back to be remembered, the map,
// the books from outside the 66, and cutting a sermon into stretches.
import { describe, expect, it } from 'vitest';
import { cardsOf, DAY, dueNow, marked, newCard } from '../src/lib/siege/more/study';
import { fromOutside } from '../src/lib/siege/more/library';
import { grow, subjects } from '../src/lib/siege/map/map';
import { slower, Stretches } from '../src/lib/siege/sermon/stretch';
import { picture, readPieces, stuck } from '../src/lib/siege/sermon/ears';
import type { Conversation } from '../src/lib/siege/siege.svelte';

const noon = new Date(2026, 11, 23, 12).getTime();
const talk = (id: string, at: number, q: string, refs: string[], card?: object): Conversation =>
  ({ id, title: q, at, said: [{ role: 'user', content: q, at }, { role: 'assistant', content: 'Yes.', refs, at: at + 1, ...(card ? { card } : {}) }] }) as Conversation;

describe('what was studied comes back', () => {
  it('the next day, whatever the hour, then less and less often', () => {
    const late = new Date(2026, 11, 23, 23, 30).getTime();
    const list = [talk('a', late, 'Who was Ruth?', [], newCard({ q: 'Who was Ruth?', a: 'A Moabite.' }, late))];
    expect(dueNow(list, late).length).toBe(0);
    expect(dueNow(list, new Date(2026, 11, 24, 7).getTime()).length).toBe(1);
    let c = newCard({ q: 'q', a: 'a' }, noon);
    const waits = [true, true, true, false].map((knew) => {
      c = marked(c, knew, noon);
      return Math.round((c.due - noon) / DAY);
    });
    expect(waits).toEqual([3, 7, 16, 1]);
  });
  it('puts the longest waiting first', () => {
    const one = (id: string, due: number) => talk(id, noon, 'x', [], { q: id, a: 'a', ref: null, due, step: 0 });
    expect(cardsOf([one('late', 3), one('early', 1)]).map((x) => x.card.q)).toEqual(['early', 'late']);
  });
});

describe('the map', () => {
  const list = [
    talk('1', 1, 'How do I forgive my brother?', ['MAT.18.21-22']),
    talk('2', 2, 'What did Ruth do for Naomi?', ['RUT.1.16']),
    talk('3', 3, 'Is forgiveness the same as trust?', ['COL.3.13', 'MAT.18.35']),
    talk('4', 4, 'Who was the servant in the parable?', ['MAT.18.23', 'RUT.1.1']),
  ];
  it('grows a cluster for each subject, and joins what belongs together', () => {
    const m = grow(list, (r) => r);
    expect(m.clusters.map((c) => c.of)).toEqual([['3', '1'], ['2'], ['4']]);
    expect(m.clusters[1].name).toBe('Naomi');
    expect(m.joins).toEqual([[0, 2], [1, 2]]);
    expect(m.clusters[0].sparks.filter((s) => s.kind === 'verse').length).toBe(3);
  });
  it('lets no two subjects overlap, however many', () => {
    const many = grow(Array.from({ length: 30 }, (_, i) => talk(`${i}`, i, `Tell me of ${'abcdefghijklmnopqrstuvwxyz'[i % 26].repeat(5)}${i}`, [`GEN.${i + 1}.1`])), (r) => r).clusters;
    for (const a of many) for (const b of many) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r);
  });
  it('is empty with nothing asked, and leaves small words out', () => {
    expect(grow([], (r) => r)).toEqual({ clusters: [], joins: [] });
    expect(subjects('What does the Bible say about patience?')).toEqual(['patience']);
  });
});

describe('books from outside the 66', () => {
  const by = new Map([['ROM', { code: 'ROM', name: 'Romans', section: 'New Testament', canons: 'PCOE' }], ['WIS', { code: 'WIS', name: 'Wisdom of Solomon', section: 'Apocrypha', canons: 'COE' }], ['AJ18', { code: 'AJ18', name: 'Antiquities, Book 18', section: 'Josephus', canons: '' }]]) as never;
  it('are named with their kind', () => {
    expect(fromOutside(['ROM.8.28'], by)).toEqual([]);
    expect(fromOutside(['ROM.8.28', 'WIS.2.1', 'WIS.3.1', 'AJ18.3.3'], by).map((x) => [x.names.join(), /Josephus/.test(x.kind)])).toEqual([['Wisdom of Solomon', false], ['Antiquities, Book 18', true]]);
  });
});

describe('listening to a sermon', () => {
  const RATE = 16_000;
  const sound = (seconds: number, loud: number) => Float32Array.from({ length: seconds * RATE }, (_, i) => Math.sin(i / 9) * loud);
  const hear = (parts: [number, number][]) => {
    const out: number[] = [];
    const s = new Stretches((x) => out.push(x.length / RATE));
    for (const [sec, loud] of parts) for (const p of [sound(sec, loud)]) for (let i = 0; i < p.length; i += 3200) s.hear(p.slice(i, i + 3200));
    s.end();
    return out;
  };
  it('ends a stretch at a pause, drops long quiet, and never passes half a minute', () => {
    const cut = hear([[1, 0.001], [18, 0.1], [1, 0.001], [5, 0.1], [40, 0.001], [6, 0.1]]);
    expect(cut.length).toBe(3);
    expect(Math.max(...hear([[70, 0.1]]))).toBeLessThanOrEqual(28);
    expect(hear([[20, 0.0005]])).toEqual([]);
  });
  it('brings any microphone to the same rate', () => {
    for (const rate of [44_100, 48_000, 16_000]) expect(slower(rate)(new Float32Array(rate)).length).toBeCloseTo(RATE, -1);
  });
  it('makes the picture the ears read, and stops when stuck', () => {
    const p = picture(sound(1, 0.2));
    expect(p.length).toBe(80 * 3000);
    expect(p.reduce((a, b) => Math.max(a, b))).toBeGreaterThan(p.reduce((a, b) => Math.min(a, b)) + 1);
    expect(stuck([5, 1, 2, 1, 2, 3])).toBeNull();
    expect(stuck([9, 4, 5, 6, 4, 5, 6, 4, 5, 6])).toBe(4);
    expect(readPieces([0, 1], ['Hello', 'Ġworld'])).toBe('Hello world');
  });
});
