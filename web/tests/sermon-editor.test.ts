import { describe, expect, it } from 'vitest';
import { length, noteBlock, outline, paragraphs } from '../src/lib/sermons';

describe('sermon notes editor', () => {
  it('finds the outline', () => {
    const t = '# Grace\nText\n## **Point** one\nmore';
    expect(outline(t)).toEqual([
      { title: 'Grace', level: 1, at: 0 },
      { title: 'Point one', level: 2, at: 13 },
    ]);
  });
  it('counts words and minutes', () => {
    expect(length('# Grace\n- one two three')).toEqual({ words: 4, minutes: 1 });
    expect(length('')).toEqual({ words: 0, minutes: 0 });
  });
  it('reads headings, lists, quotes and bold', () => {
    expect(noteBlock('## Big **idea** here')).toEqual({ kind: 'h', parts: [{ s: 'Big ', b: false }, { s: 'idea', b: true }, { s: ' here', b: false }] });
    expect(noteBlock('- item').kind).toBe('li');
    expect(noteBlock('> said').kind).toBe('quote');
    expect(paragraphs('a\n> b')).toEqual(['a', '> b']);
  });
});
