import { describe, expect, it } from 'vitest';
import { nextSunday, newService, readShared, serviceSlides, shareBody, type Service } from '../src/lib/church';
import { checkedShare } from '../worker/shares';
import type { Book } from '../src/lib/data';

const books = [
  { id: 19, name: 'Psalms', code: 'PSA', chapters: 150 },
  { id: 58, name: 'John', code: 'JHN', chapters: 21 },
] as unknown as Book[];

const service = (): Service => ({
  id: 'x',
  title: 'Advent Sunday',
  date: '2026-12-20',
  at: 0,
  items: [
    { id: '1', kind: 'song', title: 'O Come, O Come', text: 'O come, O come\n\nRejoice! Rejoice!' },
    { id: '2', kind: 'reading', title: 'John 3:16-17', text: '' },
    { id: '3', kind: 'prayer', title: '', text: '' },
    { id: '4', kind: 'sermon', title: 'Light in the dark', text: '' },
  ],
});

describe('church mode', () => {
  it('plans for the coming Sunday', () => {
    expect(nextSunday(new Date(2026, 11, 16))).toBe('2026-12-20');
    expect(nextSunday(new Date(2026, 11, 20))).toBe('2026-12-20');
    expect(newService(new Date(2026, 11, 16)).items.map((i) => i.kind)).toEqual(['song', 'reading', 'prayer', 'sermon', 'song']);
  });

  it('puts each part on the screen, with each verse of a reading', async () => {
    const slides = await serviceSlides(
      service(),
      books,
      (b, c, v) => `${b === 58 ? 'John' : '?'} ${c}:${v}`,
      (k) => k,
      async (f) => Array.from({ length: f.last - f.first + 1 }, (_, i) => ({ n: String(f.first + i), text: `verse ${f.first + i}` })),
    );
    expect(slides).toEqual([
      { kind: 'title', text: 'Advent Sunday' },
      { kind: 'title', text: 'song: O Come, O Come' },
      { kind: 'note', text: 'O come, O come' },
      { kind: 'note', text: 'Rejoice! Rejoice!' },
      { kind: 'title', text: 'reading: John 3:16-17' },
      { kind: 'verse', text: 'verse 16', label: 'John 3:16' },
      { kind: 'verse', text: 'verse 17', label: 'John 3:17' },
      { kind: 'title', text: 'sermon: Light in the dark' },
    ]);
  });

  it('shares only the order, and the server checks it', () => {
    const body = shareBody(service());
    expect(body.items).toHaveLength(3);
    expect(JSON.stringify(body)).not.toContain('"id"');
    const checked = checkedShare({ kind: 'service', title: 'Advent Sunday', body });
    expect(checked).toMatchObject({ kind: 'service', body: { date: '2026-12-20' } });
    expect(typeof checkedShare({ kind: 'service', title: 'x', body: { date: '2026-12-20', items: [{ kind: 'dance', title: '', text: '' }] } })).toBe('string');
    expect(typeof checkedShare({ kind: 'service', title: 'x', body: { date: '2026-12-20', items: [] } })).toBe('string');
    const back = readShared('Advent Sunday', body)!;
    expect(back.items.map((i) => i.title)).toEqual(['O Come, O Come', 'John 3:16-17', 'Light in the dark']);
    expect(readShared('x', null)).toBeNull();
  });
});
