// Siege's own voice. It is made on the person's device, never by the voice
// the phone or browser comes with: if it cannot speak here, Siege stays silent
// and the answer is read instead. The files are fetched once, when asked for,
// and kept on the device.
import { dropFiles, hasFiles, keepFiles, openFiles } from './files';
import { lang } from '../../i18n/index.svelte';
import { listen, pause as pauseListen } from '../../listen.svelte';
import type { Piece } from './spoken';

/**
 * Siege is Gravel in English (owner, 2026-12-26) and Alex in Spanish. Apps
 * up to 2.18 open siege-engine.html, which says "93 MB" and keeps the English
 * voice they came with; newer ones make Gravel themselves.
 */
type Voice = 'gravel' | 'fenrir' | 'alex';
const VOICES: Record<Voice, { cache: string; files: string[]; bytes: number }> = {
  gravel: { cache: 'siege-gravel-1', files: ['gravel-info-1', 'gravel-main-1', 'gravel-words-1', 'gravel-flow-1', 'gravel-voice-1', 'gravel-mouth-1'], bytes: 125_528_624 },
  fenrir: { cache: 'siege-voice-1', files: ['model-1', 'fenrir-1'], bytes: 92_883_356 },
  alex: { cache: 'siege-voice-1', files: ['model-1', 'alex-1'], bytes: 92_883_356 },
};
let older = false;
/** For siege-engine.html. */
export const speakAsBefore = () => void (older = true);
export const voiceNow = (): Voice => (lang.code === 'es' ? 'alex' : older ? 'fenrir' : 'gravel');
/** How many megabytes the voice weighs, for the page to say. */
export const voiceMB = () => Math.round(VOICES[voiceNow()].bytes / 1e6);
const SPEED = 0.93;
const RATE = 24_000;

export const voice = $state({
  /** Kept on this device already. */
  kept: false,
  state: 'off' as 'off' | 'fetching' | 'waking' | 'ready' | 'failed',
  /** 0 to 1 while the files arrive. */
  got: 0,
  /** What is being said: the time of the answer it belongs to, or null. */
  saying: null as number | null,
  /** True once sound is heard. */
  heard: false,
  /** The words being said now. */
  line: '',
  /** What went wrong last, in a few plain words of the browser's own, to pass on when someone asks for help. */
  why: '',
});

/** Siege speaks English and Spanish, in browsers that can make sound this way. */
export const canVoice = () => (lang.code === 'en' || lang.code === 'es') && typeof Worker !== 'undefined' && typeof AudioContext !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof caches !== 'undefined';

export async function lookForVoice() {
  if (!canVoice() || voice.kept) return;
  try {
    const { cache, files } = VOICES[voiceNow()];
    voice.kept = await hasFiles(cache, files);
  } catch {}
}

async function fetchFiles() {
  const now = voiceNow();
  const { cache, files, bytes } = VOICES[now];
  await keepFiles(cache, files, bytes, (n) => (voice.got = n));
  voice.kept = true;
  // The English voice he had before Gravel makes room.
  if (now === 'gravel') await dropFiles(VOICES.fenrir.cache, (await hasFiles(VOICES.alex.cache, VOICES.alex.files)) ? ['fenrir-1'] : VOICES.fenrir.files).catch(() => {});
}

/** Two sentences are made side by side where the device has room, so the voice keeps ahead. */
function poolSize(): number {
  const room = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 2;
  return room < 4 || cores < 4 ? 1 : cores >= 8 && room >= 8 ? 3 : 2;
}

/** Something that turns one sentence at a time into sound. */
interface Maker {
  busy: boolean;
  /** `free` is called when it can take the next sentence, `said` with the sound; `lost` when it broke. */
  say(id: number, text: string, free: () => void, said: (sound: Float32Array) => void, lost: () => void): void;
  stop(): void;
}
let makers: Maker[] = [];
let waking: Promise<void> | null = null;
/** Whose voice the makers have. */
let madeFor: Voice = 'gravel';
let ctx: AudioContext | null = null;
let out: GainNode | null = null;

/** A worker that has loaded what it was given. */
function wake(worker: Worker, load: object): Promise<Worker> {
  return new Promise((resolve, reject) => {
    const fail = (why: string) => {
      worker.terminate();
      reject(new Error(why));
    };
    worker.onerror = (e) => fail(e.message);
    worker.onmessage = (e) => (e.data.type === 'ready' ? resolve(worker) : fail(e.data.why));
    worker.postMessage(load);
  });
}

