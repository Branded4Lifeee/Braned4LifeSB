// The leader's side of the sermon in my language: this phone hears the
// preacher, writes the words down by itself and sends only the words to the
// room. The sound never leaves it.
import { follow, hasQuickEars, openEars, readyTap } from '../siege/sermon/hearing';
import { Stretches } from '../siege/sermon/stretch';
import { appHears } from './api';
import { sentencesOf } from './spokenrefs';
import { tell } from './room.svelte';

export const preaching = $state({
  state: 'off' as 'off' | 'fetching' | 'waking' | 'on',
  got: 0,
  level: 0,
  /** Stretches of speech still to be written down. */
  behind: 0,
  slow: false,
  problem: '' as '' | 'microphone' | 'ears' | 'offline' | 'app',
});

type Stretch = { sound: Float32Array; paused: boolean };
let worker: Worker | null = null;
let stop: (() => void) | null = null;
let queue: Stretch[] = [];
let busy: Stretch | null = null;
let rest = '';

/** Sends whole sentences; what broke off in the middle waits for its end. */
export function whole(before: string, text: string, paused: boolean): { say: string; rest: string } {
  const all = `${before} ${text}`.trim();
  if (paused || !all) return { say: all, rest: '' };
  const parts = sentencesOf(all);
  const last = parts.pop() ?? '';
  // Never hold back so much that the listener wonders.
  if (last.length > 220) return { say: all, rest: '' };
  return { say: parts.join(' '), rest: last.replace(/[.,]+$/, '') };
}

function next() {
  if (busy || !worker) return;
  // A phone that cannot keep up lets the oldest go, so the words stay near the present.
  while (queue.length > 4) {
    queue.shift();
    preaching.slow = true;
  }
  busy = queue.shift() ?? null;
  preaching.behind = queue.length + (busy ? 1 : 0);
  if (busy) worker.postMessage({ type: 'write', sound: busy.sound, lang: 'en' }, [busy.sound.buffer]);
}

export async function startPreaching() {
  if (preaching.state !== 'off') return;
  Object.assign(preaching, { problem: '', slow: false, behind: 0, got: 0 });
  if (!appHears) return void (preaching.problem = 'app');
  let mic: MediaStream;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
  } catch {
    preaching.problem = 'microphone';
    return;
  }
  const ctx = new AudioContext();
  try {
    preaching.state = (await hasQuickEars()) ? 'waking' : 'fetching';
    worker = await openEars((n) => (preaching.got = n), () => (preaching.state = 'waking'), true);
    await readyTap(ctx);
  } catch {
    mic.getTracks().forEach((x) => x.stop());
    void ctx.close();
    worker?.terminate();
    worker = null;
    preaching.state = 'off';
    preaching.problem = navigator.onLine ? 'ears' : 'offline';
    return;
  }
  queue = [];
  busy = null;
  rest = '';
  worker.onmessage = (e) => {
    const was = busy;
    busy = null;
    const now = whole(rest, String(e.data.text ?? '').trim(), was?.paused ?? true);
    rest = now.rest;
    if (now.say) tell({ t: 'said', text: now.say });
    next();
  };
  worker.onerror = () => {
    preaching.problem = 'ears';
    stopPreaching();
  };
  const stretches = new Stretches((sound, _from, _to, paused) => {
    queue.push({ sound, paused });
    next();
  }, { good: 5, most: 11, soft: true });
  const end = await follow(ctx, mic, (sound) => (preaching.level = Math.min(1, stretches.hear(sound) * 12)));
  stop = end;
  preaching.state = 'on';
  tell({ t: 'saying', on: true });
}

export function stopPreaching() {
  if (rest) tell({ t: 'said', text: rest });
  stop?.();
  stop = null;
  worker?.terminate();
  worker = null;
  queue = [];
  busy = null;
  rest = '';
  Object.assign(preaching, { state: 'off', level: 0, behind: 0 });
  tell({ t: 'saying', on: false });
}
