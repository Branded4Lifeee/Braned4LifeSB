import { describe, expect, it } from 'vitest';
import { aired, nextOf, DAY, FRAME, RATE, dayOf, dayStart, onAir, stationTime, type Recording, type Station } from '../worker/station/clock';

let at = 0;
const rec = (title: string, secs: number): Recording => {
  const size = Math.round((secs * RATE) / FRAME) * FRAME;
  const r: Recording = [title, '', 'a.mp3', at, size];
  at += size;
  return r;
};
const show = (id: string, from: number) => ({
  id, from, name: id, under: '', opens: rec(`${id} opens`, 9),
  read: Array.from({ length: 12 }, (_, i) => rec(`${id} ${i + 1}`, 150 + i * 37)),
  own: [rec(`${id} psalm`, 70), rec(`${id} film`, 48)],
});
const station: Station = {
  v: 1,
  made: 'test',
  shows: [show('dawn', 5), show('noon', 12), show('night', 23)],
  names: [rec('name 1', 5), rec('name 2', 6)],
  hush: rec('hush', 60),
  weekly: { name: 'Weekly', under: '', on: [{ day: 0, hour: 16 }], episodes: [rec('First', 1710), rec('Second', 1710)] },
};
// Friday, 25 December 2026, 5 in the morning, station time.
const FRIDAY = Date.UTC(2026, 11, 25, 12) / 1000;

describe('the station clock', () => {
  it('begins its day at five, station time', () => {
    expect(dayStart(FRIDAY)).toBe(FRIDAY);
    expect(dayStart(FRIDAY - 1)).toBe(FRIDAY - DAY);
    expect(dayStart(FRIDAY + DAY - 1)).toBe(FRIDAY);
    expect(stationTime(FRIDAY)).toBe('5 AM');
    expect(stationTime(FRIDAY + 7.5 * 3600)).toBe('12:30 PM');
  });
  it('leaves no gap and ends on time, every day', () => {
    for (let d = 0; d < 20; d++) {
      const start = FRIDAY + d * DAY;
      const day = dayOf(station, start);
      let t = start;
      for (const p of day) {
        expect(p.start).toBeCloseTo(t, 3);
        expect(p.secs).toBeGreaterThan(0);
        t += p.secs;
      }
      expect(t).toBeCloseTo(start + DAY, 3);
      // The shows start within two minutes and a half of their hour.
      for (const s of station.shows) expect(day.find((p) => p.recording === s.opens)!.start - (start + (s.from - 5) * 3600)).toBeLessThan(150);
    }
  });
  it('plays the newest weekly show on its day only', () => {
    const on = (d: number) => dayOf(station, FRIDAY + d * DAY).filter((p) => p.what === 'weekly');
    expect(on(0)).toEqual([]);
    expect(on(2).map((p) => p.recording[0])).toEqual(['Second']);
    expect(on(2)[0].start - (FRIDAY + 2 * DAY + 11 * 3600)).toBeLessThan(600);
  });
  it('plays a new weekly show every week, then starts over', () => {
    const weekly = { ...station.weekly, since: FRIDAY + 2 * DAY };
    const on = (d: number) => dayOf({ ...station, weekly }, FRIDAY + d * DAY).filter((p) => p.what === 'weekly').map((p) => p.recording[0]);
    expect([on(2), on(9), on(16)]).toEqual([['First'], ['Second'], ['First']]);
  });
  it('says what is on now, over the edge of a day too', () => {
    const [first] = onAir(station, FRIDAY + 4);
    expect(first.recording[0]).toBe('dawn opens');
    const late = onAir(station, FRIDAY + DAY - 5, 60);
    expect(late.at(-1)!.start).toBeGreaterThanOrEqual(FRIDAY + DAY);
  });
});

describe('what listeners send, and shows heard later', () => {
  const r = (title: string, secs: number, ref = ''): Recording => [title, ref, 'people.mp3', 0, secs * RATE];
  it('plays a block at its hour, the next ones the next night', () => {
    const with2 = { ...station, blocks: [{ id: 'prayers', name: 'The prayer hour', under: '', hour: 22, opens: r('open', 10), items: [r('a', 30), r('b', 30), r('c', 30)], closes: r('close', 10), most: 2 }] };
    const on = (d: number) => dayOf(with2, FRIDAY + d * DAY).filter((p) => p.what === 'block');
    expect(on(0).map((p) => p.recording[0])).toEqual(['open', expect.any(String), expect.any(String), 'close']);
    expect(on(0)[0].start).toBeGreaterThanOrEqual(FRIDAY + 17 * 3600);
    expect(new Set([...on(0), ...on(1)].map((p) => p.recording[0])).size).toBe(5);
    const day = dayOf(with2, FRIDAY);
    expect(day.at(-1)!.start + day.at(-1)!.secs).toBeCloseTo(FRIDAY + DAY, 3);
  });
  it('lists a weekly show only once it has been on', () => {
    const show = (n: string): Recording => [n, 'GEN 1:1', `weekly-00${n}-the-cave-202612260000.mp3`, 0, 1710 * RATE];
    const with3 = { ...station, weekly: { ...station.weekly, since: FRIDAY + 2 * DAY, on: [{ day: 0, hour: 16 }], episodes: [show('1'), show('2')] } };
    expect(aired(with3, FRIDAY + 2 * DAY + 11 * 3600)).toEqual([]);
    expect(aired(with3, FRIDAY + 2 * DAY + 12 * 3600).map((e) => e.slug)).toEqual(['001-the-cave']);
    expect(aired(with3, FRIDAY + 10 * DAY).map((e) => e.slug)).toEqual(['002-the-cave', '001-the-cave']);
  });
  it('says when a chapter comes next', () => {
    const ref = station.shows[0].read[0][1].split(':')[0];
    const [first] = nextOf(station, ref, FRIDAY);
    expect(first.recording[1].startsWith(ref)).toBe(true);
    expect(first.start).toBeGreaterThan(FRIDAY);
  });
});
