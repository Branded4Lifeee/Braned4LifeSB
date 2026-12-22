// The smarter page (src/lib/page): the content matches the app's, looks survive
// being shared as a code, and the page is marked where it should be.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { asWritten, partsOf, type PageFacts } from '../src/lib/page/page';
import { lookCode, lookFrom, lookOf } from '../src/lib/page/look';

describe('the smarter page', () => {
  it('matches the app', () => {
    expect(readFileSync(new URL('../src/lib/page/reading.json', import.meta.url), 'utf8')).toBe(readFileSync(new URL('../../assets/reading.json', import.meta.url), 'utf8'));
  });

  it('shares a look as a code, and notices a slip', () => {
    const code = lookCode({ page: 100 / 255, light: 200 / 255, strength: 30 / 63, dark: true });
    expect(code).toBe('B4L-DE3B7F');
    expect(lookCode(lookOf(code)!)).toBe(code);
    expect(lookOf('b4l de3b7f')).not.toBeNull();
    expect(lookOf('B4L-DE3B7G')).toBeNull();
    expect(lookFrom(100 / 255, 200 / 255, 30 / 63, true).base).toMatch(/^#[0-9a-f]{6}$/);
  });
});
