// What the pages of "Memorize it" share (notes/HEART.md): what is being
// learned, the words that slip, and how close what was said came to the verse.
// All of it stays on this device.
import { host, isoDay, msg, named, wordsOf } from './host';
import { keep } from './keep.svelte';
import tracks from './content/tracks.json';

export interface TrackLine { x: string; at: number; end: number; w: number[]; you?: 1 }
/** say: where the first half, the second half and the end are in say-<id>.mp3. */
export interface Track { id: string; ref: string; bpm: number; end: number; lines: TrackLine[]; say: [number, number, number] }
export const TRACKS = tracks as unknown as Track[];
export const trackOf = (ref: string) => TRACKS.find((x) => x.ref === ref);

/** One verse for each fight, a week each. */
export const FIGHTS: { ref: string; name: string; when: string; art: number }[] = [
  { ref: 'JAS 1:19', name: msg('Anger'), when: msg('Say it before you answer.'), art: 63 },
  { ref: 'ISA 41:10', name: msg('Fear'), when: msg('Say it when your chest gets tight.'), art: 52 },
  { ref: 'GAL 5:16', name: msg('Lust'), when: msg('Say it, then leave the room.'), art: 69 },
  { ref: 'JAS 4:6', name: msg('Pride'), when: msg('Say it when you want the last word.'), art: 44 },
  { ref: 'PSA 34:18', name: msg('Despair'), when: msg('Say it when it is dark.'), art: 91 },
  { ref: '1CO 10:13', name: msg('Temptation'), when: msg('Say it, and look for the door.'), art: 46 },
  { ref: 'ROM 8:1', name: msg('Shame'), when: msg('Say it when the past talks.'), art: 88 },
  { ref: 'PHP 4:6', name: msg('Worry'), when: msg('Say it when your mind will not stop.'), art: 36 },
  { ref: 'DEU 31:8', name: msg('Loneliness'), when: msg('Say it in the empty house.'), art: 31 },
  { ref: 'EPH 4:32', name: msg('Bitterness'), when: msg('Say it when their name comes up.'), art: 61 },
  { ref: '2CO 12:9', name: msg('Weakness'), when: msg('Say it when you have nothing left.'), art: 78 },
  { ref: '1JN 1:9', name: msg('After a fall'), when: msg('Say it on the way back up.'), art: 75 },
];

export interface Heart {
  /** The verse last chosen on any of the pages. */
  at: string;
  /** For each verse, the words that were missed, by their place in it, and how often. */
  slips: Record<string, Record<number, number>>;
  /** Your own recordings, by verse. */
  voice: Record<string, { id: string; secs: number; day: string }>;
  /** Whole chapters: how many of the pieces are known. */
  chapters: Record<string, number>;
  /** The twelve weeks: the day they began, and the steps done, as "0.3". */
  since: string;
  steps: Record<string, 1>;
  /** The verse that loses a word a day, and the day it was whole. */
  fade: { ref: string; from: string } | null;
}
export const heart = () => keep<Heart>('heart', { at: '', slips: {}, voice: {}, chapters: {}, since: '', steps: {}, fade: null });

