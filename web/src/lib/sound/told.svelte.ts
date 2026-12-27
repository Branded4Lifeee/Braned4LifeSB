// Things said a line at a time, with room between them: echo reading, the
// original first, prayers, stories, the daily drop and one-minute answers
// (lib/sound/telling.dart). Bible verses are cut from the chosen voice's
// recording of the chapter; everything else is the device's own voice.
import { chapter as loadChapter, type Book, type Verse } from '../data';
import { at } from '../base';
import { settings } from '../settings.svelte';
import { resolveRef } from '../refs';
import { hush, say } from '../speech';
import { close as closeListen, decodeTimes, readerFor, voiceById, type Timing } from '../listen.svelte';
import { blocks, parseToken } from '../siege/answer';
import { hushSounds, setBeds, wake } from './engine';
import type { Levels } from './scenes';
import type { Part } from './listen';

export interface Step {
  /** What is said, and shown unless [show] says otherwise. */
  say: string;
  show?: string;
  lang?: string;
  /** A verse of the Bible, or the letters of it from one to another. */
  verse?: { book: Book; chapter: number; ord: number; from: number; to: number };
  /** Seconds of quiet afterwards, for the listener. */
  wait?: number;
  /** Said over the wait: "Your turn". */
  yours?: string;
  pitch?: number;
  /** A small heading over the line. */
  over?: string;
  /** Steps in a row with the same group are shown as one line. */
  group?: number;
  picture?: string;
}

