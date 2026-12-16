import { describe, expect, it } from 'vitest';
import { PASSAGES, dayOfYear, passageFor, splitTitle, devotionalNote } from '../worker/siege/devotional';

describe('devotionals', () => {
  it('runs through the passages by the day of the year', () => {
    expect(dayOfYear('2026-01-01')).toBe(0);
    expect(dayOfYear('2026-12-31')).toBe(364);
    expect(passageFor('2026-01-01')).toBe(PASSAGES[0]);
    expect(passageFor('2026-01-02')).toBe(PASSAGES[1]);
    expect(new Set(PASSAGES).size).toBe(PASSAGES.length);
  });
  it('takes the title from the first heading', () => {
    expect(splitTitle('## **Held** by grace\n[[q:PSA.23.1]]\nText')).toEqual({ title: 'Held by grace', body: '[[q:PSA.23.1]]\nText' });
    expect(splitTitle('No heading')).toEqual({ title: '', body: 'No heading' });
  });
  it('asks for the day\'s passage in the language', () => {
    expect(devotionalNote('2026-01-02', 'es')).toContain('Answer in Spanish');
    expect(devotionalNote('2026-01-02', 'en')).toContain(PASSAGES[1]);
  });
});