async function startBefore([model, sound]: Blob[]): Promise<Maker> {
  const worker = await wake(new Worker(new URL('./speaker.worker.ts', import.meta.url), { type: 'module' }), { type: 'load', model, voice: sound });
  const speaks = madeFor === 'alex' ? 'es' : 'en';
  return {
    busy: false,
    say(id, text, free, said, lost) {
      worker.onmessage = (e) => {
        free();
        // A sentence that failed is skipped, not left to block the rest.
        said(e.data.type === 'said' ? e.data.sound : new Float32Array(0));
      };
      worker.onerror = lost;
      worker.postMessage({ type: 'say', id, text, speed: SPEED, lang: speaks });
    },
    stop: () => worker.terminate(),
  };
}

/** Gravel is two workers: while one makes the sound of a sentence, the other thinks out the next. */
async function startGravel([info, main, words, flow, sound, mouth]: Blob[]): Promise<Maker> {
  const make = () => new Worker(new URL('./gravel.worker.ts', import.meta.url), { type: 'module' });
  const pair = [make(), make()];
  const stop = () => pair.forEach((w) => w.terminate());
  try {
    await Promise.all([wake(pair[0], { type: 'mind', info, main, words, flow, voice: sound }), wake(pair[1], { type: 'mouth', info, mouth })]);
  } catch (e) {
    stop();
    throw e;
  }
  const waits = new Map<number, (sound: Float32Array) => void>();
  let turn = 0;
  return {
    busy: false,
    say(_, text, free, said, lost) {
      const id = ++turn;
      waits.set(id, said);
      const answer = (which: number, sound: Float32Array) => {
        waits.get(which)?.(sound);
        waits.delete(which);
      };
      pair[0].onmessage = (e) => {
        if (e.data.type === 'thought') pair[1].postMessage({ type: 'sound', id: e.data.id, text: e.data.text, made: e.data.made }, [e.data.made.buffer]);
        else answer(e.data.id, new Float32Array(0));
        free();
      };
      pair[1].onmessage = (e) => answer(e.data.id, e.data.type === 'said' ? e.data.sound : new Float32Array(0));
      pair[0].onerror = pair[1].onerror = lost;
      pair[0].postMessage({ type: 'think', id, text });
    },
    stop,
  };
}

/** Must be called from a tap: phones only let a page make sound after one. */
export function unlockSound(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    // The voice peaks a little over full, so it is brought down to stay clean.
    out = ctx.createGain();
    out.gain.value = 0.8;
    out.connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume();
  return ctx;
}

/** Gets the voice ready to speak, fetching it the first time. */
export function wakeVoice(): Promise<void> {
  if (voice.state === 'ready' && madeFor === voiceNow()) return Promise.resolve();
  if (voice.state === 'ready') {
    // The menus changed language: the other voice is fetched and woken.
    for (const m of makers) m.stop();
    makers = [];
    voice.kept = false;
    voice.state = 'off';
  }
  waking ??= (async () => {
    try {
      voice.state = voice.kept ? 'waking' : 'fetching';
      voice.got = 0;
      madeFor = voiceNow();
      await fetchFiles();
      voice.state = 'waking';
      const blobs = await openFiles(VOICES[madeFor].cache, VOICES[madeFor].files);
      const start = madeFor === 'gravel' ? startGravel : startBefore;
      makers = [await start(blobs)];
      voice.state = 'ready';
      // The others join when they are ready; the voice does not wait for them.
      for (let i = 1; i < (madeFor === 'gravel' ? 1 : poolSize()); i++)
        void start(blobs).then(
          (m) => {
            makers.push(m);
            pump();
          },
          () => {},
        );
    } catch (e) {
      console.error('siege voice', e);
      voice.state = 'failed';
      voice.why = String((e as Error)?.message ?? e).slice(0, 90);
      throw e;
    } finally {
      waking = null;
    }
  })();
  return waking;
}

export async function removeVoice() {
  hushSiege();
  for (const m of makers) m.stop();
  makers = [];
  for (const { cache } of Object.values(VOICES)) await caches.delete(cache).catch(() => false);
  voice.kept = false;
  voice.state = 'off';
}

/** The same voice as one long recording, a little under full so that it stays clean. */
export async function recordPieces(list: Piece[]): Promise<Float32Array> {
  hushSiege();
  await wakeVoice();
  const maker = makers[0];
  const parts: Float32Array[] = [];
  for (let i = 0; i < list.length; i++) {
    while (maker.busy) await new Promise((r) => setTimeout(r, 50));
    maker.busy = true;
    const sound = await new Promise<Float32Array>((said, no) => maker.say(i, list[i].text, () => (maker.busy = false), said, () => no(new Error('lost'))));
    if (sound.length) parts.push(sound.map((x) => x * 0.8), new Float32Array(Math.round(list[i].rest * RATE)));
  }
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  if (!all.length) throw new Error('silent');
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
}

