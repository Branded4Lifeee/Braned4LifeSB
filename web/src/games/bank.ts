// The question bank (tool/games/build_games.py), and picking from it.
import data from './bank.json';
import type { Place } from './host';

export type Mc = { prompt: string; sub?: string; options: string[]; right: number; ref: string };
interface Bank {
  books: [id: number, code: string, name: string, chapters: number][];
  verses: Record<string, [string, string][]>;
  art: [n: number, title: string, ref: string][];
  cards: [kind: 'person' | 'place' | 'object', name: string, chapter: string, art: number, line: string][];
  temple: [what: string, of: 'stone' | 'cedar' | 'gold', n: number, ref: string, text: string][];
  rooms: [key: string, name: string, chapter: string, line: string, clues: [string, string][]][];
  sayings: [say: string, letters: string, beats: string, means: string, ref: string, about: string][];
  heard: [string, string, string][];
  puzzles: [ref: string, text: string, word: string][];
}
export const BANK = data as unknown as Bank;
export const HEROES = [6, 15, 31, 36, 38, 44, 46, 52, 57, 58, 59, 61, 63, 64, 68, 69, 75, 78, 82, 84, 88, 91, 92, 93];

const byCode = new Map(BANK.books.map((b) => [b[1], b]));
export const nameOf = (code: string) => byCode.get(code)![2];
/** "GEN 1:3" as "Genesis 1:3". */
export const named = (ref: string) => ref.replace(/^\S+/, (c) => (c === 'PSA' ? 'Psalm' : nameOf(c)));
export function placeOf(ref: string): Place {
  const [, code, c, v] = /^(\S+) (\d+)(?::(\d+))?/.exec(ref)!;
  return { book: byCode.get(code)![0], chapter: Number(c), verse: v ? Number(v) : undefined };
}
export const readKey = (ref: string) => {
  const p = placeOf(ref);
  return `${p.book}.${p.chapter}`;
};

export type Dice = () => number;
export function shuffled<T>(list: readonly T[], dice: Dice = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const some = <T>(list: readonly T[], n: number, dice?: Dice) => shuffled(list, dice).slice(0, n);

export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