/** Where to breathe in a verse: pieces short enough to hold in the head. */
export function phrases(text: string, most = 70): [number, number][] {
  const cuts: number[] = [];
  for (const m of text.matchAll(/[,;:.!?—][”’"]*(?=\s|$)|—/g)) cuts.push(m.index + m[0].length);
  if (cuts[cuts.length - 1] !== text.length) cuts.push(text.length);
  const out: [number, number][] = [];
  let from = 0;
  let end = 0;
  const push = (to: number) => {
    // A piece with nowhere to breathe is cut between words, near its middle.
    if (to - from > most * 1.4) {
      const middle = text.indexOf(' ', from + (to - from) / 2);
      if (middle > 0 && middle < to - 8) {
        out.push([from, middle + 1]);
        from = middle + 1;
        return push(to);
      }
    }
    if (text.slice(from, to).trim()) out.push([from, to]);
    from = to;
  };
  for (const cut of cuts) {
    if (cut - from > most && end > from) push(end);
    end = cut;
  }
  push(text.length);
  return out;
}

/** Text in sentences, since some browsers stop part way through long ones. */
export const sentences = (text: string) => text.match(/[^.!?]+(?:[.!?]+[”’"')\]]*|$)\s*/g)?.map((s) => s.trim()).filter(Boolean) ?? [];

const pointless = (s: string) => s.replaceAll('־', ' ').replace(/[\u0591-\u05c7]/g, '').replace(/\s+/g, ' ').trim();
/** An original text as a device's voice of today reads it. */
export const speakable = (v: Pick<Verse, 'original' | 'lang'>) => (v.lang === 'el' ? (v.original ?? '') : pointless(v.original ?? ''));

/** The verses of a part, whole. */
export async function versesOf(part: Part, books: Book[]): Promise<{ book: Book; chapter: number; ord: number; verse: Verse }[]> {
  const book = books.find((b) => b.code === part[0]);
  if (!book) return [];
  const all = await loadChapter(book.id, part[1]);
  return all.map((verse, ord) => ({ book, chapter: part[1], ord, verse })).filter((v) => v.verse.english.trim() && v.ord >= (part[2] ?? 0) && v.ord <= (part[3] ?? Infinity));
}

/** A part to be heard, verse by verse, or in phrases with room to say each back. */
export async function partSteps(part: Part, books: Book[], echo?: string): Promise<Step[]> {
  const out: Step[] = [];
  for (const { book, chapter, ord, verse } of await versesOf(part, books)) {
    const text = verse.english;
    for (const [from, to] of echo ? phrases(text) : [[0, text.length]]) {
      const said = text.slice(from, to).trim();
      out.push({ say: said, verse: { book, chapter, ord, from, to }, ...(from === 0 && /\d/.test(verse.label) ? { over: `${chapter}:${verse.label}` } : {}), ...(echo ? { wait: 1.6 + said.length / 13, yours: echo } : {}) });
    }
  }
  return out;
}

/** One verse named "PSA 23:1", whole; nothing if it is not there. */
export async function refSteps(ref: string, books: Book[], group: number): Promise<Step[]> {
  const p = resolveRef(ref, books);
  const book = p && books.find((b) => b.id === p.book);
  if (!book || !p.verse) return [];
  const all = await loadChapter(p.book, p.chapter);
  const ord = all.findIndex((v) => parseInt(v.label, 10) === p.verse);
  const text = all[ord]?.english ?? '';
  return text.trim() ? [{ say: text.replace(/\s+/g, ' ').trim(), verse: { book, chapter: p.chapter, ord, from: 0, to: text.length }, group }] : [];
}

/** What Siege wrote, as it is best heard: its quotes read from the Bible. */
export async function answerSteps(text: string, books: Book[], name: (ref: string) => string): Promise<Step[]> {
  const out: Step[] = [];
  let group = 0;
  for (const b of blocks(text)) {
    group++;
    if (b.kind === 'quote') {
      const p = parseToken(b.ref);
      if (!p) continue;
      const lines = await partSteps([p.code, p.c1], books).catch(() => []);
      const last = p.c2 === p.c1 ? (p.v2 ?? p.v1) : Infinity;
      const mine = lines.filter((s) => {
        const n = parseInt(s.over?.split(':')[1] ?? '');
        return p.v1 === null || (n >= p.v1 && n <= (last ?? n));
      });
      if (mine[0]) mine[0] = { ...mine[0], over: name(b.ref) };
      out.push(...mine.map((s, i) => (i ? { ...s, over: undefined } : s)));
      continue;
    }
    const plain = b.parts.map((p) => (p.t === 'text' ? p.s : p.t === 'ref' ? name(p.ref) : '')).join('').replace(/\s+/g, ' ').trim();
    for (const s of sentences(plain)) out.push({ say: s, show: plain, group });
  }
  return out;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Says steps one after another, lighting each. */
export class Teller {
  at = $state(-1);
  on = $state(false);
  ended = $state(false);
  /** Seconds the listener has now, or 0 while something is being said. */
  yours = $state(0);
  #run = 0;
  #audio: HTMLAudioElement | null = null;
  #times = new Map<string, Promise<Timing[]>>();

  constructor(
    readonly steps: Step[],
    readonly how: { lang?: string; rate?: number; beds?: Levels; gap?: number } = {},
  ) {}

  /** Call this in a tap: browsers allow sound only then. */
  async play(from = this.ended || this.at < 0 ? 0 : this.at) {
    closeListen();
    wake();
    hush();
    this.#audio?.pause();
    this.#audio ??= new Audio();
    const mine = ++this.#run;
    this.on = true;
    this.ended = false;
    if (this.how.beds) setBeds(this.how.beds);
    for (let i = from; i < this.steps.length; i++) {
      const s = this.steps[i];
      this.at = i;
      this.yours = 0;
      if (s.say && !(s.verse && (await this.#recorded(s, mine)))) {
        if (mine !== this.#run) return;
        await say(s.say, s.verse ? 'en' : (s.lang ?? this.how.lang ?? 'en'), this.how.rate ?? 1, s.pitch);
      }
      if (mine !== this.#run) return;
      if (s.wait) this.yours = s.wait;
      await wait(s.wait ? s.wait * 1000 : (this.how.gap ?? 0.25) * 1000);
      if (mine !== this.#run) return;
    }
    this.on = false;
    this.ended = true;
    this.yours = 0;
    hushSounds(5);
  }

  pause() {
    this.#run++;
    this.on = false;
    this.yours = 0;
    this.#audio?.pause();
    hush();
    hushSounds();
  }

  step(by: number) {
    const to = Math.min(this.steps.length - 1, Math.max(0, this.at + by));
    if (this.on) void this.play(to);
    else this.at = to;
  }

  /** The words cut from the chosen voice's recording; false if it has none. */
  async #recorded(s: Step, mine: number): Promise<boolean> {
    const v = s.verse!;
    const voice = readerFor(voiceById(settings.voice), v.book);
    if (voice.kind === 'phone') return false;
    const base = at(`api/voice/${voice.id}/${v.book.code}/${v.chapter}`);
    let times = this.#times.get(base);
    if (!times) {
      times = fetch(`${base}.times`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then(decodeTimes)
        .catch(() => []);
      this.#times.set(base, times);
    }
    const said = (await times).find((x) => x.ord === v.ord);
    if (mine !== this.#run) return true;
    if (!said || v.to > said.times.length + 1) return false;
    const start = said.times[Math.min(v.from, said.times.length - 1)] / 1000;
    const end = (v.to < said.times.length ? said.times[v.to] : said.end) / 1000;
    const audio = this.#audio!;
    const src = new URL(`${base}.${voice.kind === 'person' ? 'mp3' : 'ogg'}`, location.href).href;
    try {
      if (audio.src !== src) audio.src = src;
      audio.playbackRate = this.how.rate ?? 1;
      audio.currentTime = start;
      await audio.play();
      while (mine === this.#run && !audio.paused && !audio.ended && audio.currentTime < end) await wait(Math.min(200, Math.max(15, (end - audio.currentTime) * 500)));
      if (mine === this.#run) audio.pause();
      return true;
    } catch {
      return mine !== this.#run;
    }
  }
}

/** A piece of a story, its speakers each with a voice of their own. */
export function storySteps(text: string, group: number, picture?: string): Step[] {
  const out: Step[] = [];
  const pieces = text.split(/(“[^”]*”?)/).filter((p) => /\p{L}/u.test(p));
  pieces.forEach((piece, i) => {
    let pitch = 1;
    if (piece.startsWith('“')) {
      const near = `${(pieces[i - 1] ?? '').slice(-60)} ${(pieces[i + 1] ?? '').slice(0, 40)}`;
      pitch = /\b(God|Lord|LORD|Yahweh|Jesus)\b/.test(near) ? 0.75 : /\b(she|woman|women|Mary|Eve|Sarai?h?|Martha|girl|mother|daughter)\b/i.test(near) ? 1.3 : 1.12;
    }
    for (const s of sentences(piece)) out.push({ say: s.replace(/[“”]/g, ''), show: text, group, pitch, ...(picture ? { picture } : {}) });
  });
  return out;
}

/** "Romans 8:28-30" for the token ROM.8.28-30. */
export function refName(token: string, books: Book[]): string {
  const p = parseToken(token);
  const b = p && books.find((x) => x.code === p.code);
  if (!p || !b) return '';
  const name = b.code === 'PSA' ? 'Psalm' : b.name;
  if (p.v1 === null) return `${name} ${p.c1}`;
  const end = p.c2 !== p.c1 ? `-${p.c2}:${p.v2}` : p.v2 && p.v2 !== p.v1 ? `-${p.v2}` : '';
  return `${name} ${p.c1}:${p.v1}${end}`;
}
