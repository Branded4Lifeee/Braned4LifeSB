// The smarter page: who is speaking, who "he" is, what kind of sentence it is,
// and the notes beside the text. The facts come from tool/page/build_page.py
// (data/page/) and the words from tool/page/content.py (reading.json, a copy of
// the app's assets/reading.json; tests check they match).
import data from './reading.json';
import { load, type Book, type Verse } from '../data';
import type { Place } from '../settings.svelte';
import { resolveRef } from '../refs';

/** A voice's kind: God, Jesus, a woman, or anyone else. */
export type VoiceKind = 'g' | 'j' | 'f' | 'm';
export type Voices = Record<string, [name: string, kind: VoiceKind]>;
export type Kind = 'p' | 'c' | 'q' | 'w';
type Person = [name: string, chapter: number, verse: number];

export interface PageFacts {
  /** Spoken words: verse, from, to (places in the verse's English) and whose. */
  s?: [number, number, number, number][];
  /** Pronouns: verse, from, to, whether it is certain, and who it may be, likeliest first. */
  p?: [number, number, number, 0 | 1, Person[]][];
  /** Promises, commands, questions and warnings: verse, from, to, kind. */
  k?: [number, number, number, Kind][];
  /** How strongly each verse feels (0 to 9), and whether it is glad (1), sad (-1) or neither. */
  h?: [number, number, number][];
  /** Verses quoting an older book: verse, then the book, chapter, first and last verse quoted. */
  e?: [number, number, number, number, number][];
}

export interface Reading {
  untranslatable: { strong: string; word: string; letters: string; say: string; about: string; english: string[]; refs: string[] }[];
  puns: { ref: string; one: string; two: string; about: string }[];
  families: { root: string; written: string; means: string; words: [strong: string, word: string, letters: string, means: string, ref: string][] }[];
  gospels: [title: string, four: ([number, number, number] | null)[]][];
  claims: { title: string; book: number; chapter: number; verse: string; words: string; refs: string[]; about: string }[];
  josephus: { ref: string; title: string; book: number; chapter: number; verse: string; words: string; about: string }[];
  letters: { code: string; from: string; when: string; to: string; wrong: string; hear: string; start: string }[];
  questions: [ref: string, question: string][];
  chats: [title: string, ref: string, under: string][];
  threads: { title: string; refs: string[] }[];
  travel: string[];
  witnesses: [name: string, voice: number, verses: number][];
  sky: Record<string, [number, Sky][]>;
  canons: { letter: string; name: string; about: string; groups: [title: string, codes: string[]][] }[];
  siege: { detective: string; witness: string; thread: string; margin: string };
}
export const READING = data as unknown as Reading;

const canon = (book: number) => book <= 39 || (book >= 55 && book <= 81);

export async function factsOf(book: number, chapter: number): Promise<PageFacts> {
  if (!canon(book)) return {};
  return (await load<Record<string, PageFacts>>(`page/${book}.json`))[chapter] ?? {};
}
export const voicesOf = () => load<Voices>('page/voices.json');
/** Every verse a witness speaks. */
export const saidBy = async (voice: number) =>
  (await load<string[]>(`page/said/${voice}.json`)).map((s) => {
    const [book, chapter, verse] = s.split('.').map(Number);
    return { book, chapter, verse };
  });

// Colours. God is gold and Jesus red; everyone else takes the next colour in
// the order they first speak, so neighbours in a talk never share one.
export const COLORS = 8;
export function colorsOf(facts: PageFacts, voices: Voices): Map<number, string> {
  const out = new Map<number, string>();
  let next = 0;
  for (const [, , , who] of facts.s ?? []) {
    if (out.has(who)) continue;
    const kind = voices[who]?.[1];
    out.set(who, kind === 'g' ? 'var(--voice-god)' : kind === 'j' ? 'var(--voice-jesus)' : `var(--voice-${next++ % COLORS})`);
  }
  return out;
}

export interface Part {
  text: string;
  voice?: number;
  /** The first words of this voice after someone else, or after the story. */
  opens?: boolean;
  kind?: Kind;
  who?: { sure: boolean; names: Person[] };
}

