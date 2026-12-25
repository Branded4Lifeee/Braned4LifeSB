// What the sermon companion (sermon.svelte.ts) and the pulpit
// (lib/live/pulpit.svelte.ts) share: fetching the ears, and handing them what
// the microphone hears.
import { keepFiles, hasFiles, openFiles } from '../voice/files';
import { slower } from './stretch';

const CACHE = 'siege-ears-1';
const FILES = ['ears-read-1', 'ears-write-1', 'ears-words-1'] as const;
const BYTES = 77_931_213;
export const EARS_MB = Math.round(BYTES / 1e6);

// The quick ears, for words that must arrive while they are being spoken. They hear English.
const QUICK_CACHE = 'quick-ears-1';
const QUICK_FILES = ['quick-read-1', 'quick-write-1', 'quick-words-1'] as const;
const QUICK_BYTES = 66_773_687;
export const QUICK_MB = Math.round(QUICK_BYTES / 1e6);
export const hasQuickEars = () => hasFiles(QUICK_CACHE, QUICK_FILES).catch(() => false);

export const canListen = () => typeof Worker !== 'undefined' && typeof AudioWorkletNode !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof caches !== 'undefined';
export const hasEars = () => hasFiles(CACHE, FILES).catch(() => false);
export const dropEars = () => caches.delete(CACHE).catch(() => false);

/** The ears, awake; [got] hears how much of them has come. */
export async function openEars(got: (part: number) => void, here: () => void, quick = false): Promise<Worker> {
  const [cache, names, bytes] = quick ? ([QUICK_CACHE, QUICK_FILES, QUICK_BYTES] as const) : ([CACHE, FILES, BYTES] as const);
  await keepFiles(cache, names, bytes, got);
  here();
  const files = await openFiles(cache, names);
  const w = new Worker(new URL('./listener.worker.ts', import.meta.url), { type: 'module' });
  await new Promise<void>((ok, no) => {
    w.onerror = (e) => no(new Error(e.message));
    w.onmessage = (e) => (e.data.type === 'ready' ? ok() : no(new Error(e.data.why)));
    w.postMessage({ type: 'load', files, quick });
  });
  return w;
}

// The microphone's sound, handed to the page in small pieces.
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor { process(i) { const s = i[0][0]; if (s) this.port.postMessage(s.slice()); return true; } })`;
export const readyTap = (ctx: AudioContext) => ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));

/** Hands [heard] what [mic] hears, a fifth of a second at a time, at the ears' rate, and keeps the screen on. Gives back what ends it. */
export async function follow(ctx: AudioContext, mic: MediaStream, heard: (sound: Float32Array, seconds: number) => void): Promise<() => void> {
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
    heard(down(all), all.length / ctx.sampleRate);
  };
  source.connect(tap);
  if (ctx.state !== 'running') await ctx.resume();
  // The screen stays on: a phone that sleeps stops hearing.
  let light: WakeLockSentinel | null = null;
  const stayOn = () => void navigator.wakeLock?.request('screen').then((l) => (light = l), () => {});
  const back = () => document.visibilityState === 'visible' && stayOn();
  stayOn();
  document.addEventListener('visibilitychange', back);
  return () => {
    document.removeEventListener('visibilitychange', back);
    void light?.release().catch(() => {});
    tap.port.onmessage = null;
    source.disconnect();
    mic.getTracks().forEach((x) => x.stop());
    void ctx.close();
  };
}
