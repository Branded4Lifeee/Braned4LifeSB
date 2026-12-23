// Siege's own voice. It is made on the person's device, never by the voice
// the phone or browser comes with: if it cannot speak here, Siege stays silent
// and the answer is read instead. The files are fetched once, when asked for,
// and kept on the device.
import { at } from '../../base';
import { lang } from '../../i18n/index.svelte';
import { listen, pause as pauseListen } from '../../listen.svelte';
import type { Piece } from './spoken';

const CACHE = 'siege-voice-1';
const FILES = ['model-1', 'fenrir-1'] as const;
const BYTES = 92_883_356;
/** How many megabytes the voice weighs, for the page to say. */
export const VOICE_MB = Math.round(BYTES / 1e6);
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

/** Siege speaks English for now, in browsers that can make sound this way. */
export const canVoice = () => lang.code === 'en' && typeof Worker !== 'undefined' && typeof AudioContext !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof caches !== 'undefined';

const url = (f: string) => at(`api/siege/voice/${f}`);

export async function lookForVoice() {
  if (!canVoice() || voice.kept) return;
  try {
    const c = await caches.open(CACHE);
    voice.kept = (await Promise.all(FILES.map((f) => c.match(url(f))))).every(Boolean);
  } catch {}
}

async function fetchFiles() {
  const c = await caches.open(CACHE);
  let got = 0;
  for (const f of FILES) {
    if (await c.match(url(f))) continue;
    const r = await fetch(url(f));
    if (!r.ok || !r.body) throw new Error(`voice file ${r.status}`);
    const count = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        got += chunk.length;
        voice.got = Math.min(1, got / BYTES);
        out.enqueue(chunk);
      },
    });
    const whole = await new Response(r.body.pipeThrough(count)).blob();
    if (whole.size !== Number(r.headers.get('content-length') ?? whole.size)) throw new Error('voice file cut short');
    await c.put(url(f), new Response(whole));
  }
  void navigator.storage?.persist?.().catch(() => {});
  voice.kept = true;
}

/** Two sentences are made side by side where the device has room, so the voice keeps ahead. */
function poolSize(): number {
  const room = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency || 2;
  return room < 4 || cores < 4 ? 1 : cores >= 8 && room >= 8 ? 3 : 2;
}

interface Maker {
  worker: Worker;
  busy: boolean;
}
let makers: Maker[] = [];
let waking: Promise<void> | null = null;
let ctx: AudioContext | null = null;
let out: GainNode | null = null;

function start(model: Blob, sound: Blob): Promise<Maker> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./speaker.worker.ts', import.meta.url), { type: 'module' });
    const maker: Maker = { worker, busy: false };
    const fail = (why: string) => {
      worker.terminate();
      reject(new Error(why));
    };
    worker.onerror = (e) => fail(e.message);
    worker.onmessage = (e) => (e.data.type === 'ready' ? resolve(maker) : fail(e.data.why));
    worker.postMessage({ type: 'load', model, voice: sound });
  });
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
  if (voice.state === 'ready') return Promise.resolve();
  waking ??= (async () => {
    try {
      voice.state = voice.kept ? 'waking' : 'fetching';
      voice.got = 0;
      await fetchFiles();
      voice.state = 'waking';
      const c = await caches.open(CACHE);
      const [model, sound] = await Promise.all(FILES.map(async (f) => (await c.match(url(f)))!.blob()));
      makers = [await start(model, sound)];
      voice.state = 'ready';
      // The others join when they are ready; the voice does not wait for them.
      for (let i = 1; i < poolSize(); i++)
        void start(model, sound).then(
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
  for (const m of makers) m.worker.terminate();
  makers = [];
  await caches.delete(CACHE).catch(() => false);
  voice.kept = false;
  voice.state = 'off';
}

interface Run {
  list: Piece[];
  made: (Float32Array | null)[];
  next: number;
  playing: number;
  at: number;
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
    m.worker.onmessage = (e) => {
      m.busy = false;
      if (run === r) {
        // A sentence that failed is skipped, not left to block the rest.
        r.made[id] = e.data.type === 'said' ? e.data.sound : new Float32Array(0);
        play(r);
      }
      pump();
    };
    m.worker.onerror = () => {
      makers = makers.filter((x) => x !== m);
      m.worker.terminate();
      if (run === r) {
        r.made[id] = new Float32Array(0);
        if (!makers.length) {
          voice.state = 'failed';
          hushSiege();
        } else play(r);
      }
    };
    m.worker.postMessage({ type: 'say', id, text: r.list[id].text, speed: SPEED });
  }
}

/** Lines up every sentence that is ready, in order, each after the one before. */
function play(r: Run) {
  const c = ctx!;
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
      run = { list, made: [], next: 0, playing: 0, at: 0, sources: [], done };
      pump();
    });
  } catch (e) {
    if (voice.saying === id) voice.saying = null;
    throw e;
  }
}
