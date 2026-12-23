// The sermon companion: listens while someone sits in church, writes the words
// down on their own device, and at the end makes notes of them. The sound is
// never kept or sent; the words go out only when the person asks for the notes.
import { lang } from '../../i18n/index.svelte';
import { at } from '../../base';
import { getValue, setValue } from '../../user/store';
import { siege } from '../siege.svelte';
import { hasFiles, keepFiles, openFiles } from '../voice/files';
import { slower, Stretches } from './stretch';

const CACHE = 'siege-ears-1';
const FILES = ['ears-read-1', 'ears-write-1', 'ears-words-1'] as const;
const BYTES = 77_931_213;
export const EARS_MB = Math.round(BYTES / 1e6);
const KEY = 'siegeSermon';

export interface Outline {
  title: string;
  idea: string;
  passage: string | null;
  points: { title: string; says: string; ref: string | null }[];
  verses: { ref: string; why: string }[];
  live: string[];
  ask: string[];
}

export const sermon = $state({
  loaded: false,
  /** The ears are on this device already. */
  kept: false,
  state: 'off' as 'off' | 'fetching' | 'waking' | 'listening' | 'ending',
  got: 0,
  level: 0,
  /** Stretches of speech still to be written down. */
  behind: 0,
  /** Seconds listened, over all sittings. */
  heard: 0,
  words: '',
  at: 0,
  outline: null as Outline | null,
  saved: null as string | null,
  busy: false,
  problem: '' as '' | 'microphone' | 'ears' | 'limit' | 'resting' | 'offline' | 'server' | 'empty' | 'short',
  why: '',
});

export const canListen = () => typeof Worker !== 'undefined' && typeof AudioWorkletNode !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof caches !== 'undefined';

const keep = () => setValue(KEY, { words: sermon.words, heard: sermon.heard, at: sermon.at, outline: $state.snapshot(sermon.outline), saved: sermon.saved });

export async function loadSermon() {
  if (sermon.loaded) return;
  sermon.loaded = true;
  const was = await getValue<Pick<typeof sermon, 'words' | 'heard' | 'at' | 'outline' | 'saved'>>(KEY).catch(() => undefined);
  if (was) Object.assign(sermon, was);
  sermon.kept = await hasFiles(CACHE, FILES).catch(() => false);
}

let worker: Worker | null = null;
let stop: (() => void) | null = null;
let over: (() => void) | null = null;

async function wake() {
  if (worker) return;
  sermon.state = sermon.kept ? 'waking' : 'fetching';
  sermon.got = 0;
  await keepFiles(CACHE, FILES, BYTES, (n) => (sermon.got = n));
  sermon.kept = true;
  sermon.state = 'waking';
  const files = await openFiles(CACHE, FILES);
  const w = new Worker(new URL('./listener.worker.ts', import.meta.url), { type: 'module' });
  await new Promise<void>((ok, no) => {
    w.onerror = (e) => no(new Error(e.message));
    w.onmessage = (e) => (e.data.type === 'ready' ? ok() : no(new Error(e.data.why)));
    w.postMessage({ type: 'load', files });
  });
  w.onmessage = (e) => {
    sermon.behind = Math.max(0, sermon.behind - 1);
    const text = String(e.data.text ?? '').trim();
    if (text) {
      sermon.words = `${sermon.words} ${text}`.trim();
      void keep();
    }
    if (!sermon.behind) over?.();
  };
  w.onerror = () => {
    worker = null;
    sermon.behind = 0;
    sermon.problem = 'ears';
    over?.();
  };
  worker = w;
}

// The microphone's sound, handed to the page in small pieces.
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor { process(i) { const s = i[0][0]; if (s) this.port.postMessage(s.slice()); return true; } })`;

export async function startListening() {
  if (sermon.state !== 'off') return;
  sermon.problem = '';
  sermon.why = '';
  let mic: MediaStream;
  try {
    // A voice across a room: what cleans up a phone call would throw it away.
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch {
    sermon.problem = 'microphone';
    return;
  }
  const ctx = new AudioContext();
  try {
    await wake();
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));
  } catch (e) {
    mic.getTracks().forEach((x) => x.stop());
    void ctx.close();
    sermon.state = 'off';
    sermon.problem = navigator.onLine ? 'ears' : 'offline';
    sermon.why = String((e as Error)?.message ?? e).slice(0, 90);
    return;
  }
  const language = lang.code;
  const stretches = new Stretches((sound) => {
    sermon.behind++;
    worker?.postMessage({ type: 'write', sound, lang: language }, [sound.buffer]);
  });
  const down = slower(ctx.sampleRate);
  const source = ctx.createMediaStreamSource(mic);
  const tap = new AudioWorkletNode(ctx, 'tap');
  let pile: Float32Array[] = [];
  let count = 0;
  tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
    pile.push(e.data);
    count += e.data.length;
    if (count < ctx.sampleRate / 5) return;
    const all = new Float32Array(count);
    let i = 0;
    for (const p of pile) {
      all.set(p, i);
      i += p.length;
    }
    pile = [];
    count = 0;
    sermon.heard += all.length / ctx.sampleRate;
    sermon.level = Math.min(1, stretches.hear(down(all)) * 12);
  };
  source.connect(tap);
  if (ctx.state !== 'running') await ctx.resume();
  // The screen stays on: a phone that sleeps stops hearing.
  let light: WakeLockSentinel | null = null;
  const stayOn = () => void navigator.wakeLock?.request('screen').then((l) => (light = l), () => {});
  const back = () => document.visibilityState === 'visible' && stayOn();
  stayOn();
  document.addEventListener('visibilitychange', back);
  sermon.at ||= Date.now();
  sermon.state = 'listening';
  stop = () => {
    document.removeEventListener('visibilitychange', back);
    void light?.release().catch(() => {});
    tap.port.onmessage = null;
    source.disconnect();
    mic.getTracks().forEach((x) => x.stop());
    void ctx.close();
    stretches.end();
    sermon.level = 0;
  };
}

/** Stops listening, and waits until everything heard is written down. */
export async function stopListening() {
  if (sermon.state !== 'listening') return;
  sermon.state = 'ending';
  stop?.();
  stop = null;
  if (sermon.behind) await new Promise<void>((done) => (over = done));
  over = null;
  worker?.terminate();
  worker = null;
  sermon.state = 'off';
  await keep();
}

export async function makeNotes() {
  if (sermon.busy) return;
  sermon.problem = '';
  if (sermon.words.length < 300) {
    sermon.problem = 'short';
    return;
  }
  sermon.busy = true;
  try {
    const r = await fetch(at('api/siege/outline'), { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ words: sermon.words, lang: lang.code }) });
    const d = await r.json().catch(() => ({}));
    if (d.left) siege.left = d.left;
    if (r.ok) {
      sermon.outline = d as Outline;
      sermon.saved = null;
      await keep();
    } else sermon.problem = (['limit', 'resting', 'empty'] as const).find((c) => c === d.error) ?? 'server';
  } catch {
    sermon.problem = navigator.onLine ? 'server' : 'offline';
  }
  sermon.busy = false;
}

export async function forgetSermon() {
  Object.assign(sermon, { words: '', heard: 0, at: 0, outline: null, saved: null, problem: '' });
  await keep();
}

export const noteSaved = (id: string) => {
  sermon.saved = id;
  void keep();
};

export async function removeEars() {
  await caches.delete(CACHE).catch(() => false);
  sermon.kept = false;
}
