import { describe, expect, it } from 'vitest';
import { personIn, tokenOf } from '../src/lib/siege/lite';

describe('Siege lite', () => {
  it('writes tokens as Siege does', () => {
    expect(tokenOf('ROM', 8, 28)).toBe('ROM.8.28');
    expect(tokenOf('ROM', 8, 28, 30)).toBe('ROM.8.28-30');
    expect(tokenOf('PSA', 23, 0)).toBe('PSA.23');
  });
  it('finds the person a question is about, as a whole name', () => {
    const people = [
      { title: 'Aaron', kind: 'person' as const },
      { title: 'Adam and Eve', kind: 'person' as const },
      { title: 'Grace', kind: 'theme' as const },
    ];
    expect(personIn('Who was Aaron?', people)).toBe('Aaron');
    expect(personIn('tell me about adam and eve', people)).toBe('Adam and Eve');
    expect(personIn('What is grace?', people)).toBeNull();
    expect(personIn('Aaronic priesthood', people)).toBeNull();
  });
});
