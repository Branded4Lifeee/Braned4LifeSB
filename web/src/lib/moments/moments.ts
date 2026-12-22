// The quick wins (lib/moments/moments.dart in the app): small pages for one
// moment or one question. What they show is in moments.json, written by
// tool/build_moments.py, a copy of the app's assets/moments.json (tests check
// they match). Verses are named there and read from the site's own Bible.
import data from './moments.json';
import { chapter, type Book, type Verse } from '../data';
import type { Place } from '../settings.svelte';
import { resolveRef } from '../refs';

export interface Measure {
  id: string;
  match: string;
  kind: 'm' | 'g' | 'l' | 'day';
  one: number;
  about: string;
  money?: number;
}
export interface HistoryDay {
  month: number;
  day: number;
  year: string;
  what: string;
  /** b: a Bible date worked out by scholars; c: church history; t: the traditional date. */
  kind: string;
  ref?: string;
}
export interface Moments {
  night: { psalms: string[]; prayers: string[] };
  breathe: { ref: string; in: string; out: string }[];
  sos: { id: string; title: string; line: string; refs: string[]; prayer: string }[];
  talk: { title: string; ref: string; ask: string; seconds: number }[];
  rest: string[];
  measures: Measure[];
  like: Record<string, [number, string][]>;
  hours: [string, string][];
  cost: { title: string; ref: string; price: string; days: number | null; about: string }[];
  words: [strong: string, lemma: string, say: string, gloss: string, why: string][];
  names: { name: string; means: string; story: string; ref: string }[];
  places: Record<string, [number, number]>;
  walks: { title: string; from: string; to: string; ref: string; about: string }[];
  cities: [string, number, number][];
  history: HistoryDay[];
  lost: Record<string, string>;
  letterNames: string[];
  acrostics: { ref: string; about: string; letters: [number, string][] }[];
  siege: { four: string; inbible: string; differ: string; stress: string; topics: string[] };
  stickers: { ref: string; words: string }[];
  coloring: number[];
  minutes: Record<string, number>;
}
export const MOMENTS = data as unknown as Moments;

// Verses.

/** The words of a verse named "PSA 23:1", on one line. */
export async function wordsAt(ref: string, books: Book[]): Promise<string> {
  const p = resolveRef(ref, books);
  if (!p?.verse) return '';
  const v = (await chapter(p.book, p.chapter)).find((x) => parseInt(x.label, 10) === p.verse);
  return (v?.english ?? '').replace(/\s+/g, ' ').trim();
}

/** The numbered verses of a chapter that have words. */
export async function versesOf(p: Pick<Place, 'book' | 'chapter'>): Promise<Verse[]> {
  return (await chapter(p.book, p.chapter)).filter((v) => parseInt(v.label, 10) > 0 && v.english.trim());
}

/** Late enough that the 3 a.m. page is the first thing to offer. */
export const smallHours = (now = new Date()) => now.getHours() >= 22 || now.getHours() < 5;

// Time to finish.

export const minutesFor = (book: number) => MOMENTS.minutes[book] ?? 0;
export const TIMES = [5, 15, 30, 60];

// Tap any number.

const SMALL: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const PART: Record<string, number> = { half: 1 / 2, third: 1 / 3, quarter: 1 / 4, fourth: 1 / 4, fifth: 1 / 5, sixth: 1 / 6, tenth: 1 / 10 };

/** The number in words or figures: "three hundred" is 300, "two and a half" 2.5. */
export function numberOf(words: string): number | null {
  const figures = words.replace(/,/g, '');
  if (/^\d+$/.test(figures)) return Number(figures);
  let total = 0;
  let part = 0;
  let any = false;
  for (const w of words.toLowerCase().split(/[\s-]+/)) {
    if (w === 'and' || w === 'a' || w === 'an') continue;
    any = true;
    if (w in SMALL) part += SMALL[w];
    else if (/^[\d,]+$/.test(w)) part += Number(w.replace(/,/g, ''));
    else if (w === 'hundred') part = (part || 1) * 100;
    else if (w === 'thousand') {
      total += (part || 1) * 1000;
      part = 0;
    } else if (w === 'half') part += 0.5;
    else return null;
  }
  return any ? total + part : 1;
}

const NUM = `(?:[\\d,]*\\d|${Object.keys(SMALL).join('|')}|hundred|thousand)`;
const UNITS = MOMENTS.measures.map((m) => m.match).join('|');
const HOURS = MOMENTS.hours.map(([h]) => h).join('|');
const FIND = new RegExp(
  `(?<![\\w,-])(?:(?:(an?|one|two|three)[ -](half|third|quarter|fourth|fifth|sixth|tenth)s? of an? |(half an?|a quarter|a half|half) |(${NUM}(?:(?:[ -]| and )${NUM})*(?: and a half)?) |(an?) )(${UNITS})|(${HOURS})( of the night)?|(Sabbath day[’']s journey))\\b`,
  'gi',
);
// "A log" is firewood and "a bath" is a wash, so these need a number.
const NEEDS_NUMBER = new Set(['log', 'bath', 'span', 'cor']);

export interface Tapped {
  text: string;
  measure?: Measure;
  amount?: number;
  hour?: string;
}

