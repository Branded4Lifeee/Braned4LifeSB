// What the rooms ask of whatever shows them: the website's page
// (lib/Rooms.svelte) or the app's window (app.ts, inside lib/rooms/).
// Nothing else in this folder may reach for the network or the page around it.
export { t } from '../lib/i18n/index.svelte';
export { msg } from '../lib/i18n/msg';
import { setWordsOf, tongue } from './words';
import { LIBROS } from '../lib/i18n/libros';
export { tongue };
import type { Checked } from './parts/claims';
import type { KeptWall, Pin, Wall } from './wall';
import { binned, NO_BIN, watched, type Bin } from './care';

export interface Place {
  book: number;
  chapter: number;
  verse?: number;
}
export interface BookName {
  id: number;
  code: string;
  name: string;
  section: string;
  chapters: number;
}
export interface Story {
  id: string;
  title: string;
  from: string;
  frames: string[];
}
/** What a room was opened with: a picture or words shared from another app, a chapter, or how long there is. */
export interface Given {
  text?: string;
  picture?: Blob;
  place?: Place;
  minutes?: number;
  /** A teaching someone else had checked. */
  claims?: Checked[];
  /** Something to pin on the study wall. */
  pin?: Pick<Pin, 'k' | 't' | 's' | 'ref'>;
  /** A wall someone shared. */
  wall?: { title: string; wall: Wall };
  /** A prayer someone shared. */
  prayer?: { title: string; text: string };
}
/** What "Set it up for someone" sets on the other device (notes/EASY.md). */
export interface Ease {
  /** Larger text and buttons, stronger contrast, nothing that moves. */
  big: boolean;
  contrast: boolean;
  calm: boolean;
  /** How fast the reading goes, 1 as recorded. */
  speed: number;
  /** The room the app opens in: 'onebutton', 'pictures' or '' for Today. */
  start: string;
  /** The reading goes on by itself when the app is opened. */
  goOn: boolean;
}
export interface Host {
  /** Inside the Android app. */
  app: boolean;
  calm: boolean;
  /** Kids mode is on. */
  kids: boolean;
  /** What came after # in the link that opened the page, if anything. */
  link: string | null;
  country: string | null;
  books: BookName[];
  /** The numbered verses of a chapter, each on one line: in the language of the rooms' words, or the one asked for. */
  verses(book: number, chapter: number, lang?: string): Promise<{ n: number; text: string; /** Its place in the chapter, as recordings count. */ o: number }[]>;
  open(place: Place): void;
  /** Another part of the app by its name in the menu, such as "games". */
  visit(view: string): void;
  /** What the rooms keep on this device, as one text; null at first. */
  state: string | null;
  save(state: string): void;
  /** Recordings, kept on this device by name. */
  keep(name: string, file: Blob): Promise<void>;
  kept(name: string): Promise<Blob | null>;
  drop(name: string): Promise<void>;
  /** The names of all of them. */
  keptNames(): Promise<string[]>;
  /** Deletes at once what was waiting to be deleted (care.ts). */
  empty?(): Promise<void>;
  // What "Keep it safe" asks for (notes/CARE.md).
  /** Notes, prayers and lists deleted outside the rooms, newest first. */
  gone(): Promise<{ id: string; what: string; text: string; at: number }[]>;
  /** Puts one back; null deletes them all for good. */
  bringBack(id: string | null): Promise<boolean>;
  /** Asks for the phone's fingerprint, face or screen lock; null where there is none. */
  unlock(title: string): Promise<boolean | null>;
  /** When the daily reading reminder comes, in minutes after midnight, after setting it to [to]; undefined where there is none. */
  daily(to?: number | null): Promise<number | null | undefined>;
  /** What can be kept for when there is no connection. */
  takes(): Promise<{ id: string; title: string; mb: number; have: boolean; share: number | null }[]>;
  take(id: string): Promise<void>;
  /** An engraving's address. */
  art(n: number, large?: boolean): string;
  storyArt(id: string): string;
  stories(): Promise<Story[]>;
  /** Prayers answered in the prayer journal, newest last. */
  answered(): Promise<{ text: string; day: string }[]>;
  share(text: string): Promise<boolean>;
  shareFile(file: Blob, name: string): Promise<void>;
  say(text: string, lang?: string, rate?: number): Promise<void>;
  hush(): void;
  here(): Promise<{ lat: number; lon: number } | null>;
  /** Steps counted by the phone since it was started; null where it cannot count. */
  steps(): Promise<number | null>;
  /** The apps on this phone; empty on the website. */
  apps(): Promise<{ id: string; name: string }[]>;
  launch(id: string): void;
  /** One note on this device at a time to come, and again [every] so many days; false if it may not. */
  remind(key: string, at: number, title: string, words: string, every?: number): Promise<boolean>;
  /** Whom the call button on the home screen rings; with [add], asks the phone to put it there. */
  callButton(name: string, phone: string, add: boolean): Promise<boolean>;
  /** The lamp on the home screen (Porch light): on or off, and for whom; with [add], asks the phone to put it there. */
  porch(on: boolean, name: string, add: boolean): Promise<boolean>;
  /** Places the phone watches for, in place of the ones before; false if it may not. The website cannot. */
  nearby(places: { id: string; name: string; lat: number; lon: number; far: number }[], say: { title: string; words: string; call: string; phone: string }, kind?: 'stones'): Promise<boolean>;
  /** Asks the site's server. */
  api(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<{ status: number; data: any }>;
  /** The address of a picture or a sound of "Sight and sound" (web/public/pictures); null without a connection. */
  sight(name: string): Promise<string | null>;
  /** A recording someone sent, by its address on the server. */
  fetchFile(path: string): Promise<Blob | null>;
  sabbath(until: number | null): void;
  /** Until when the Bible page is "taken away" (No Bible for a week), after setting it to [until]; 0 when it is not. */
  taken(until?: number): Promise<number>;
  /** How many chapters have been read in all. */
  chapters(): Promise<number>;
  /** Until when it rests; 0 when it does not. */
  resting: number;
  given: Given | null;
  /** In the app: what each page is for, how it works and an example. */
  help?: Record<string, string[]>;
  // What Every day fills a session from (notes/DAILY.md).
  /** The place of the verse of the day. */
  verse(): Promise<string | null>;
  /** Today's part of the plan being read, or the chapter the reader was last in. */
  reading(): Promise<{ plan: string | null; chapters: Place[] }>;
  /** Ticks a chapter as read, and the plan's day when that completes it. */
  read(place: Place): Promise<void>;
  /** Verses learned by heart that wait for practice, the longest waiting first. */
  due(): Promise<Place[]>;
  /** Every verse being learned by heart, the soonest due first. */
  learning(): Promise<Place[]>;
  practised(place: Place, knew: boolean): Promise<void>;
  learn(places: Place[]): Promise<void>;
  /** Prayers still waiting for an answer. */
  praying(): Promise<string[]>;
  /** Counts today as a day with the Bible; days in a row, today included. */
  streak(): Promise<number>;
  /** Leaves questions for Siege's "Things to remember", from tomorrow on. */
  remember(title: string, cards: { q: string; a: string; ref: string }[]): Promise<void>;
  photo(from: 'camera' | 'album'): Promise<Blob | null>;
  /** Ride mode: the station, the reading aloud, its next chapter, or silence; 'soft' while someone speaks and 'loud' after; 'taps' says whether the next button of a headset was pressed. False when it cannot be heard. */
  ride(what: 'radio' | 'read' | 'next' | 'stop' | 'soft' | 'loud' | 'taps', place?: Place): Promise<boolean>;
  /** How this device is set for easier use, after making [change] to it. */
  ease(change?: Partial<Ease>): Promise<Ease>;
  /** Keeps the screen from sleeping. */
  awake(on: boolean): void;
  // What "Make it and keep it" asks for (notes/KEEP.md).
  /** What the reader marked in a book; null when their notes stayed locked. */
  marks(book: number): Promise<{ chapter: number; verse: number; highlight: number | null; note: string }[] | null>;
  /** One of the app's own files: "fonts/Spectral-Regular.ttf", "sounds/fire.mp3" or "art/thumb/015.webp". */
  asset(name: string): Promise<Blob | null>;
  /** The sermons kept on this device, newest first: notes, and what Siege heard last. */
  sermons(): Promise<{ title: string; date: string; text: string }[]>;
  /** Words in Siege's own voice, as a sound file made on the device; null where it cannot. */
  recorded(words: string): Promise<Blob | null>;
  /** Every engraving, by its number. */
  engravings(): Promise<{ n: number; title: string }[]>;
  /** The verses a verse is linked with, as "ROM 5:8". */
  links(place: Place): Promise<string[]>;
  /** A verse's own Hebrew or Greek words, in their order, with how each sounds and what it means. */
  original(place: Place): Promise<{ t: string; say: string; gloss: string }[]>;
  /** People and places whose name is like this. */
  names(like: string): Promise<{ name: string; about: string }[]>;
  /** The study walls, which follow the account. */
  walls(): Promise<KeptWall[]>;
  saveWall(wall: KeptWall): Promise<void>;
  dropWall(id: string): Promise<void>;
  /** Writes an address to the tag held to the phone; waits until one is. */
  tag(url: string): Promise<'done' | 'none' | 'off' | 'locked' | 'small' | 'failed' | 'stopped'>;
  tagStop(): void;
  /** The site's own address, ending in /StudyBible/. */
  site: string;
}

/** The engravings there is a large copy of. The website has no small one of these. */
const LARGE = new Set([6, 15, 31, 36, 38, 44, 46, 52, 57, 58, 59, 61, 63, 64, 68, 69, 75, 78, 82, 84, 88, 91, 92, 93]);
export const artPath = (n: number, large = false, small = false) => `art/${LARGE.has(n) && (large || (!host?.app && !small)) ? 'hero' : 'thumb'}/${String(n).padStart(3, '0')}.webp`;

export let host: Host;
let state: Record<string, unknown> = {};
/** Call it before the rooms are shown; in Spanish their words are fetched first. */
export async function setHost(h: Host, lang = 'en') {
  await setWordsOf(lang).catch(() => {});
  const verses = h.verses.bind(h);
  h.verses = (book, chapter, asked) => verses(book, chapter, asked ?? tongue());
  if (tongue() === 'es') h.books = h.books.map((b) => ({ ...b, name: LIBROS[b.code] ?? b.name }));
  host = h;
  try {
    state = JSON.parse(h.state ?? '{}') ?? {};
  } catch {
    state = {};
  }
  watched(h, { get: recall, put });
}
export const recall = <T>(key: string, first: T): T => (key in state ? (state[key] as T) : first);
let timer: ReturnType<typeof setTimeout> | null = null;
export function put(key: string, value: unknown) {
  const bin = binned(recall<Bin>('bin', NO_BIN), key, state[key], value);
  if (bin) state.bin = bin;
  state[key] = value;
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
/** Writes what waits to be written, at once. */
export function flush() {
  if (!timer) return;
  clearTimeout(timer);
  timer = null;
  host.state = JSON.stringify(state);
  host.save(host.state);
}
/** Everything the rooms keep, for "Bring it back". */
export const everything = () => state;

/** "2SA 7:16" as a place, with the verse it ends on. */
export function placeOf(ref: string): Place | null {
  const m = /^(\w{3}) (\d+)(?::(\d+))?/.exec(ref);
  const b = m && host.books.find((x) => x.code === m[1]);
  return m && b ? { book: b.id, chapter: Number(m[2]), verse: m[3] ? Number(m[3]) : undefined } : null;
}
/** "2 Samuel 7:16". */
export function named(ref: string): string {
  const p = placeOf(ref);
  if (!p) return ref;
  const name = host.books.find((b) => b.id === p.book)!.name.replace(/^Psalms$/, 'Psalm').replace(/^Salmos$/, 'Salmo');
  return `${name} ${p.chapter}${p.verse ? `:${p.verse}` : ''}`;
}
export async function wordsOf(ref: string): Promise<string> {
  const p = placeOf(ref);
  if (!p) return '';
  const all = await host.verses(p.book, p.chapter);
  return all.find((v) => v.n === (p.verse ?? 1))?.text ?? '';
}
/** "Psalm 23:1-6" or "Rom 8.28", as typed, to a place and the verse it ends on. */
export function typed(text: string): (Place & { to?: number }) | null {
  const m = /^\s*(\d?\s*\p{L}[\p{L}\s]*?)\.?\s*(\d+)(?:\s*[:.,]\s*(\d+)(?:\s*[-–]\s*(\d+))?)?\s*$/u.exec(text);
  if (!m) return null;
  const tight = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}|\s+/gu, '');
  const name = tight(m[1]);
  const book = host.books.find((b) => tight(b.name) === name || b.code.toLowerCase() === name) ?? host.books.find((b) => name.length > 1 && tight(b.name).startsWith(name));
  const chapter = Number(m[2]);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  const verse = m[3] ? Number(m[3]) : undefined;
  return { book: book.id, chapter, verse, to: m[4] ? Math.max(Number(m[4]), verse!) : verse };
}
/** A place as "PSA 23:1". */
export const refAt = (p: Place) => `${host.books.find((b) => b.id === p.book)?.code} ${p.chapter}${p.verse ? `:${p.verse}` : ''}`;
export const openRef = (ref: string) => {
  const p = placeOf(ref);
  if (p) host.open(p);
};
/** A day as "2026-12-23", by this device's clock. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole days from one ISO day to another. */
export const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
