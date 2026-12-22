// The Listen room's content (tool/sounds/build_listen.py), and filling a
// drive with chapters. lib/sound/listening.dart is the app's.
import data from './listen.json';
import type { Book } from '../data';
import type { Place } from '../settings.svelte';

/** [book code, chapter, first verse, last verse], the verses counted from zero. */
export type Part = [string, number, number?, number?];
export interface Instrument {
  id: string;
  name: string;
  hebrew: string;
  about: string;
  refs: string[];
  words: string;
}

export interface Hymn {
  id: string;
  title: string;
  by: string;
  tune: string;
  tuneName: string;
  /** The chapters it belongs beside, by the book's code. */
  on: Record<string, number[]>;
  /** Its verses, each a list of lines. */
  words: string[][];
}

export const LISTEN = data as unknown as {
  sleep: Part[];
  workout: { id: 'walk' | 'jog' | 'run'; bpm: number; parts: Part[] }[];
  battle: { title: string; when: string; ref: string; part: Part }[];
  instruments: Instrument[];
  beats: { id: string; name: string; about: string; ref: string }[];
  letters: Record<string, number[]>;
  prayers: { id: string; title: string; ref: string; steps: ({ part: Part } | { say: string; wait: number })[] }[];
  morning: Part[];
  /** The sound behind each of the fifty stories. */
  theater: Record<string, string>;
  hymns: Hymn[];
  hymnsFor: Record<string, string[]>;
};

// Letters read in a second at the usual speed, with the pauses between verses.
const PACE = 15.5;

export const secondsFor = ([code, chapter]: Part) => (LISTEN.letters[code]?.[chapter - 1] ?? 0) / PACE;

/**
 * Chapters from [from] on that fill [minutes], with a psalm at the end if there
 * is room left for one, and the speed that ends them on time.
 */
export function fillDrive(minutes: number, from: Place, books: Pick<Book, 'id' | 'code' | 'chapters'>[]): { parts: Part[]; seconds: number; speed: number } {
  const want = minutes * 60;
  const parts: Part[] = [];
  let total = 0;
  let at = books.findIndex((b) => b.id === from.book);
  let chapter = from.chapter;
  while (at >= 0 && at < books.length) {
    if (chapter > books[at].chapters) {
      at++;
      chapter = 1;
      continue;
    }
    const part: Part = [books[at].code, chapter];
    const n = secondsFor(part);
    if (!n || total + n > want * 1.06) break;
    parts.push(part);
    total += n;
    chapter++;
  }
  // The psalm that comes nearest to filling what is left.
  const left = want - total;
  let best: { part: Part; off: number; n: number } | null = null;
  LISTEN.letters.PSA.forEach((_, i) => {
    const part: Part = ['PSA', i + 1];
    const n = secondsFor(part);
    const off = Math.abs(left - n);
    if (n && off < left && (!best || off < best.off) && !parts.some((p) => p[0] === 'PSA' && p[1] === i + 1)) best = { part, off, n };
  });
  if (best) {
    parts.push((best as { part: Part }).part);
    total += (best as { n: number }).n;
  }
  return { parts, seconds: total, speed: Math.min(1.12, Math.max(0.9, total / want)) };
}

const NAMED = new RegExp(`\\b(?:${LISTEN.instruments.map((i) => `(${i.words})`).join('|')})\\b`, 'gi');

/** Text cut where it names an instrument. */
export function instrumentsIn(text: string): { text: string; instrument?: Instrument }[] {
  const out: { text: string; instrument?: Instrument }[] = [];
  let from = 0;
  for (const m of text.matchAll(NAMED)) {
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push({ text: m[0], instrument: LISTEN.instruments[m.slice(1).findIndex((x) => x !== undefined)] });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

/** The hymns that belong beside a chapter, or two that suit its book. */
export function hymnsFor(code: string, chapter: number): { hymns: Hymn[]; named: boolean } {
  const named = LISTEN.hymns.filter((h) => h.on[code]?.includes(chapter));
  if (named.length) return { hymns: named, named: true };
  const all = LISTEN.hymnsFor[code] ?? LISTEN.hymnsFor.PSA;
  const ids = [...new Set([0, 1].map((n) => all[(chapter + n) % all.length]))];
  return { hymns: ids.map((id) => LISTEN.hymns.find((h) => h.id === id)!), named: false };
}
