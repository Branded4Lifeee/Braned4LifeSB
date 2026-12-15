import { describe, expect, it } from 'vitest';
import { streakOf, dayOf } from '../src/lib/streak';

const now = new Date(2026, 11, 15, 9);

describe('streakOf', () => {
  it('counts days in a row up to today', () => {
    const s = streakOf(new Set(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-10']), now);
    expect(s).toMatchObject({ current: 3, best: 3, readToday: true });
    expect(s.week).toEqual([false, true, false, false, true, true, true]);
  });
  it('keeps the streak alive until today is over', () => {
    expect(streakOf(new Set(['2026-12-13', '2026-12-14']), now)).toMatchObject({ current: 2, readToday: false });
  });
  it('breaks after a missed day and remembers the best', () => {
    const s = streakOf(new Set(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-13']), now);
    expect(s).toMatchObject({ current: 0, best: 4 });
  });
  it('runs across month ends', () => {
    expect(streakOf(new Set(['2026-11-30', '2026-12-01']), new Date(2026, 11, 1)).current).toBe(2);
    expect(dayOf(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

import { bestRunIn } from '../src/lib/streak';
describe('bestRunIn', () => {
  it('counts only days inside the year', () => {
    expect(bestRunIn(new Set(['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02', '2026-05-01']), 2026)).toBe(2);
  });
});
