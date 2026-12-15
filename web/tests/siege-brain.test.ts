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
    expect([...parts].sort()).toEqual(['cerebellum', 'frontal', 'language', 'occipital', 'parietal', 'stem', 'temporal']);
    for (const p of a) expect(Math.abs(p.x) < 1.4 && Math.abs(p.y) < 1.3 && Math.abs(p.z) < 1).toBe(true);
  });

  it('joins neurons to their neighbours', () => {
    const { nodes, pairs } = network(brainPoints(3000), 200, 2);
    expect(nodes.length).toBeGreaterThan(100);
    expect(pairs.length).toBeGreaterThan(nodes.length * 0.8);
    for (const [i, j] of pairs) expect(i !== j && nodes[i] && nodes[j]).toBeTruthy();
  });
});

describe('Siege threads', async () => {
  const { refsIn, keyWords, plan } = await import('../worker/siege/threads');
  const list = [
    { id: 43, code: 'JHN', name: 'John', chapters: 21, section: 'New Testament' },
    { id: 46, code: '1CO', name: '1 Corinthians', chapters: 16, section: 'New Testament' },
    { id: 19, code: 'PSA', name: 'Psalms', chapters: 150, section: 'Old Testament' },
  ] as never;
  it('finds the passages a question names', async () => {
    const tools = await import('../worker/siege/tools');
    const found = refsIn('Compare John 3:16 with Psalm 23 please', list).map(tools.token);
    expect(found[0]).toBe('JHN.3.16');
  });
  it('plans lookups that run side by side', () => {
    const calls = plan('What does John 3:16 mean?', null, list, false);
    expect(calls.map((c) => c.name)).toEqual(['get_passage', 'study_notes', 'cross_references', 'original_words']);
    const deep = plan('What does the Bible say about grace and forgiveness?', null, list, true);
    expect(deep.map((c) => c.name)).toEqual(['search_bible']);
    expect(keyWords('What does the Bible say about grace and forgiveness?')).toBe('grace forgiveness');
  });
});
