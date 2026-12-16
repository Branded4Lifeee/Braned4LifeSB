import { describe, expect, it } from 'vitest';
import { KID_VERSES, dayNumber, grownUpSum, storyOfDay, verseOfDay } from '../src/lib/kids';

describe('kids mode', () => {
  it('picks a new story each day and keeps it all day', () => {
    const morning = new Date(2026, 11, 16, 7);
    const night = new Date(2026, 11, 16, 23, 59);
    const tomorrow = new Date(2026, 11, 17, 0, 1);
    expect(storyOfDay(50, morning)).toBe(storyOfDay(50, night));
    expect(storyOfDay(50, tomorrow)).toBe((storyOfDay(50, morning) + 1) % 50);
    expect(storyOfDay(0)).toBe(0);
    expect(dayNumber(new Date(2000, 0, 2))).toBe(1);
  });

  it('keeps every verse inside the 66 books', () => {
    for (const [book] of KID_VERSES) expect(book <= 39 || (book >= 55 && book <= 81)).toBe(true);
    expect(KID_VERSES).toContainEqual(verseOfDay(new Date(2026, 0, 1)));
  });

  it('asks the grown-up a times table sum', () => {
    const low = grownUpSum(() => 0);
    const high = grownUpSum(() => 0.999);
    expect(low).toEqual({ a: 6, b: 6, answer: 36 });
    expect(high.answer).toBe(144);
  });
});

import { requestNote } from '../worker/siege/prompt';

describe('Siege in kids mode', () => {
  it('asks for a simple, gentle answer only when kids mode is on', () => {
    const base = { lang: 'en', deeper: false, today: '2026-12-16' };
    expect(requestNote({ ...base, settings: { kids: true } })).toMatch(/Kids mode is on/);
    expect(requestNote({ ...base, settings: {} })).not.toMatch(/Kids mode/);
  });
});
