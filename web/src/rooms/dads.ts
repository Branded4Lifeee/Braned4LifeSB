// What the pages of "Kids and dads" share (notes/DADS.md): the names, the
// recordings and what has been done together. All of it stays on this device,
// and goes to another one only as a file the family sends itself.
import { host, isoDay } from './host';
import { keep } from './keep.svelte';
import content from './content/dads.json';

export interface Night { t: string; ref: string; read: string; say: string }
export interface Talk { who: 'small' | 'big' | 'teen'; t: string; ref: string; x: string; ask: string[] }
export interface Build { t: string; story: string; ref: string; time: string; ages: string; need: string[]; adult: string; steps: string[]; talk: string }
export const NIGHTS = content.nights as Night[];
export const TRUCK = content.truck as Talk[];
export const BUILDS = content.builds as Build[];
export const JAR = content.jar as { q: string; ref: string; a: string }[];
export const VERSES = content.verses as string[];

/** A story on the shelf. story: one of the fifty, or '' for one of your own. */
export interface Tape { id: string; by: string; title: string; story: string; secs: number; day: string }
export interface Nights {
  /** Whose nights these are. */
  child: string;
  by: string;
  /** The recordings, by night from 0. */
  tapes: Record<number, { id: string; secs: number }>;
  /** Here to be heard, since this day. Empty while they are being made. */
  from: string;
  /** The nights already opened. */
  heard: Record<number, 1>;
}
export interface Asked { q: string; day: string; a: string; ref: string; told?: 1 }
export interface Page { day: string; kind: 'said' | 'prayer' | 'story' | 'drawing' | 'tall'; words: string; photo?: string }
export interface Dad {
  by: string;
  kids: string[];
  shelf: Tape[];
  bless: Record<string, { id: string; secs: number; ref: string }>;
  nights: Nights[];
  /** Two homes: the first story and the day it was read. */
  homes: { first: number; day: string } | null;
  since: string;
  /** Said to each other, by week: 1 the child, 2 the parent, 3 both. */
  weeks: Record<number, number>;
  jar: Asked[];
  built: Record<number, string>;
  talked: Record<number, 1>;
  book: Record<string, Page[]>;
}
export const dad = () => keep<Dad>('dad', { by: '', kids: [], shelf: [], bless: {}, nights: [], homes: null, since: '', weeks: {}, jar: [], built: {}, talked: {}, book: {} });

/** Which night it is, from 0, of nights that began on [from]. */
export const nightOf = (from: string, today = isoDay()) => Math.round((Date.parse(today) - Date.parse(from)) / 864e5);

// Two homes, one story ----------------------------------------------------------
/** The story both homes read on [today], from 0: one after the other from the first. */
export const storyOn = (first: number, day: string, today = isoDay(), all = 50) => ((((first + nightOf(day, today)) % all) + all) % all);
/** "S07-261226": the first story and its day, short enough to say on the phone. */
export const codeOf = (h: { first: number; day: string }) => `S${String(h.first + 1).padStart(2, '0')}-${h.day.slice(2).replace(/-/g, '')}`;
export function fromCode(text: string): { first: number; day: string } | null {
  const m = /S?\s*(\d{2})\s*-?\s*(\d{2})(\d{2})(\d{2})\s*$/i.exec(text.trim());
  if (!m) return null;
  const first = Number(m[1]) - 1;
  const day = `20${m[2]}-${m[3]}-${m[4]}`;
  return first >= 0 && first < 50 && !Number.isNaN(Date.parse(day)) && isoDay(new Date(`${day}T12:00:00`)) === day ? { first, day } : null;
}

// Handing recordings to another phone -------------------------------------------
// One file: these eight letters, how long the list is, the list, and then the
// recordings one after the other.
const MARK = 'B4LSHELF';
export interface Packed { kind: 'shelf' | 'nights'; by: string; child: string; items: { n: number; title: string; story: string; secs: number; day: string; type: string; size: number }[] }

export async function pack(head: Omit<Packed, 'items'>, tapes: { id: string; n?: number; title?: string; story?: string; secs: number; day?: string }[]): Promise<Blob> {
  const items: Packed['items'] = [];
  const files: Blob[] = [];
  for (const x of tapes) {
    const file = await host.kept(x.id);
    if (!file) continue;
    files.push(file);
    items.push({ n: x.n ?? 0, title: x.title ?? '', story: x.story ?? '', secs: x.secs, day: x.day ?? isoDay(), type: file.type || 'audio/webm', size: file.size });
  }
  const list = new TextEncoder().encode(JSON.stringify({ ...head, items }));
  const long = new Uint8Array(4);
  new DataView(long.buffer).setUint32(0, list.length);
  return new Blob([MARK, long, list, ...files], { type: 'application/octet-stream' });
}

/** Opens such a file; null when it is something else, or part of it is missing. */
export async function unpack(file: Blob): Promise<{ head: Packed; files: Blob[] } | null> {
  const top = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (top.length < 12 || new TextDecoder().decode(top.subarray(0, 8)) !== MARK) return null;
  const long = new DataView(top.buffer).getUint32(8);
  if (!long || long > 200_000) return null;
  let head: Packed;
  try {
    head = JSON.parse(await file.slice(12, 12 + long).text());
  } catch {
    return null;
  }
  if (!Array.isArray(head?.items) || !head.items.length || head.items.length > 200) return null;
  let at = 12 + long;
  const files: Blob[] = [];
  for (const x of head.items) {
    if (!(x.size > 0) || at + x.size > file.size || !/^(audio|video)\//.test(x.type)) return null;
    files.push(file.slice(at, at + x.size, x.type));
    at += x.size;
  }
  return { head, files };
}
export const minutes = (secs: number) => Math.max(1, Math.round(secs / 60));
export const clock = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;

/** Puts what such a file holds with what is already here. 'full' when this device has no room. */
export async function take(file: Blob, s: Dad): Promise<{ kind: 'shelf' | 'nights'; by: string; n: number; at: number } | 'not one' | 'full'> {
  const got = await unpack(file).catch(() => null);
  if (!got || (got.head.kind !== 'shelf' && got.head.kind !== 'nights')) return 'not one';
  const { kind, by, child, items } = got.head;
  const ids = items.map((_, i) => `dad-${Date.now()}-${i}`);
  try {
    for (const [i, f] of got.files.entries()) await host.keep(ids[i], f);
  } catch {
    for (const id of ids) await host.drop(id).catch(() => {});
    return 'full';
  }
  const from = String(by).slice(0, 40);
  if (kind === 'shelf') s.shelf = [...items.map((x, i) => ({ id: ids[i], by: from, title: String(x.title).slice(0, 80), story: /^\d\d$/.test(x.story) ? x.story : '', secs: Number(x.secs) || 0, day: isoDay() })), ...s.shelf];
  else s.nights = [...s.nights, { child: String(child).slice(0, 40), by: from, tapes: Object.fromEntries(items.map((x, i) => [Number(x.n) || 0, { id: ids[i], secs: Number(x.secs) || 0 }])), from: isoDay(), heard: {} }];
  return { kind, by: from, n: items.length, at: s.nights.length - 1 };
}
