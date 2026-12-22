// The question bank (tool/games/build_games.py), and picking from it.
import data from './bank.json';
import type { Place } from './host';

export type Mc = { prompt: string; sub?: string; options: string[]; right: number; ref: string };
interface Bank {
  books: [id: number, code: string, name: string, chapters: number][];
  questions: string[][];
  verses: Record<string, [string, string][]>;
  said: [ref: string, words: string, who: string, kind: string][];
  myths: [string, string, string][];
  truths: [string, string][];
  names: [string, 'p' | 'k', string][];
  events: [string, string][];
  places: [what: string, where: string, lat: number, lon: number, ref: string][];
  art: [n: number, title: string, ref: string][];
  roads: [key: string, who: string, art: number, sound: string, ref: string, steps: [string, string[], number, string, string, string][]][];
  cards: [kind: 'person' | 'place' | 'object', name: string, chapter: string, art: number, line: string][];
  scrolls: [chapter: string, riddle: string, about: string, ref: string, text: string][];
  tasks: [string, string, string][];
  temple: [what: string, of: 'stone' | 'cedar' | 'gold', n: number, ref: string, text: string][];
  rooms: [key: string, name: string, chapter: string, line: string, clues: [string, string][]][];
  torn: [ref: string, text: string, gone: string[], other: string[]][];
  build: [ref: string, lang: 'he' | 'el', tiles: [string, string, string][], text: string][];
  sayings: [say: string, letters: string, beats: string, means: string, ref: string, about: string][];
  heard: [string, string, string][];
  pairs: [string, string, string, string, number][];
  puzzles: [ref: string, text: string, word: string][];
  map: { coast: number[][]; river: number[][]; lake: number[][] };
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
/** The same numbers from the same seed, so a day or a challenge is one game for everybody. */
export function diceOf(seed: number): Dice {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(list: readonly T[], dice: Dice = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const some = <T>(list: readonly T[], n: number, dice?: Dice) => shuffled(list, dice).slice(0, n);

function mc(prompt: string, right: string, wrong: string[], ref: string, dice?: Dice, sub?: string): Mc {
  const options = shuffled([right, ...wrong], dice);
  return { prompt, sub, options, right: options.indexOf(right), ref };
}
export const fromQuestion = (q: string[], dice?: Dice) => mc(q[1], q[2], q.slice(3), q[0], dice);

/** Who said it. The other three are of the same Testament where they can be. */
export function whoSaid(dice?: Dice, row = some(BANK.said, 1, dice)[0]): Mc {
  const old = placeOf(row[0]).book < 40;
  const others = [...new Set(BANK.said.filter((s) => s[2] !== row[2] && placeOf(s[0]).book < 40 === old).map((s) => s[2]))];
  return mc(`“${row[1]}”`, row[2], some(others, 3, dice), row[0], dice);
}

/** Five or more questions on one book, the hand-written ones first. */
export function bossOf(code: string, dice?: Dice): Mc[] {
  const out = shuffled(BANK.questions.filter((q) => q[0].startsWith(`${code} `)), dice).map((q) => fromQuestion(q, dice));
  const verses = shuffled(BANK.verses[code] ?? [], dice);
  const common = /^(that|with|this|from|have|will|your|they|them|their|when|what|were|shall|then|there|which|into|upon|even|also|those|these|because|said|says|and|the|for|but|not|you|his|her|who|all|was|are|has|had|him|our)$/i;
  const pick = (s: string) => [...s.matchAll(/\b[a-z]{4,10}\b/g)].filter((m) => !common.test(m[0]));
  for (const [at, text] of verses) {
    if (out.length >= 8) break;
    const words = pick(text);
    if (!words.length) continue;
    const gone = words.sort((a, b) => b[0].length - a[0].length)[Math.floor((dice ?? Math.random)() * Math.min(3, words.length))];
    const wrong = some([...new Set(BANK.books.flatMap((b) => (BANK.verses[b[1]] ?? []).slice(0, 2)).flatMap((v) => pick(v[1]).map((m) => m[0])))].filter((w) => w !== gone[0] && Math.abs(w.length - gone[0].length) < 3 && !text.includes(w)), 3, dice);
    out.push(mc(`${text.slice(0, gone.index)}_____${text.slice(gone.index + gone[0].length)}`, gone[0], wrong, `${code} ${at}`, dice));
  }
  return out;
}
/** The engraving nearest a book, for its scene. */
export function artFor(code: string): number {
  const id = placeOf(`${code} 1`).book;
  return [...BANK.art].sort((a, b) => Math.abs(placeOf(a[2]).book - id) - Math.abs(placeOf(b[2]).book - id))[0][0];
}
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
