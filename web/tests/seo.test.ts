// What search engines are told: every open page has its own name and line, the
// readers' own pages stay out, and the old addresses still lead somewhere.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { about, addressOf, openPages } from '../worker/names';
import { isAppPage } from '../worker/routes';
import { slug } from '../src/lib/slug';

describe('search engines', () => {
  const pages = openPages();
  it('each open page opens, and has a title and a line of its own', () => {
    expect(pages.length).toBeGreaterThan(150);
    for (const p of pages) {
      expect(isAppPage(`/StudyBible/${p}`), p).toBe(true);
      expect(about(p).title, p).not.toBe('');
      expect(about(p).under, p).not.toBe('');
    }
  });
  it('leaves out what belongs to the reader', () => {
    for (const p of ['mine', 'settings', 'messages', 'journal', 'read']) expect(pages).not.toContain(p);
  });
  it('counts Explore’s older addresses as the door they open', () => {
    expect(addressOf('explore/learn')).toBe('explore/study');
    expect(addressOf('daily/check')).toBe('daily/check');
  });
  it('gives the first website’s pages a new home', () => {
    const lines = readFileSync(join(__dirname, '..', 'landing', '_redirects'), 'utf8').split('\n').filter((l) => l.startsWith('/'));
    for (const l of lines) {
      const to = l.split(' ')[1];
      expect(to === '/StudyBible/' || isAppPage(to), l).toBe(true);
    }
  });
  const data = (p: string) => JSON.parse(readFileSync(join(__dirname, '..', 'public', 'data', p), 'utf8'));
  it('each book has a guide at an address of its own, which is no other book’s code', () => {
    const books = data('books.json') as { code: string; name: string }[];
    const guides = data('guides.json') as Record<string, unknown>;
    const ends = books.map((b) => slug(b.name));
    expect(new Set(ends).size).toBe(books.length);
    for (const b of books) {
      expect(guides[b.code], b.code).toBeTruthy();
      expect(isAppPage(`/StudyBible/guides/${slug(b.name)}`)).toBe(true);
      const other = books.find((o) => o.code.toLowerCase() === slug(b.name));
      if (other) expect(other.code).toBe(b.code);
    }
  });
  it('each dictionary entry is found by the first letter of its address', () => {
    for (const [term, , shard] of data('dict/terms.json') as string[][]) expect(slug(term)[0], term).toBe(shard);
  });
});
