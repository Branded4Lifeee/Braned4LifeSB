// Sound: small ones made on the spot, and the app's own loops underneath.
import { host } from './host';
import { state } from './state';

let ctx: AudioContext | null = null;
let out: GainNode;
function audio(): AudioContext | null {
  if (state.muted) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone(freq: number, at: number, long: number, level: number, type: OscillatorType = 'sine', to = freq) {
  const c = audio();
  if (!c) return;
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
}
let hiss: AudioBuffer | null = null;
function noise(at: number, long: number, level: number, freq: number, to = freq, q = 1) {
  const c = audio();
  if (!c) return;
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
}
// A bright old scale, so that a run of right answers climbs like a tune.
const SCALE = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8, 1174.7];
export const sfx = {
  tap: () => tone(520, 0, 0.07, 0.12, 'triangle', 400),
  tick: () => tone(1100, 0, 0.03, 0.06, 'square'),
  good(combo = 1) {
    const f = SCALE[Math.min(combo - 1, SCALE.length - 1)];
    tone(f, 0, 0.5, 0.3, 'triangle');
    tone(f * 1.5, 0.05, 0.6, 0.16);
    tone(f * 2, 0.1, 0.8, 0.1);
  },
  bad() {
    tone(130, 0, 0.4, 0.4, 'sawtooth', 62);
    noise(0, 0.2, 0.3, 300, 90);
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
/** One of the app's own recordings, once. */
export function play(name: string, level = 0.7) {
  if (state.muted) return;
  const a = new Audio(host.sound(name));
  a.volume = level;
  void a.play().catch(() => {});
}

let bedNow: { name: string; el: HTMLAudioElement; level: number } | null = null;
function fade(el: HTMLAudioElement, to: number, then?: () => void) {
  const from = el.volume;
  const began = performance.now();
  const id = setInterval(() => {
    const p = Math.min(1, (performance.now() - began) / 900);
    el.volume = from + (to - from) * p;
    if (p === 1) {
      clearInterval(id);
      then?.();
    }
  }, 50);
}
/** The sound of a place, for as long as you are there. */
export function bed(name: string | null, level = 0.32) {
  if (bedNow?.name === name) return;
  const old = bedNow;
  if (old) fade(old.el, 0, () => old.el.pause());
  bedNow = null;
  if (!name || state.muted) return;
  const el = new Audio(host.sound(name));
  el.loop = true;
  el.volume = 0;
  bedNow = { name, el, level };
  void el.play().then(() => fade(el, level)).catch(() => {});
}
/** The page was left, or came back. */
export function still(on: boolean) {
  if (on) {
    bedNow?.el.pause();
    void ctx?.suspend();
  } else if (!state.muted) {
    void bedNow?.el.play().catch(() => {});
    void ctx?.resume();
  }
}
