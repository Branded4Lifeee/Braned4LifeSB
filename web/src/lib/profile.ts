// Character profiles, as lib/study/person_profile.dart: drawn from a Tyndale
// article on a person (tyndale.ts) and the family trees (charts.json). Every
// passage the article points to is a moment to read; the books they appear in
// light up a strip of all sixty-six.
import { blocksOf, plainOf } from './tyndale';

export interface Moment {
  book: number;
  chapter: number;
  verse: number;
}

export interface Profile {
  /** The article's first sentence, without its references in brackets. */
  who: string;
  /** One passage per chapter, in Bible order. */
  moments: Moment[];
  /** The books they appear in, in Bible order. */
  books: number[];
  testaments: 'old' | 'new' | 'both';
}

/** The sixty-six books by the site's ids: 1 to 39, then 55 (Matthew) to 81 (Revelation). */
export const CANON = [...Array.from({ length: 39 }, (_, i) => i + 1), ...Array.from({ length: 27 }, (_, i) => i + 55)];
export const isNew = (book: number) => book >= 55 && book <= 81;

const LINK = /<a r="(\d+)\.(\d+)\.(\d+)">/g;

export function momentsOf(body: string): Moment[] {
  const seen = new Map<string, Moment>();
  for (const m of body.matchAll(LINK)) {
    const [book, chapter, verse] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (book < 1) continue;
    const key = `${book}.${chapter}`;
    const had = seen.get(key);
    if (!had || verse < had.verse) seen.set(key, { book, chapter, verse });
  }
  return [...seen.values()].sort((a, b) => a.book - b.book || a.chapter - b.chapter);
}

export function whoOf(body: string): string {
  const first = blocksOf(body).find((b) => b.kind === 'paragraph');
  if (!first) return '';
  const plain = plainOf(first.text)
    .replace(/\s*\((?:see\s+)?[^()]*\d[^()]*\)/g, '')
    .replace(/\s+([,.;])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const end = plain.search(/[.!?](\s|$)/);
  return end > 0 ? plain.slice(0, end + 1) : plain;
}

export function profileOf(body: string): Profile {
  const moments = momentsOf(body);
  const books = [...new Set(moments.map((m) => m.book))];
  const old = books.some((b) => b <= 39);
  const nu = books.some(isNew);
  return { who: whoOf(body), moments, books, testaments: old && nu ? 'both' : nu ? 'new' : 'old' };
}

/** The family trees a person is named in, by exact name. */
export function treesNaming<T extends { title: string; rows: { n?: string; t?: string }[] }>(
  name: string,
  trees: T[],
): { tree: T; note: string }[] {
  const out: { tree: T; note: string }[] = [];
  for (const tree of trees) {
    const row = tree.rows.find((r) => r.n === name);
    if (row) out.push({ tree, note: row.t ?? '' });
  }
  return out;
}