const WORD = /\p{L}+(?:['’]\p{L}+)*/gu;
export const bare = (w: string) => w.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '');
/** A verse as its words, each with what stands before the next one. */
export function split(text: string): { word: string; after: string }[] {
  const found = [...text.matchAll(WORD)];
  return found.map((m, i) => ({ word: (i ? '' : text.slice(0, m.index)) + m[0], after: text.slice(m.index! + m[0].length, found[i + 1]?.index ?? text.length) }));
}

function near(a: string, b: string): boolean {
  if (a === b) return true;
  const most = Math.min(a.length, b.length) >= 7 ? 2 : Math.min(a.length, b.length) >= 4 ? 1 : 0;
  if (!most || Math.abs(a.length - b.length) > most) return false;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= most;
}

/**
 * Which words of [text] were in what was [said], in their order. A machine
 * wrote it down, so a letter or two may be off, and words in between are let go.
 */
export function heard(text: string, said: string): boolean[] {
  const a = split(text).map((x) => bare(x.word).replace(/[^\p{L}]/gu, ''));
  const b = [...said.matchAll(WORD)].map((m) => bare(m[0]));
  const best = Array.from({ length: a.length + 1 }, () => new Int32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = near(a[i], b[j]) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const got = a.map(() => false);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (near(a[i], b[j]) && best[i][j] === best[i + 1][j + 1] + 1) (got[i] = true), i++, j++;
    else if (best[i + 1][j] >= best[i][j + 1]) i++;
    else j++;
  }
  return got;
}
export const share = (got: boolean[]) => (got.length ? got.filter(Boolean).length / got.length : 0);
/** Close enough to go on: nine words in ten. */
export const HAD = 0.88;

/** A verse in two, at the pause nearest its middle: how many words are in the first half. */
export function halfOf(text: string): number {
  const words = split(text);
  const middle = words.length / 2;
  const stops = words.map((w, i) => (/[,;:.!?—]/.test(w.after) ? i + 1 : 0)).filter((n) => n > 1 && n < words.length - 1);
  const best = stops.sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return best && Math.abs(best - middle) <= words.length / 4 ? best : Math.max(1, Math.round(middle));
}
export const joined = (words: { word: string; after: string }[]) => words.map((w) => w.word + w.after).join('').trim();

/** Keeps what was missed, and lets go of what was said right. [from] is where the piece starts in the verse. */
export function note(s: Heart, ref: string, got: boolean[], from = 0) {
  const now = { ...(s.slips[ref] ?? {}) };
  got.forEach((ok, i) => {
    const n = from + i;
    if (!ok) now[n] = Math.min(4, (now[n] ?? 0) + 1);
    else if (now[n]) { if (now[n] > 1) now[n]--; else delete now[n]; }
  });
  if (Object.keys(now).length) s.slips[ref] = now;
  else delete s.slips[ref];
}

/** The same order each time for the same verse: which word goes first, second and so on. */
export function leaving(ref: string, count: number): number[] {
  let x = 2166136261;
  for (const c of ref) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0;
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff;
    const j = Math.floor(x / 65536) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Verses in pieces small enough to learn at one sitting: whole verses, about forty words. */
export function pieces(verses: { n: number; text: string }[], most = 40): { n: number; text: string }[][] {
  const out: { n: number; text: string }[][] = [];
  let size = 0;
  for (const v of verses) {
    const words = v.text.split(' ').length;
    if (!out.length || size + words > most) { out.push([]); size = 0; }
    out.at(-1)!.push(v);
    size += words;
  }
  return out;
}

/** The verse in the voice of the tracks when there is one, or this device's own. */
let playing: { stop: () => void } | null = null;
export async function speak(ref: string, part: 0 | 1 | 'all'): Promise<void> {
  hush();
  const track = trackOf(ref);
  const src = track && (await host.sight(`say-${track.id}.mp3`).catch(() => null));
  if (track && src) {
    const [a, b, c] = track.say;
    const ok = await new Promise<boolean>((done) => {
      const sound = new Audio(src);
      const end = part === 0 ? b : c;
      let timer: ReturnType<typeof setInterval>;
      const over = (well: boolean) => { clearInterval(timer); sound.pause(); playing = null; done(well); };
      playing = { stop: () => over(true) };
      sound.onerror = () => over(false);
      sound.onended = () => over(true);
      sound.onloadedmetadata = () => { sound.currentTime = part === 1 ? b : a; void sound.play().catch(() => over(false)); };
      timer = setInterval(() => sound.currentTime >= end - 0.12 && over(true), 40);
    });
    if (ok) return;
  }
  const text = await wordsOf(ref);
  const words = split(text);
  const half = halfOf(text);
  await host.say(joined(part === 0 ? words.slice(0, half) : part === 1 ? words.slice(half) : words), 'en', 0.92);
}
export function hush() {
  playing?.stop();
  playing = null;
  host.hush();
}
/** How many words the first half of the verse has, in the voice that will say it. */
export function halfAt(ref: string, text: string): number {
  const track = trackOf(ref);
  if (!track) return halfOf(text);
  // The first time through the verse on the track, up to where the listener takes over.
  const mine = track.lines.findIndex((l) => l.you);
  const second = track.lines.filter((l) => l.you).map((l) => l.x);
  const from = track.lines.slice(0, mine).findIndex((l) => l.x === second[0]);
  return split(track.lines.slice(1, from).map((l) => l.x).join(' ')).length;
}
export const nameOf = (ref: string) => named(ref);
export const today = () => isoDay();
