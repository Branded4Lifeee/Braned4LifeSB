// The quick wins (src/lib/moments): the content matches the app's, and the
// measures, walks, dates and the jar work out.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MOMENTS, between, direction, historyFor, land, measuresIn, numberOf, pause, pay, reckon, smallHours } from '../src/lib/moments/moments';
import { bookDays, bookDone } from '../src/lib/moments/finish';
import { shake } from '../src/lib/moments/thanks';
import { lay } from '../src/lib/moments/sticker';

const taps = (s: string) => measuresIn(s).filter((x) => x.measure || x.hour);

describe('moments', () => {
  it('match the app', () => {
    expect(readFileSync(new URL('../src/lib/moments/moments.json', import.meta.url), 'utf8')).toBe(readFileSync(new URL('../../assets/moments.json', import.meta.url), 'utf8'));
  });

  it('reads numbers in words and figures', () => {
    expect(numberOf('three hundred')).toBe(300);
    expect(numberOf('10,000')).toBe(10000);
    expect(numberOf('two and a half')).toBe(2.5);
    expect(numberOf('a hundred and fifty')).toBe(150);
    expect(numberOf('six hundred thousand')).toBe(600000);
    expect(numberOf('twenty-five')).toBe(25);
  });

  it('finds the measures in a verse and nothing else', () => {
    const [a, b, c] = taps('The ark is to be 300 cubits long, fifty cubits wide, and thirty cubits high.');
    expect([a.amount, b.amount, c.amount]).toEqual([300, 50, 30]);
    expect(taps('six cubits and a span tall').map((x) => [x.measure!.id, x.amount])).toEqual([['cubit', 6]]);
    expect(taps('two and a half cubits long').map((x) => x.amount)).toEqual([2.5]);
    expect(taps('a tenth of an ephah of flour')[0].amount).toBeCloseTo(0.1);
    expect(taps('half a shekel')[0].amount).toBe(0.5);
    expect(taps('From the sixth hour until the ninth hour').map((x) => x.hour)).toEqual(['noon', '3 in the afternoon']);
    expect(taps('at the third hour of the night')[0].hour).toBe('9 at night');
    expect(taps('a Sabbath day’s journey away')).toHaveLength(1);
    expect(taps('cedar logs, the sanctuary shekel, and who can fathom it? He took a bath by a log.')).toEqual([]);
    const text = 'a talent of gold, 666 talents, and ten baths of oil';
    expect(measuresIn(text).map((x) => x.text).join('')).toBe(text);
  });

  it('reckons them in today’s sizes', () => {
    const cubit = MOMENTS.measures.find((m) => m.id === 'cubit')!;
    const talent = MOMENTS.measures.find((m) => m.id === 'talent')!;
    expect(reckon(cubit, 300, 1).us!.unit).toBe('foot');
    expect(Math.round(reckon(cubit, 300, 1).us!.value)).toBe(450);
    expect(reckon(talent, 1, 11).days).toBeNull();
    expect(Math.round(reckon(talent, 1, 11).us!.value)).toBe(75);
    // In the New Testament a talent is money.
    expect(reckon(talent, 1, 55).days).toBe(6000);
    expect(pay(300)).toMatchObject({ unit: 'year' });
    expect(pay(200)).toMatchObject({ unit: 'month' });
  });

  it('lays a walk over another place', () => {
    const p = MOMENTS.places;
    const w = between(p.Nazareth, p.Bethlehem);
    expect(w.km).toBeGreaterThan(105);
    expect(w.km).toBeLessThan(116);
    expect(direction(w.bearing)).toBe('S');
    const denver: [number, number] = [39.7392, -104.9903];
    const back = between(denver, land(denver, w.km, w.bearing));
    expect(back.km).toBeCloseTo(w.km, 3);
    expect(back.bearing).toBeCloseTo(w.bearing, 3);
  });

  it('finds today in history, or the next day that has something', () => {
    expect(historyFor(new Date(2026, 9, 31))).toMatchObject({ days: 0, entry: { year: '1517' } });
    expect(historyFor(new Date(2026, 11, 22))).toMatchObject({ days: 2, entry: { year: '1818' } });
    expect(historyFor(new Date(2026, 11, 30))).toMatchObject({ days: 9, entry: { year: '1956' } });
    for (const h of MOMENTS.history) if (h.year.includes('BC')) expect(h.kind, h.year).toBe('b');
  });

  it('rests at commas and longer at the end', () => {
    expect(pause('LORD,', 200)).toBeGreaterThan(pause('LORD', 200));
    expect(pause('shepherd.”', 200)).toBeGreaterThan(pause('shepherd,”', 200));
    expect(pause('God', 400)).toBeLessThan(pause('God', 200));
  });

  it('knows when a book is finished', () => {
    const day = (d: number) => new Date(2026, 0, d, 21).getTime();
    const read = new Map([['8.1', day(3)], ['8.2', day(3)], ['8.3', day(5)]]);
    const ruth = { id: 8, chapters: 4 };
    expect(bookDone(read, ruth)).toBe(false);
    read.set('8.4', day(9));
    expect(bookDone(read, ruth)).toBe(true);
    expect(bookDays(read, ruth)).toBe(7);
  });

  it('shakes out a different note when it can', () => {
    const all = [{ at: 1, text: 'a' }, { at: 2, text: 'b' }];
    expect(shake(all, 1, () => 0)!.at).toBe(2);
    expect(shake([all[0]], 1, () => 0.9)!.at).toBe(1);
    expect(shake([], null)).toBeNull();
  });

  it('breaks sticker words so they are as large as they can be', () => {
    const { lines } = lay('Do not fear', (s) => s.length * 0.5, 420, 330);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Do not fear');
  });

  it('offers the night page late', () => {
    expect(smallHours(new Date(2026, 0, 1, 3))).toBe(true);
    expect(smallHours(new Date(2026, 0, 1, 23))).toBe(true);
    expect(smallHours(new Date(2026, 0, 1, 12))).toBe(false);
  });

  it('keeps every Siege question inside its limit', () => {
    for (const k of ['four', 'inbible', 'differ'] as const) expect(MOMENTS.siege[k].length + 300).toBeLessThan(4000);
    expect(MOMENTS.siege.stress.length + 3400).toBeLessThan(4000);
  });
});
