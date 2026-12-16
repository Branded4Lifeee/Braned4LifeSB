// Journeys in motion: the website's copy of the stops matches the app's, every
// stop names a real verse, and the light and the view move without jumps.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { JOURNEYS, points, at, camera, refOf, along, overview } from '../src/lib/visual/journeys';

describe('journeys', () => {
  it('match the app', () => {
    expect(readFileSync(new URL('../src/lib/visual/journeys.json', import.meta.url), 'utf8')).toBe(readFileSync(new URL('../../assets/journeys.json', import.meta.url), 'utf8'));
  });

  it('each stop names a verse', () => {
    expect(JOURNEYS.length).toBeGreaterThanOrEqual(6);
    for (const j of JOURNEYS) {
      expect(j.stops.length).toBeGreaterThan(3);
      for (const s of j.stops) expect(refOf(s.ref), `${j.id} ${s.name}`).not.toBeNull();
    }
    expect(refOf('ACT 13:2')).toEqual({ code: 'ACT', chapter: 13, verse: 2 });
    expect(refOf('1SA 3:10')).toEqual({ code: '1SA', chapter: 3, verse: 10 });
  });

  it('the light starts and ends on the stops and moves smoothly', () => {
    const pts = points(JOURNEYS[3]);
    expect(at(pts, 0)).toEqual(pts[0]);
    expect(at(pts, pts.length - 1)).toEqual(pts.at(-1));
    expect(at(pts, 2)).toEqual(along(pts[2], pts[3], 0));
    for (let p = 0; p < pts.length - 1; p += 0.01) {
      const [a, b] = [at(pts, p), at(pts, p + 0.01)];
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(0.5);
      const [c, d] = [camera(pts, p), camera(pts, p + 0.01)];
      expect(Math.abs(d.span - c.span)).toBeLessThan(1.5);
    }
  });

  it('the whole journey fits the overview', () => {
    for (const j of JOURNEYS) {
      const pts = points(j);
      const o = overview(pts);
      for (const [x, y] of pts) {
        expect(Math.abs(x - o.x)).toBeLessThanOrEqual(o.span / 2);
        expect(Math.abs(y - o.y)).toBeLessThanOrEqual(o.span / 2);
      }
    }
  });
});
