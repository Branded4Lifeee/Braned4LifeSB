// The sermon companion: listens while someone sits in church, writes the words
// down on their own device, and at the end makes notes of them. The sound is
// never kept or sent; the words go out only when the person asks for the notes.
import { lang } from '../../i18n/index.svelte';
import { at } from '../../base';
import { getValue, setValue } from '../../user/store';
import { siege } from '../siege.svelte';
import { dropEars, follow, hasEars, openEars, readyTap } from './hearing';
import { Stretches } from './stretch';

export { canListen, EARS_MB } from './hearing';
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

const keep = () => setValue(KEY, { words: sermon.words, heard: sermon.heard, at: sermon.at, outline: $state.snapshot(sermon.outline), saved: sermon.saved });

export async function loadSermon() {
  if (sermon.loaded) return;
  sermon.loaded = true;
  const was = await getValue<Pick<typeof sermon, 'words' | 'heard' | 'at' | 'outline' | 'saved'>>(KEY).catch(() => undefined);
  if (was) Object.assign(sermon, was);
  sermon.kept = await hasEars();
}

let worker: Worker | null = null;
let stop: (() => void) | null = null;
let over: (() => void) | null = null;

async function wake() {
  if (worker) return;
  sermon.state = sermon.kept ? 'waking' : 'fetching';
  sermon.got = 0;
  const w = await openEars((n) => (sermon.got = n), () => {
    sermon.kept = true;
    sermon.state = 'waking';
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
    await readyTap(ctx);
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
  const end = await follow(ctx, mic, (sound, seconds) => {
    sermon.heard += seconds;
    sermon.level = Math.min(1, stretches.hear(sound) * 12);
  });
  sermon.at ||= Date.now();
  sermon.state = 'listening';
  stop = () => {
    end();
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
  await dropEars();
  sermon.kept = false;
}
