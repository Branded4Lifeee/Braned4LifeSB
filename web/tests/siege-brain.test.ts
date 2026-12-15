import { describe, expect, it } from 'vitest';
import { brainPoints, stageOf, LIT, COLOURS } from '../src/lib/siege/brain';
import { network } from '../src/lib/siege/brainGL';

describe('Siege brain', () => {
  it('lights the part for what Siege is doing', () => {
    expect(stageOf(null)).toBe('deciding');
    expect(stageOf('Reading {ref}…')).toBe('reading');
    expect(stageOf('Reading study notes on {ref}…')).toBe('reading');
    expect(stageOf('Searching the Bible for “{words}”…')).toBe('searching');
    expect(stageOf('Looking up the topic “{words}”…')).toBe('searching');
    expect(stageOf('Looking at the Greek of {ref}…')).toBe('words');
    expect(stageOf('Studying the word {words}…')).toBe('words');
    expect(stageOf('Checking cross-references for {ref}…')).toBe('checking');
    expect(stageOf('Reading {ref}…', true)).toBe('writing');
    for (const s of Object.keys(LIT)) expect(COLOURS[s as keyof typeof COLOURS]).toHaveLength(3);
  });

  it('is the same brain every time, with every part present', () => {
    const a = brainPoints(3000);
    const b = brainPoints(3000);
    expect(a).toHaveLength(3000);
    expect(a[1234]).toEqual(b[1234]);
    const parts = new Set(a.map((p) => p.region));
    expect([...parts].sort()).toEqual(['cerebellum', 'frontal', 'occipital', 'parietal', 'stem', 'temporal']);
    for (const p of a) expect(Math.abs(p.x) < 1.4 && Math.abs(p.y) < 1.3 && Math.abs(p.z) < 1).toBe(true);
  });

  it('joins neurons to their neighbours', () => {
    const { nodes, pairs } = network(brainPoints(3000), 200, 2);
    expect(nodes.length).toBeGreaterThan(100);
    expect(pairs.length).toBeGreaterThan(nodes.length * 0.8);
    for (const [i, j] of pairs) expect(i !== j && nodes[i] && nodes[j]).toBeTruthy();
  });
});
