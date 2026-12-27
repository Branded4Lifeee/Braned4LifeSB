// Gravel breathes in his pauses, which the owner did not want to hear
// (2026-12-26): the breaths are taken out, the ends trimmed, and a comma is
// given its time. lib/siege/voice/clean.dart does the same in the app.
const RATE = 24_000;
/** Ten milliseconds, and the twenty that are listened to around them. */
const HOP = 240;
const LONG = 480;
/** Quiet enough to be a pause, against the loud parts of the sentence. */
const QUIET = -32;
/** Seconds of quiet at a comma. */
const COMMA = 0.26;

export function join(list: Float32Array[]): Float32Array {
  const out = new Float32Array(list.reduce((n, a) => n + a.length, 0));
  let at = 0;
  for (const a of list) {
    out.set(a, at);
    at += a.length;
  }
  return out;
}

/** How loud the loud parts are: the level only one slice in twenty is over. */
function loud(db: Float32Array): number {
  const s = Float32Array.from(db).sort();
  const p = 0.95 * (s.length - 1);
  const i = Math.floor(p);
  return s[i] + (p - i) * ((s[i + 1] ?? s[i]) - s[i]);
}

const COS = Float32Array.from({ length: LONG }, (_, i) => Math.cos((2 * Math.PI * i) / LONG));
const SIN = Float32Array.from({ length: LONG }, (_, i) => Math.sin((2 * Math.PI * i) / LONG));
const EDGE = Float32Array.from({ length: LONG }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (LONG - 1)));

/** How much a slice is like plain noise, 0 to 1: a breath is, a voice is not. */
function hiss(slice: Float32Array): number {
  let logs = 0;
  let sum = 0;
  for (let k = 0; k <= LONG / 2; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0, p = 0; n < LONG; n++) {
      const v = slice[n] * EDGE[n];
      re += v * COS[p];
      im -= v * SIN[p];
      p += k;
      if (p >= LONG) p -= LONG;
    }
    const e = re * re + im * im + 1e-12;
    logs += Math.log(e);
    sum += e;
  }
  const n = LONG / 2 + 1;
  return Math.exp(logs / n) / (sum / n);
}

function unbreathe(a: Float32Array): Float32Array {
  const count = Math.floor(a.length / HOP);
  const slices: Float32Array[] = [];
  const db = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const s = new Float32Array(LONG);
    let e = 0;
    for (let k = 0; k < LONG; k++) {
      const v = a[i * HOP - HOP / 2 + k] || 0;
      s[k] = v;
      e += v * v;
    }
    slices.push(s);
    db[i] = 10 * Math.log10(e / LONG + 1e-9);
  }
  const top = loud(db);
  const low = Array.from(db, (d) => d - top < QUIET);
  const maybe = Array.from(db, (d, i) => low[i] || (d - top < -17 && hiss(slices[i]) > 0.1));
  const mute = new Uint8Array(count);
  for (let i = 0; i < count; ) {
    if (!maybe[i]) {
      i++;
      continue;
    }
    let j = i;
    let quiet = 0;
    while (j < count && maybe[j]) if (low[j++]) quiet++;
    // Long enough to be a pause, with real quiet in it, or the end of the sentence.
    if (j - i >= 12 && (quiet >= 3 || j >= count - 2)) mute.fill(1, i + 2, j < count - 2 ? j - 2 : count);
    i = j;
  }
  // Sixteen milliseconds from sound to silence, so nothing clicks.
  const soft = 384;
  const gain = (k: number) => (mute[Math.min(count - 1, Math.max(0, Math.floor(k / HOP)))] ? 0 : 1);
  const out = new Float32Array(a.length);
  let sum = 0;
  for (let k = -soft / 2; k < soft / 2; k++) sum += gain(k);
  for (let k = 0; k < a.length; k++) {
    out[k] = a[k] * (sum / soft);
    sum += gain(k + soft / 2) - gain(k - soft / 2);
  }
  return out;
}

/** The quiet stretches, from and to in samples. */
function gaps(y: Float32Array): [number, number][] {
  const count = Math.floor(y.length / HOP);
  const db = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    let e = 0;
    for (let k = 0; k < HOP; k++) e += y[i * HOP + k] ** 2;
    db[i] = 10 * Math.log10(e / HOP + 1e-9);
  }
  const top = loud(db);
  const out: [number, number][] = [];
  for (let i = 0; i < count; ) {
    let j = i;
    while (j < count && db[j] - top < QUIET) j++;
    if (j > i) out.push([i * HOP, j * HOP]);
    i = j + 1;
  }
  return out;
}

export function clean(raw: Float32Array, text: string): Float32Array {
  if (raw.length < LONG) return new Float32Array(0);
  let y = unbreathe(raw);
  const around = gaps(y);
  const first = around[0];
  const last = around[around.length - 1];
  const from = first?.[0] === 0 ? first[1] : 0;
  const to = last && last[1] >= y.length - LONG ? last[0] : y.length;
  if (from >= to) return new Float32Array(0);
  y = y.slice(Math.max(0, from - 480), Math.min(y.length, to + 960));
  if (/[,:;]/.test(text)) {
    const parts: Float32Array[] = [];
    let at = 0;
    for (const [a, b] of gaps(y)) {
      const long = (b - a) / RATE;
      if (long < 0.07 || long >= COMMA || a === 0 || b >= y.length - LONG) continue;
      const middle = (a + b) >> 1;
      parts.push(y.slice(at, middle), new Float32Array(Math.floor((COMMA - long) * RATE)));
      at = middle;
    }
    y = join([...parts, y.slice(at)]);
  }
  // Every sentence as loud as the one before.
  let power = 0;
  for (const v of y) power += v * v;
  const by = 0.09 / Math.sqrt(power / y.length || 1);
  return y.map((v) => Math.max(-1, Math.min(1, v * by)));
}