/** Text cut into plain pieces and measures that can be tapped. */
export function measuresIn(text: string): Tapped[] {
  const out: Tapped[] = [];
  let from = 0;
  for (const m of text.matchAll(FIND)) {
    const [all, top, bottom, part, number, one, unit, hour, night, journey] = m;
    let piece: Tapped | null = null;
    if (hour) {
      const said = MOMENTS.hours.find(([h]) => h === hour.toLowerCase())![1];
      piece = { text: all, hour: night ? said.replace('in the morning', 'at night') : said };
    } else if (journey) piece = { text: all, measure: { id: 'journey', match: '', kind: 'm', one: 914, about: 'As far as the rabbis let anyone walk on the Sabbath: 2,000 cubits.' }, amount: 1 };
    else {
      const measure = MOMENTS.measures.find((x) => new RegExp(`^(?:${x.match})$`, 'i').test(unit))!;
      if (one && NEEDS_NUMBER.has(measure.id)) continue;
      const amount = top ? (SMALL[top.toLowerCase()] ?? 1) * PART[bottom.toLowerCase()] : part ? (/quarter/i.test(part) ? 0.25 : 0.5) : number ? numberOf(number) : 1;
      if (amount) piece = { text: all, measure, amount };
    }
    if (!piece) continue;
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push(piece);
    from = m.index + all.length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

/** Whether a book is in the New Testament, where talents and minas are money. */
const isNew = (book: number) => book >= 55 && book <= 81;

export type Size = { unit: string; value: number };
export interface Reckoned {
  us: Size | null;
  metric: Size | null;
  /** Days of work, for money. */
  days: number | null;
  /** An everyday thing of about this size, and how many of them. */
  like: { what: string; times: number } | null;
}

/** What a measure comes to today. */
export function reckon(m: Measure, amount: number, book: number): Reckoned {
  if (m.kind === 'day' || (m.money && isNew(book))) return { us: null, metric: null, days: amount * (m.kind === 'day' ? 1 : m.money!), like: null };
  const base = amount * m.one;
  const pick = (steps: [number, string, number][]): Size => {
    const [, unit, per] = steps.find(([from]) => base >= from) ?? steps[steps.length - 1];
    return { unit, value: base / per };
  };
  const us =
    m.kind === 'm' ? pick([[1609, 'mile', 1609.34], [0.6, 'foot', 0.3048], [0, 'inch', 0.0254]])
    : m.kind === 'g' ? pick([[907185, 'ton', 907185], [453, 'pound', 453.59], [0, 'ounce', 28.35]])
    : pick([[3.7, 'gallon', 3.785], [0, 'cup', 0.2366]]);
  const metric =
    m.kind === 'm' ? pick([[1000, 'kilometer', 1000], [1, 'meter', 1], [0, 'centimeter', 0.01]])
    : m.kind === 'g' ? pick([[1000, 'kilogram', 1000], [0, 'gram', 1]])
    : pick([[1, 'liter', 1], [0, 'milliliter', 0.001]]);
  let like: Reckoned['like'] = null;
  for (const [size, what] of MOMENTS.like[m.kind]) if (base >= size * 0.8) like = { what, times: base / size };
  return { us, metric, days: null, like };
}

/** Rounded the way people say it: 45, 4.5, 0.4. */
export const tidy = (n: number) => (n >= 100 ? Number(n.toPrecision(2)) : n >= 10 ? Math.round(n) : Math.round(n * 10) / 10 || Math.round(n * 100) / 100);

/** Days of work as days, months of 26 working days, or years. */
export function pay(days: number): { unit: 'day' | 'month' | 'year'; value: number } {
  if (days >= 300) return { unit: 'year', value: days / 313 };
  if (days >= 52) return { unit: 'month', value: days / 26 };
  return { unit: 'day', value: days };
}

// Bible over my city.

const RAD = Math.PI / 180;
export const DIRECTIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** The distance in kilometres and the bearing in degrees from one place to another. */
export function between([la1, lo1]: [number, number], [la2, lo2]: [number, number]): { km: number; bearing: number } {
  const [p1, p2, dl] = [la1 * RAD, la2 * RAD, (lo2 - lo1) * RAD];
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const bearing = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
  return { km: 12742 * Math.asin(Math.sqrt(a)), bearing: (bearing + 360) % 360 };
}

/** Where a walk of that length and direction ends when it starts from [here]. */
export function land([la, lo]: [number, number], km: number, bearing: number): [number, number] {
  const [p, d, b] = [la * RAD, km / 6371, bearing * RAD];
  const p2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b));
  const l2 = lo * RAD + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(p2));
  return [p2 / RAD, ((l2 / RAD + 540) % 360) - 180];
}

export const direction = (bearing: number) => DIRECTIONS[Math.round(bearing / 45) % 8];

/** The city in the list nearest a place, if one is close. */
export function nearestCity(at: [number, number], within: number): { name: string; km: number } | null {
  let best: { name: string; km: number } | null = null;
  for (const [name, la, lo] of MOMENTS.cities) {
    const { km } = between(at, [la, lo]);
    if (km <= within && (!best || km < best.km)) best = { name, km };
  }
  return best;
}

// Today in Bible history.

/** Today's date in history, or the next one coming, and how many days away it is. */
export function historyFor(now = new Date()): { entry: HistoryDay; days: number } {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let best = { entry: MOMENTS.history[0], days: Infinity };
  for (const entry of MOMENTS.history) {
    let when = Date.UTC(now.getFullYear(), entry.month - 1, entry.day);
    if (when < today) when = Date.UTC(now.getFullYear() + 1, entry.month - 1, entry.day);
    const days = Math.round((when - today) / 86_400_000);
    if (days < best.days) best = { entry, days };
  }
  return best;
}

// The pace reader.

/** How long a word stays lit at [wpm]: longer at a comma, longer still at the end of a sentence. */
export function pause(word: string, wpm: number): number {
  const beat = 60_000 / wpm;
  const long = Math.max(0, word.length - 7) * beat * 0.06;
  const end = /[.!?][”’"')\]]*$/.test(word) ? beat * 1.6 : /[,;:—][”’"')\]]*$/.test(word) ? beat * 0.9 : 0;
  return beat + long + end;
}
