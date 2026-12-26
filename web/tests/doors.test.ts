import { describe, expect, it } from 'vitest';
import { DOORS, OUTSIDE, leaf, openDoor } from '../src/lib/doors';
import { PAGES } from '../src/lib/menu';

const behind = DOORS.flatMap((d) => d.sections.flatMap((s) => s.pages));

describe('the six doors', () => {
  it('hold every page once', () => {
    expect(DOORS).toHaveLength(6);
    expect(behind.filter((p, i) => behind.indexOf(p) !== i)).toEqual([]);
    expect(PAGES.map((p) => p.view).filter((v) => !behind.includes(v) && !OUTSIDE.includes(v))).toEqual([]);
  });
  it('know every page they hold, with a picture and a line about it', () => {
    expect(behind.filter((v) => !leaf(v)?.under || !leaf(v)?.icon)).toEqual([]);
  });
  it('keep each section short, and start with pages of their own', () => {
    for (const d of DOORS) {
      for (const s of d.sections) expect(s.pages.length, `${d.key}.${s.key}`).toBeLessThanOrEqual(12);
      const own = d.sections.flatMap((s) => s.pages);
      expect(d.first.filter((p) => !own.includes(p))).toEqual([]);
    }
  });
  it('open from an address', () => {
    expect(openDoor('hard.clean')?.section.key).toBe('clean');
    expect(openDoor('hard')?.section.key).toBe('now');
    expect(openDoor('nothing')).toBeNull();
  });
});
