// Learning verses by heart, as lib/memory/memory_screen.dart.

/** Verses offered to someone who hasn't chosen any yet. */
export const STARTER_VERSES = ['John 3:16', 'Psalms 23:1', 'Proverbs 3:5', 'Philippians 4:13', 'Romans 8:28'];

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu;

export interface Gap {
  word: string;
  start: number;
  end: number;
}

/** The words to leave out: about one in four of the longer ones, spread through it, and no more than six. */
export function gapsIn(text: string): Gap[] {
  const words = [...text.matchAll(WORD)].filter((m) => m[0].length >= 3).map((m) => ({ word: m[0], start: m.index!, end: m.index! + m[0].length }));
  if (!words.length) return [];
  // Math.round matches Dart's round() for positive numbers.
  const count = Math.min(6, Math.max(1, Math.round(words.length / 4)));
  return Array.from({ length: count }, (_, i) => words[Math.floor(((i + 0.5) * words.length) / count)]);
}

/** Each word cut down to its first letter, with the punctuation kept. */
export const initials = (text: string) => text.replace(WORD, (w) => w[0]);

/** The same order each time for the same verse. */
export function shuffled(n: number, seed: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  let s = seed >>> 0 || 1;
  const next = () => {
    // xorshift32
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** The words of a verse, for putting back in order (a long verse is not offered). */
export function wordsOf(text: string): string[] {
  const w = text.split(/\s+/).filter(Boolean);
  return w.length >= 3 && w.length <= 30 ? w : [];
}

export interface Typed {
  /** Each word of the verse: right, wrong, or not reached yet. */
  words: { word: string; state: 'right' | 'wrong' | 'todo' }[];
  right: number;
  total: number;
}

const bare = (w: string) => w.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’]/g, "'");

/**
 * Checks a verse typed from memory, word by word. With [firstLetters], only
 * the first letter of each word is typed, run together or with spaces.
 */
export function checkTyped(text: string, typed: string, firstLetters = false): Typed {
  const verse = [...text.matchAll(WORD)].map((m) => m[0]);
  const given = firstLetters
    ? [...bare(typed).replace(/[^\p{L}]/gu, '')]
    : [...typed.matchAll(WORD)].map((m) => bare(m[0]));
  let right = 0;
  const words = verse.map((word, i) => {
    if (i >= given.length) return { word, state: 'todo' as const };
    const ok = firstLetters ? bare(word)[0] === given[i] : bare(word) === given[i];
    if (ok) right++;
    return { word, state: ok ? ('right' as const) : ('wrong' as const) };
  });
  return { words, right, total: verse.length };
}

/** How well a verse is known, from 0 to 1, by its box (MEMORY_GAPS has 7). */
export const mastery = (box: number) => Math.max(0, Math.min(1, box / 6));