interface Run {
  list: Piece[];
  made: (Float32Array | null)[];
  next: number;
  playing: number;
  at: number;
  /** When it was asked for. */
  from: number;
  sources: AudioBufferSourceNode[];
  done: () => void;
}
let run: Run | null = null;
const AHEAD = 6;

/** Hands the next sentences to whoever is free. */
function pump() {
  const r = run;
  if (!r) return;
  for (const m of makers) {
    if (m.busy || r.next >= r.list.length || r.next > r.playing + AHEAD) continue;
    const id = r.next++;
    m.busy = true;
    const free = () => {
      m.busy = false;
      pump();
    };
    const said = (sound: Float32Array) => {
      if (run !== r) return;
      r.made[id] = sound;
      play(r);
      pump();
    };
    const lost = () => {
      makers = makers.filter((x) => x !== m);
      m.stop();
      if (run !== r) return;
      if (makers.length) return said(new Float32Array(0));
      voice.state = 'failed';
      hushSiege();
    };
    m.say(id, r.list[id].text, free, said, lost);
  }
}

/** Letters said in a second, to tell how long what is left will take. */
const LETTERS = 14;
/** The longest anyone waits for the first word, for the sake of no gaps after it. */
const PATIENCE = 8;

/**
 * Whether there is enough to begin. A device slower than speech would leave
 * gaps between sentences, so it gets a head start, as long as it needs.
 */
function enough(r: Run): boolean {
  if (madeFor !== 'gravel' || r.playing) return true;
  const ready = r.made.filter(Boolean).length;
  if (ready === r.list.length) return true;
  const spent = (performance.now() - r.from) / 1000;
  const have = r.made.reduce((n, s, i) => n + (s ? s.length / RATE + r.list[i].rest : 0), 0);
  if (!r.made[0] || !have) return false;
  const left = r.list.slice(ready).reduce((n, p) => n + p.text.length / LETTERS + p.rest, 0);
  const made = spent / have;
  return spent >= PATIENCE || (have >= 1.8 && have >= left * (made - 1));
}

/** Lines up every sentence that is ready, in order, each after the one before. */
function play(r: Run) {
  const c = ctx!;
  if (!enough(r)) return;
  while (r.playing < r.list.length && r.made[r.playing]) {
    const i = r.playing++;
    const sound = r.made[i]!;
    r.made[i] = null;
    const last = i === r.list.length - 1;
    const begin = Math.max(c.currentTime + 0.03, r.at);
    if (!sound.length) {
      if (last) setTimeout(() => run === r && finish(r), Math.max(0, (begin - c.currentTime) * 1000));
      continue;
    }
    const buffer = c.createBuffer(1, sound.length, RATE);
    buffer.copyToChannel(sound as Float32Array<ArrayBuffer>, 0);
    const node = c.createBufferSource();
    node.buffer = buffer;
    node.connect(out!);
    node.start(begin);
    r.at = begin + buffer.duration + r.list[i].rest;
    r.sources.push(node);
    setTimeout(() => {
      if (run !== r) return;
      voice.heard = true;
      voice.line = r.list[i].text;
    }, (begin - c.currentTime) * 1000);
    node.onended = () => {
      r.sources = r.sources.filter((x) => x !== node);
      if (last && run === r) finish(r);
    };
  }
}

function finish(r: Run) {
  run = null;
  voice.saying = null;
  voice.heard = false;
  voice.line = '';
  r.done();
}

/** Stops Siege speaking. */
export function hushSiege() {
  const r = run;
  voice.saying = null;
  if (!r) return;
  run = null;
  for (const s of r.sources) {
    s.onended = null;
    try {
      s.stop();
    } catch {}
  }
  finish(r);
}

/** The browser wants a tap before this page may make sound. */
export class SoundOff extends Error {}

/** Says an answer; resolves when it has been said, or was stopped. */
export async function sayPieces(id: number, make: Promise<Piece[]>): Promise<void> {
  hushSiege();
  if (listen.playing) pauseListen();
  unlockSound();
  voice.saying = id;
  voice.heard = false;
  voice.line = '';
  try {
    const [list] = await Promise.all([make, wakeVoice()]);
    if (voice.saying !== id || !list.length) {
      if (voice.saying === id) voice.saying = null;
      return;
    }
    // A page that is not allowed to make sound would seem to speak in silence.
    const c = unlockSound();
    for (let i = 0; i < 10 && c.state !== 'running'; i++) await new Promise((r) => setTimeout(r, 100));
    if (c.state !== 'running') throw new SoundOff();
    await new Promise<void>((done) => {
      run = { list, made: [], next: 0, playing: 0, at: 0, from: performance.now(), sources: [], done };
      pump();
    });
  } catch (e) {
    if (voice.saying === id) voice.saying = null;
    throw e;
  }
}
