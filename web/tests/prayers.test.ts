import { describe, expect, it } from 'vitest';
import { byMonth, countsOf, daysFrom } from '../src/lib/prayers';

const p = (id: string, date: string, answered = '') => ({ id, text: id, date, answered, note: '', at: 0 });

describe('prayer counts', () => {
  it('counts days between dates', () => {
    expect(daysFrom('2026-11-30', '2026-12-15')).toBe(15);
    expect(daysFrom('', '2026-12-15')).toBe(0);
  });
  it('counts waiting, answered, this year and the longest wait', () => {
    const all = [p('a', '2026-01-01', '2026-03-01'), p('b', '2025-12-01', '2025-12-03'), p('c', '2026-12-01')];
    expect(countsOf(all, '2026-12-15')).toEqual({ waiting: 1, answered: 2, longest: 59, thisYear: 1 });
    expect(countsOf([], '2026-12-15').longest).toBe(0);
  });
  it('groups answered prayers by month, newest first', () => {
    const all = [p('a', '2026-01-01', '2026-03-01'), p('b', '2026-02-01', '2026-03-20'), p('c', '2026-01-01', '2026-11-02'), p('d', '2026-01-01')];
    expect(byMonth(all).map((g) => [g.month, g.prayers.map((x) => x.id)])).toEqual([
      ['2026-11', ['c']],
      ['2026-03', ['b', 'a']],
    ]);
  });
});
