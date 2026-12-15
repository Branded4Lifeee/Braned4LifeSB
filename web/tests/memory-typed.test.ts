import { describe, expect, it } from 'vitest';
import { checkTyped, mastery } from '../src/lib/memory';

const v = 'Jesus wept. For God so loved’s the world';

describe('checkTyped', () => {
  it('checks whole words, ignoring case and punctuation', () => {
    const r = checkTyped(v, 'jesus wept for god SO');
    expect([r.right, r.total]).toEqual([5, 8]);
    expect(r.words.map((w) => w.state)).toEqual(['right', 'right', 'right', 'right', 'right', 'todo', 'todo', 'todo']);
  });
  it('marks a wrong word', () => {
    expect(checkTyped(v, 'Jesus cried').words[1].state).toBe('wrong');
  });
  it('checks first letters, run together or spaced', () => {
    expect(checkTyped(v, 'jwfgs', true).right).toBe(5);
    expect(checkTyped(v, 'j w f g s l t w', true).right).toBe(8);
  });
  it('turns a box into how well it is known', () => {
    expect([mastery(0), mastery(3), mastery(9)]).toEqual([0, 0.5, 1]);
  });
});
