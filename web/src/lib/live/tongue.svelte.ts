// The sermon in my language: turns the preacher's words, as they reach this
// phone, into the listener's language. The work is done here with small
// translation models kept on the phone; where the Bible is named or read, the
// real words of a Bible in that language take the place of the translation.
import { at } from '../base';
import { chapter, translated, type Book } from '../data';
import { keepFiles, hasFiles, openFiles } from '../siege/voice/files';
import type { Place } from '../settings.svelte';
import { voiceFor } from '../speech';
import { placeName } from '../refs';
import { live } from './room.svelte';
import { named, readAloud, sentencesOf } from './spokenrefs';

export type Tongue = 'en' | 'es' | 'fr' | 'de' | 'it' | 'vi';
export const TONGUES: [Tongue, string][] = [['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['vi', 'Tiếng Việt']];
const BIBLE: Record<Exclude<Tongue, 'en'>, string> = { es: 'spanish', fr: 'french', de: 'german', it: 'italian', vi: 'vietnamese' };
/** All three files of a language, packed; the largest is Vietnamese. */
const BYTES: Record<Exclude<Tongue, 'en'>, number> = { es: 25_373_354, fr: 25_752_472, de: 25_720_702, it: 26_509_835, vi: 26_890_915 };
export const tongueMB = (t: Tongue) => (t === 'en' ? 0 : Math.round(BYTES[t] / 1e6));

export type Part = { k: 'said'; text: string } | { k: 'verse'; label: string; text: string; place: Place };
export const tongue = $state({
  to: 'en' as Tongue,
  state: 'off' as 'off' | 'ask' | 'fetching' | 'waking' | 'on' | 'failed',
  got: 0,
  aloud: false,
  lines: [] as { n: number; parts: Part[] }[],
});

const cacheOf = (l: Tongue) => `tongue-${l}-1`;
const filesOf = (l: Tongue) => [`say-${l}-model-1`, `say-${l}-list-1`, `say-${l}-vocab-1`];

// The translator is an older kind of worker with files of its own (public/tongue).
let worker: Worker | null = null;
let calls = 0;
const waits = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>();
function call<T>(name: string, args: unknown[], give: Transferable[] = []): Promise<T> {
  return new Promise((ok, no) => {
    const id = ++calls;
    waits.set(id, { ok, no });
    worker!.postMessage({ id, name, args }, give);
  });
}
function shut() {
  worker?.terminate();
  worker = null;
  for (const w of waits.values()) w.no(new Error('stopped'));
  waits.clear();
}
const unpack = (b: Blob) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

let turn = 0;
/** Chooses the language; [fetch] says the listener agreed to the download. */
export async function speakIn(to: Tongue, fetch = false) {
  const mine = ++turn;
  shut();
  hush();
  Object.assign(tongue, { to, lines: [], got: 0 });
  done = 0;
  if (to === 'en') {
    tongue.state = 'on';
    return void work();
  }
  const have = await hasFiles(cacheOf(to), filesOf(to)).catch(() => false);
  if (mine !== turn) return;
  if (!have && !fetch) return void (tongue.state = 'ask');
  try {
    tongue.state = have ? 'waking' : 'fetching';
    await keepFiles(cacheOf(to), filesOf(to), BYTES[to], (n) => mine === turn && (tongue.got = n));
    if (mine !== turn) return;
    tongue.state = 'waking';
    const [model, shortlist, vocab] = await Promise.all((await openFiles(cacheOf(to), filesOf(to))).map(unpack));
    if (mine !== turn) return;
    const w = new Worker(at('tongue/translator-worker.js'));
    worker = w;
    w.onmessage = (e: MessageEvent<{ id: number; result?: unknown; error?: { message: string } }>) => {
      const wait = waits.get(e.data.id);
      waits.delete(e.data.id);
      if (e.data.error) wait?.no(new Error(e.data.error.message));
      else wait?.ok(e.data.result);
    };
    w.onerror = () => mine === turn && (shut(), (tongue.state = 'failed'));
    await call('initialize', [{ cacheSize: 0 }]);
    await call('loadTranslationModel', [{ from: 'en', to }, { model, shortlist, vocabs: [vocab] }]);
    if (mine !== turn) return;
    tongue.state = 'on';
    void work();
  } catch {
    if (mine === turn) {
      shut();
      tongue.state = 'failed';
    }
  }
}
export function stopTongue() {
  turn++;
  shut();
  hush();
  Object.assign(tongue, { state: 'off', lines: [], aloud: false });
}

let books: Book[] = [];
export const setBooks = (b: Book[]) => (books = b);
let reading: Place | null = null;
const english = new Map<string, Promise<{ n: number; texts: string[] }[]>>();
function englishOf(p: Place) {
  const key = `${p.book}.${p.chapter}`;
  let v = english.get(key);
  if (!v) {
    v = Promise.all([chapter(p.book, p.chapter), ...['asv', 'kjv'].map((c) => translated(c, p.book, p.chapter).catch(() => new Map<number, string>()))]).then(([ours, ...others]) =>
      (ours as Awaited<ReturnType<typeof chapter>>).flatMap((x) => {
        const n = parseInt(x.label, 10);
        return n ? [{ n, texts: [x.english, ...(others as Map<number, string>[]).map((o) => o.get(n) ?? '')] }] : [];
      }),
    );
    v.catch(() => english.delete(key));
    english.set(key, v);
  }
  return v;
}
async function verseIn(to: Tongue, p: Place): Promise<Part | null> {
  if (!p.verse) return null;
  const text = to === 'en' ? (await englishOf(p)).find((v) => v.n === p.verse)?.texts[0] : (await translated(BIBLE[to], p.book, p.chapter)).get(p.verse);
  return text?.trim() ? { k: 'verse', label: placeName(p, books), text: text.replace(/\s+/g, ' ').trim(), place: p } : null;
}

/** One line of the sermon, in the listener's language. */
async function turnInto(to: Tongue, text: string): Promise<Part[]> {
  const parts: Part[] = [];
  const shown = new Set<string>();
  let pile: string[] = [];
  const say = async () => {
    if (!pile.length) return;
    const words = pile.join(' ');
    pile = [];
    const done = to === 'en' ? words : (await call<{ target: { text: string } }[]>('translate', [{ models: [{ from: 'en', to }], texts: [{ text: words, html: false }] }]))[0].target.text.trim();
    if (done) parts.push({ k: 'said', text: done });
  };
  const show = async (p: Place) => {
    const key = `${p.book}.${p.chapter}.${p.verse}`;
    if (shown.has(key)) return true;
    const v = await verseIn(to, p).catch(() => null);
    if (!v) return false;
    shown.add(key);
    await say();
    parts.push(v);
    return true;
  };
  for (const s of sentencesOf(text)) {
    const places = named(s, books, reading);
    if (places.length) reading = places[places.length - 1];
    const n = !places.length && reading ? readAloud(s, await englishOf(reading).catch(() => [])) : null;
    if (n && reading && (await show({ ...reading, verse: n }))) continue;
    pile.push(s);
    for (const p of places) if (p.verse) await show(p);
  }
  await say();
  return parts;
}

let done = 0;
let working = false;
/** Works through the lines not turned yet; called whenever one comes. */
export async function work() {
  if (working || tongue.state !== 'on') return;
  working = true;
  const mine = turn;
  try {
    for (;;) {
      // Someone who comes in late, or whose phone was asleep, begins near the present.
      const wait = live.lines.filter((l) => l.n > done);
      const line = wait.length > 12 ? wait[wait.length - 8] : wait[0];
      if (!line || mine !== turn) break;
      done = line.n;
      const parts = await turnInto(tongue.to, line.text).catch(() => [] as Part[]);
      if (mine !== turn) break;
      if (!parts.length) continue;
      tongue.lines = [...tongue.lines.slice(-79), { n: line.n, parts }];
      if (tongue.aloud && wait.length <= 2) sayIt(parts);
    }
  } finally {
    working = false;
  }
  if (mine !== turn) void work();
}

const canSay = typeof speechSynthesis !== 'undefined';
export const hasVoice = (l: Tongue) => canSay && (!!voiceFor(l) || l === 'en');
function sayIt(parts: Part[]) {
  if (!canSay) return;
  // Rather a gap than an ear that falls further and further behind.
  if (speechSynthesis.pending) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(parts.map((p) => p.text).join(' '));
  const v = voiceFor(tongue.to);
  if (v) u.voice = v;
  u.lang = v?.lang ?? tongue.to;
  u.rate = 1.1;
  speechSynthesis.speak(u);
}
function hush() {
  if (canSay) speechSynthesis.cancel();
}
export function setAloud(on: boolean) {
  tongue.aloud = on;
  if (!on) hush();
}
