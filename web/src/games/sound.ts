// Sound: small ones made on the spot, the app's own loops underneath, and the
// old languages said aloud. All of it goes through one AudioContext, so it can
// be silenced at once and nothing is left playing.
import { host } from './host';
import { state } from './state';
import kept from '../../../assets/sounds/sounds.json';

let ctx: AudioContext | null = null;
let out: GainNode;
/** The page is out of sight. */
let away = false;
/** Hands over the sound engine once it runs; what comes too late is dropped, not piled up. */
function audio(use: (c: AudioContext) => void, patience = 400) {
  if (state.muted || away) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const soft = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(soft).connect(ctx.destination);
    }
  } catch {
    return;
  }
  const c = ctx;
  if (c.state === 'running') return use(c);
  const asked = performance.now();
  void c.resume().then(() => {
    if (c === ctx && !away && !state.muted && performance.now() - asked < patience) use(c);
  }).catch(() => {});
}
// A phone lets a page make sound only from a finger's lift or a click on.
const wake = () => {
  if (ctx && ctx.state !== 'running' && !away && !state.muted) void ctx.resume().catch(() => {});
};
if (typeof window !== 'undefined') for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, wake, true);

const loaded = new Map<string, Promise<AudioBuffer | null>>();
function recording(c: AudioContext, key: string, get: () => Promise<ArrayBuffer>): Promise<AudioBuffer | null> {
  let found = loaded.get(key);
  if (!found) {
    found = get().then((b) => c.decodeAudioData(b)).catch(() => (loaded.delete(key), null));
    loaded.set(key, found);
  }
  return found;
}
function tone(freq: number, at: number, long: number, level: number, type: OscillatorType = 'sine', to = freq) {
  audio((c) => {
    const [o, g] = [c.createOscillator(), c.createGain()];
    const start = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, start + long);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(level, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + long);
    o.connect(g).connect(out);
    o.start(start);
    o.stop(start + long + 0.05);
  });
}
let hiss: AudioBuffer | null = null;
function noise(at: number, long: number, level: number, freq: number, to = freq, q = 1) {
  audio((c) => {
    if (!hiss) {
      hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const [s, f, g] = [c.createBufferSource(), c.createBiquadFilter(), c.createGain()];
    const start = c.currentTime + at;
    s.buffer = hiss;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, start);
    f.frequency.exponentialRampToValueAtTime(to, start + long);
    g.gain.setValueAtTime(level, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + long);
    s.connect(f).connect(g).connect(out);
    s.start(start);
    s.stop(start + long + 0.05);
  });
}
// A bright old scale, so that a run of right answers climbs like a tune.
const SCALE = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8, 1174.7];
export const sfx = {
  tap: () => tone(520, 0, 0.07, 0.12, 'triangle', 400),
  tick: () => tone(1100, 0, 0.03, 0.08),
  good(combo = 1) {
    const f = SCALE[Math.min(combo - 1, SCALE.length - 1)];
    tone(f, 0, 0.5, 0.3, 'triangle');
    tone(f * 1.5, 0.05, 0.6, 0.16);
    tone(f * 2, 0.1, 0.8, 0.1);
  },
  /** Small and bright, climbing as they are picked up in a row. */
  coin(n = 1) {
    const f = SCALE[4 + (n % 5)] * 2;
    tone(f, 0, 0.12, 0.1, 'triangle');
    tone(f * 1.5, 0.04, 0.16, 0.07);
  },
  /** One blast of a ram's horn. */
  horn() {
    tone(196, 0, 0.5, 0.3, 'sawtooth', 220);
    tone(294, 0.03, 0.5, 0.16, 'sawtooth', 330);
  },
  bad() {
    tone(165, 0, 0.22, 0.4, 'triangle', 110);
    tone(110, 0.12, 0.4, 0.4, 'triangle', 82);
  },
  whoosh: () => noise(0, 0.32, 0.35, 500, 2600, 0.8),
  strike() {
    noise(0, 0.24, 0.5, 5200, 1800, 3);
    tone(1900, 0, 0.7, 0.14, 'triangle', 1750);
    tone(2830, 0, 0.5, 0.08);
  },
  stone() {
    noise(0, 0.36, 0.9, 210, 60, 0.7);
    tone(74, 0, 0.35, 0.6, 'sine', 40);
  },
  crack() {
    noise(0, 0.14, 0.9, 1500, 300, 0.6);
    noise(0.07, 0.4, 0.5, 700, 120, 0.6);
  },
  scratch: () => noise(0, 0.05, 0.08, 3400, 2600, 2),
  win() {
    [0, 2, 3, 5, 7, 8].forEach((n, i) => {
      tone(SCALE[n], i * 0.09, 0.9, 0.24, 'triangle');
      tone(SCALE[n] / 2, i * 0.09, 1.1, 0.14);
    });
    noise(0.5, 1.2, 0.12, 6000, 9000, 1);
  },
  open() {
    noise(0, 0.5, 0.3, 700, 3200, 0.8);
    [3, 5, 8, 10].forEach((n, i) => tone(SCALE[n], 0.2 + i * 0.07, 1.2, 0.16));
  },
  beat: (strong: boolean) => tone(strong ? 150 : 105, 0, strong ? 0.35 : 0.2, strong ? 0.8 : 0.45, 'sine', 60),
};
const LEAD = kept.lead;
const loops = kept.sounds as Record<string, { loop?: number }>;
/** One of the app's own recordings, once. */
export function play(name: string, level = 0.7) {
  audio((c) => void recording(c, name, () => host.sound(name)).then((buffer) => {
    if (!buffer || c !== ctx || away || state.muted) return;
    const [s, g] = [c.createBufferSource(), c.createGain()];
    s.buffer = buffer;
    g.gain.value = level;
    s.connect(g).connect(out);
    s.start();
  }));
}

