// The sober road: the days are counted right, a slip takes none away, and the
// station's listeners are counted with nothing about who they are.
import { describe, expect, it } from 'vitest';
import { behind, dayNow, dial, inAll, marks, type Sober } from '../src/rooms/sober';
import year from '../src/rooms/content/soberyear.json';
import { heard, tallyIn } from '../worker/station/heard';
import { heardApi } from '../worker/station/heard';
import { fakeD1 } from './d1';

const s = (since: string, past: [string, string][] = []) => ({ since, past }) as Sober;

describe('the sober road', () => {
  it('counts days, and keeps the ones from before a slip', () => {
    expect(dayNow(s('2026-12-01'), '2026-12-01')).toBe(1);
    expect(behind(s('2026-12-01'), '2026-12-31')).toBe(30);
    expect(behind(s(''), '2026-12-31')).toBe(0);
    expect(behind(s('2027-01-05'), '2026-12-31')).toBe(0);
    expect(inAll(s('2026-12-21', [['2026-09-01', '2026-11-30']]), '2026-12-31')).toBe(100);
  });
  it('always has a mark ahead', () => {
    for (const n of [0, 1, 29, 364, 365, 729, 4000]) expect(marks(n).some((m) => m.days > n), String(n)).toBe(true);
    expect(marks(0).map((m) => m.days)).toEqual([1, 7, 30, 60, 90, 180, 270, 365]);
  });
  it('the daily walk fills the year after the first thirty days', () => {
    expect(year.length + 30).toBe(365);
    for (const d of year) expect(d.t && d.x && d.do && d.ref, d.t).toBeTruthy();
  });
  it('dials only what a phone can dial', () => expect(dial('+1 (555) 010-2030')).toBe('+15550102030'));
});

describe('who listens to the station', () => {
  it('adds up by the hour and by station days', async () => {
    const db = fakeD1() as any;
    const now = Date.UTC(2026, 11, 26, 5); // 10 PM on the 25th, station time
    const tally = tallyIn(db, () => now);
    await tally(1, 0.5);
    await tally(0, 5);
    await tally(1, 0.5);
    const days = await heard(db, now, 3);
    expect(days[0]).toEqual({ day: '2026-12-25', starts: 2, hours: 0.1, most: 1, at: 22 });
    expect(days.slice(1).every((d) => d.starts === 0)).toBe(true);
    expect((await heardApi(new Request('https://branded4life.net/StudyBible/api/station/heard'), { DB: db } as never, now)).status).toBe(403);
  });
});
