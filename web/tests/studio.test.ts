import { describe, expect, it } from 'vitest';
import { flow, startSize, wordsOf, FRAMES } from '../src/lib/art/studio';

describe('verse art studio', () => {
  it('numbers the words the way the studio lights them', () => {
    expect(wordsOf('  For God\nso   loved ')).toEqual(['For', 'God', 'so', 'loved']);
  });

  it('breaks words into lines no wider than the room', () => {
    const words = wordsOf('one two three four five');
    const { placed, widths } = flow(words, new Set(), 100, (w) => w.length * 10, 10);
    expect(widths.every((w) => w <= 100)).toBe(true);
    expect(placed[0]).toMatchObject({ x: 0, line: 0 });
    expect(placed.at(-1)!.line).toBeGreaterThan(0);
  });

  it('lets lit words take their own width', () => {
    const words = ['a', 'b'];
    const { placed } = flow(words, new Set([0]), 1000, (_, on) => (on ? 50 : 10), 5);
    expect(placed[0].bright).toBe(true);
    expect(placed[1].x).toBe(55);
  });

  it('a word too long for a line still gets a line of its own', () => {
    const { placed } = flow(['enormous', 'x'], new Set(), 20, (w) => w.length * 10, 5);
    expect(placed.map((p) => p.line)).toEqual([0, 1]);
  });

  it('starts long verses smaller, and stories larger', () => {
    expect(startSize(400, 'post')).toBeLessThan(startSize(40, 'post'));
    expect(startSize(100, 'story')).toBeGreaterThan(startSize(100, 'square'));
    expect(FRAMES.story.h).toBe(1920);
  });
});