interface Bed {
  name: string;
  stop?: () => void;
}
let bedNow = null as Bed | null;
/** The sound of a place, for as long as you are there. */
export function bed(name: string | null, level = 0.32) {
  if (bedNow?.name === name) return;
  bedNow?.stop?.();
  bedNow = null;
  if (!name || state.muted) return;
  const mine: Bed = { name };
  bedNow = mine;
  // It may have to wait for the first touch, however long that takes.
  audio((c) => void recording(c, name, () => host.sound(name)).then((buffer) => {
    if (!buffer || c !== ctx || bedNow !== mine) return;
    const [s, g] = [c.createBufferSource(), c.createGain()];
    s.buffer = buffer;
    s.loop = true;
    const long = loops[name]?.loop;
    if (long) (s.loopStart = LEAD), (s.loopEnd = Math.min(buffer.duration, LEAD + long));
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(level, c.currentTime + 1);
    s.connect(g).connect(out);
    s.start(0, long ? LEAD : 0);
    mine.stop = () => {
      const t = c.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.6);
      s.stop(t + 0.65);
    };
  }), Infinity);
}

let words: Promise<Record<string, string>> | null = null;
let speaking: AudioBufferSourceNode | null = null;
/** Says a word of an old language: the games' own recording of it, else the device's voice. */
export function speak(text: string, lang: string, rate: number) {
  audio((c) => void (async () => {
    words ??= import('./said.json').then((m) => m.default as Record<string, string>);
    const clip = (await words)[text];
    if (!clip) return host.say(text, lang, rate);
    const buffer = await recording(c, `said ${text}`, async () => Uint8Array.from(atob(clip), (x) => x.charCodeAt(0)).buffer);
    if (!buffer || c !== ctx || away || state.muted) return;
    hushed();
    const [s, g] = [c.createBufferSource(), c.createGain()];
    s.buffer = buffer;
    g.gain.value = 1.9;
    s.connect(g).connect(out);
    s.start();
    speaking = s;
  })().catch(() => {}), 1500);
}
export function hushed() {
  speaking?.stop();
  speaking = null;
}
/** The page was left, or came back. */
export function still(on: boolean) {
  away = on;
  if (on) void ctx?.suspend().catch(() => {});
  else wake();
}
/** Mute, or not. */
export function muted(on: boolean) {
  if (on) hushed(), void ctx?.suspend().catch(() => {});
  else wake();
}
/** The games were closed: nothing may go on sounding. */
export function silence() {
  bedNow = null;
  speaking = null;
  loaded.clear();
  void ctx?.close().catch(() => {});
  ctx = null;
}