/** One piece of a verse, from [at] in its English, cut where a voice, a pronoun or a kind begins or ends. */
export function partsOf(facts: PageFacts, verse: number, text: string, at: number, on: { voices: boolean; kinds: boolean; who: boolean }): Part[] {
  const end = at + text.length;
  const here = <T extends [number, number, number, ...unknown[]]>(rows: T[] | undefined) => (rows ?? []).filter(([v, a, b]) => v === verse && a < end && b > at);
  const s = on.voices ? here(facts.s) : [];
  const k = on.kinds ? here(facts.k) : [];
  const p = on.who ? here(facts.p) : [];
  if (!s.length && !k.length && !p.length) return [{ text }];
  const cuts = new Set([at, end]);
  for (const [, a, b] of [...s, ...k, ...p]) for (const x of [a, b]) if (x > at && x < end) cuts.add(x);
  const all = [...cuts].sort((x, y) => x - y);
  return all.slice(0, -1).map((from, i) => {
    const to = all[i + 1];
    const inside = ([, a, b]: [number, number, number, ...unknown[]]) => a <= from && b >= to;
    const said = s.find(inside);
    const he = p.find(inside);
    return {
      text: text.slice(from - at, to - at),
      voice: said?.[3],
      opens: !!said && said[1] === from && opens(facts, said),
      kind: k.find(inside)?.[3],
      who: he && { sure: !!he[3], names: he[4] },
    };
  });
}

/** Whether a spoken piece is the first of a voice: not one already talking in the piece before. */
function opens(facts: PageFacts, piece: [number, number, number, number]): boolean {
  const i = facts.s!.indexOf(piece);
  const before = facts.s![i - 1];
  return !before || before[3] !== piece[3] || piece[0] - before[0] > 1;
}

/** Where each text piece of a verse's lines begins in its English. */
export function placesOf(english: string, texts: string[]): number[] {
  let from = 0;
  return texts.map((x) => {
    const at = Math.max(from, english.indexOf(x, from));
    from = at + x.length;
    return at;
  });
}

// A chapter as a talk.

export interface Bubble {
  /** Null for the story between the words. */
  voice: number | null;
  text: string;
  verse: number;
  last: number;
}

/** The whole chapter, untouched, as a message thread. */
export function bubblesOf(verses: Verse[], facts: PageFacts): Bubble[] {
  const out: Bubble[] = [];
  const add = (voice: number | null, text: string, verse: number) => {
    const words = text.replace(/\s+/g, ' ').trim();
    if (!words) return;
    const last = out[out.length - 1];
    if (last && last.voice === voice && (voice !== null || last.text.length + words.length < 260) && verse - last.last <= 1 && last.text.length < 520) {
      last.text += ` ${words}`;
      last.last = verse;
    } else out.push({ voice, text: words, verse, last: verse });
  };
  for (const v of verses) {
    const n = parseInt(v.label, 10);
    if (!n) continue;
    let at = 0;
    for (const [, a, b, who] of (facts.s ?? []).filter((x) => x[0] === n).sort((x, y) => x[1] - y[1])) {
      add(null, v.english.slice(at, a), n);
      add(who, v.english.slice(a, b), n);
      at = b;
    }
    add(null, v.english.slice(at), n);
  }
  return out;
}

/** Whose words sit on the right: Jesus, then God, then whoever says the most. */
export function rightOf(bubbles: Bubble[], voices: Voices): number | null {
  const size = new Map<number, number>();
  for (const b of bubbles) if (b.voice !== null) size.set(b.voice, (size.get(b.voice) ?? 0) + b.text.length);
  const all = [...size].sort((a, b) => b[1] - a[1]).map(([v]) => v);
  return all.find((v) => voices[v]?.[1] === 'j') ?? all.find((v) => voices[v]?.[1] === 'g') ?? all[0] ?? null;
}

// The sky over a chapter.

export type Sky = '' | 'day' | 'dawn' | 'dusk' | 'night' | 'dark' | 'rain' | 'storm' | 'sea' | 'fire' | 'dust' | 'glory';

export const skyOf = (code: string, chapter: number): [number, Sky][] => READING.sky[`${code} ${chapter}`] ?? [];
export function skyAt(sky: [number, Sky][], verse: number): Sky {
  let now: Sky = '';
  for (const [from, kind] of sky) if (from <= verse) now = kind;
  return now;
}

