// The ready-made debates, services and prayers point at verses that exist.
import { describe, expect, it } from 'vitest';
import { DEBATES, HOUR, PLANS } from '../src/lib/live/content';
import { BIBLE } from '../worker/bible';
import { readFileSync } from 'node:fs';

const books = JSON.parse(readFileSync(new URL('../public/data/books.json', import.meta.url), 'utf8')) as { id: number; name: string }[];
const chapters = new Map(BIBLE);
const names = new Map(books.filter((b) => chapters.has(b.id)).map((b) => [b.name, chapters.get(b.id)!]));

describe('live content', () => {
  it('names real books and chapters', () => {
    const refs = [...DEBATES.flatMap((d) => [...d.a.refs, ...d.b.refs]), ...PLANS.flatMap((p) => [...p.readings, ...p.points.map((x) => x.ref)]), ...HOUR.map((h) => h.ref)];
    expect(refs.length).toBeGreaterThan(80);
    for (const ref of refs) {
      const m = /^(.+) (\d+)(?::\d+(?:-\d+)?)?$/.exec(ref);
      expect(names.get(m?.[1] ?? ''), ref).toBeGreaterThanOrEqual(+(m?.[2] ?? 999));
    }
  });
});
