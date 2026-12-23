// What the rooms ask of whatever shows them: the website's page
// (lib/Rooms.svelte) or the app's window (app.ts, inside lib/rooms/).
// Nothing else in this folder may reach for the network or the page around it.
export { t } from '../lib/i18n/index.svelte';
export { msg } from '../lib/i18n/msg';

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
export interface Host {
  /** Inside the Android app. */
  app: boolean;
  calm: boolean;
  country: string | null;
  books: BookName[];
  /** The numbered verses of a chapter, each on one line. */
  verses(book: number, chapter: number): Promise<{ n: number; text: string }[]>;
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
  /** An engraving's address. */
  art(n: number, large?: boolean): string;
  storyArt(id: string): string;
  stories(): Promise<Story[]>;
  /** Prayers answered in the prayer journal, newest last. */
  answered(): Promise<{ text: string; at: number }[]>;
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
  /** One note on this device at a time to come; false if it may not. */
  remind(key: string, at: number, title: string, words: string): Promise<boolean>;
  /** Asks the site's server. */
  api(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<{ status: number; data: any }>;
  /** A recording someone sent, by its address on the server. */
  fetchFile(path: string): Promise<Blob | null>;
  sabbath(until: number | null): void;
  /** The site's own address, ending in /StudyBible/. */
  site: string;
}

export let host: Host;
let state: Record<string, unknown> = {};
export function setHost(h: Host) {
  host = h;
  try {
    state = JSON.parse(h.state ?? '{}') ?? {};
  } catch {
    state = {};
  }
}
export const recall = <T>(key: string, first: T): T => (key in state ? (state[key] as T) : first);
let timer: ReturnType<typeof setTimeout> | null = null;
export function put(key: string, value: unknown) {
  state[key] = value;
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 250);
}
/** Writes what waits to be written, at once. */
export function flush() {
  if (!timer) return;
  clearTimeout(timer);
  timer = null;
  host.save(JSON.stringify(state));
}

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
  const name = host.books.find((b) => b.id === p.book)!.name.replace(/^Psalms$/, 'Psalm');
  return `${name} ${p.chapter}${p.verse ? `:${p.verse}` : ''}`;
}
export async function wordsOf(ref: string): Promise<string> {
  const p = placeOf(ref);
  if (!p) return '';
  const all = await host.verses(p.book, p.chapter);
  return all.find((v) => v.n === (p.verse ?? 1))?.text ?? '';
}
export const openRef = (ref: string) => {
  const p = placeOf(ref);
  if (p) host.open(p);
};
/** A day as "2026-12-23", by this device's clock. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Whole days from one ISO day to another. */
export const daysTo = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