// Notes beside a verse.

export type Aside =
  | { kind: 'pun'; verse: number; pun: Reading['puns'][number] }
  | { kind: 'josephus'; verse: number; story: Reading['josephus'][number] }
  | { kind: 'question'; verse: number; question: string }
  | { kind: 'echo'; verse: number; to: Place; last: number; read: boolean }
  | { kind: 'around'; verse: number }
  | { kind: 'ghost'; verse: number; note: string; years: number }
  | { kind: 'who'; verse: number; word: string; sure: boolean; names: Person[] };

const at = (ref: string, code: string, chapter: number) => {
  const m = /^(\S+) (\d+):(\d+)$/.exec(ref);
  return m && m[1] === code && Number(m[2]) === chapter ? Number(m[3]) : null;
};

/** What stands beside the verses of a chapter, by verse. */
export function asidesOf(book: Book, chapter: number, facts: PageFacts, read: { has(key: string): boolean }, on: { margins: boolean; lights: boolean }): Map<number, Aside[]> {
  const out = new Map<number, Aside[]>();
  const add = (a: Aside) => out.set(a.verse, [...(out.get(a.verse) ?? []), a]);
  if (on.lights) for (const [ref, question] of READING.questions) {
    const verse = at(ref, book.code, chapter);
    if (verse) add({ kind: 'question', verse, question });
  }
  if (on.margins) {
    for (const [verse, b, c, v, last] of facts.e ?? []) add({ kind: 'echo', verse, to: { book: b, chapter: c, verse: v }, last, read: read.has(`${b}.${c}`) });
    for (const pun of READING.puns) {
      const verse = at(pun.ref, book.code, chapter);
      if (verse) add({ kind: 'pun', verse, pun });
    }
    for (const story of READING.josephus) {
      const verse = at(story.ref, book.code, chapter);
      if (verse) add({ kind: 'josephus', verse, story });
    }
  }
  return out;
}

/** Old enough to drift back: ten months or more, so last year's Advent returns this Advent. */
export const GHOST_AGE = 300 * 86_400_000;
export const yearsSince = (then: number, now = Date.now()) => Math.max(1, Math.round((now - then) / (365.25 * 86_400_000)));

// The four Gospels.

export const FOUR = ['MAT', 'MRK', 'LUK', 'JHN'];
/** The moment of the harmony a place belongs to, or null. */
export function momentAt(code: string, chapter: number, verse = 1): number | null {
  const g = FOUR.indexOf(code);
  if (g < 0) return null;
  let first: number | null = null;
  for (let i = 0; i < READING.gospels.length; i++) {
    const r = READING.gospels[i][1][g];
    if (!r || r[0] !== chapter) continue;
    if (verse >= r[1] && verse <= r[2]) return i;
    first ??= i;
  }
  return first;
}

// Words as they first looked: no spaces, vowels, accents or lower case.

export function asWritten(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05c7]/g, '')
    .replace(/[\s.,;:·;’‘'“”"()[\]\-—–׃־]/g, '')
    .toLocaleUpperCase('el')
    .replace(/Σ/g, 'Ϲ');
}

// The oldest English Bibles.

export const OLD: { code: string; name: string; year: string }[] = [
  { code: 'wycliffe', name: 'Wycliffe', year: '1395' },
  { code: 'tyndale', name: 'Tyndale', year: '1526' },
  { code: 'geneva', name: 'Geneva Bible', year: '1599' },
];
export async function oldVerse(code: string, p: Place): Promise<string> {
  const all = await load<Record<string, Record<string, string>>>(`old/${code}/${p.book}.json`).catch(() => ({}) as Record<string, Record<string, string>>);
  return all[p.chapter]?.[p.verse ?? 1] ?? '';
}

/** Places named in a list, in reading order, with any that this Bible lacks left out. */
export const placesIn = (refs: string[], books: Book[]) => refs.map((r) => resolveRef(r, books)).filter((p): p is Place => !!p);

/** What a page should start with when it was opened from the text. Read once. */
export const start: { moment?: number; letter?: string; verse?: string; topic?: string } = {};
export function taken<K extends keyof typeof start>(key: K): (typeof start)[K] {
  const v = start[key];
  delete start[key];
  return v;
}
