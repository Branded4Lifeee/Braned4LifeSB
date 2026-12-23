// Siege's ears: turns half a minute of speech into words on the person's own
// device, so a sermon never leaves it. The sound becomes a picture of its
// pitches (log-mel), one network reads the picture, and another writes the
// words one piece at a time. Runs in listener.worker.ts.
import type { InferenceSession, Tensor } from 'onnxruntime-web/wasm';

export const RATE = 16_000;
/** The ears always hear thirty seconds; shorter sound is followed by silence. */
export const WINDOW = 30 * RATE;
const BINS = 201;
const MELS = 80;
const FRAMES = 3000;

/** Pitches as people hear them: even steps up to 1,000, then by ratio (Slaney's scale). */
const toMel = (hz: number) => (hz < 1000 ? hz / (200 / 3) : 15 + Math.log(hz / 1000) / (Math.log(6.4) / 27));
const toHz = (mel: number) => (mel < 15 ? mel * (200 / 3) : 1000 * Math.exp((mel - 15) * (Math.log(6.4) / 27)));

let tables: { cos: Float32Array; sin: Float32Array; window: Float32Array; filters: Float32Array; from: Int32Array; to: Int32Array } | null = null;
function prepare() {
  if (tables) return tables;
  const cos = new Float32Array(400);
  const sin = new Float32Array(400);
  const window = new Float32Array(400);
  for (let i = 0; i < 400; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / 400);
    sin[i] = Math.sin((2 * Math.PI * i) / 400);
    window[i] = 0.5 - 0.5 * cos[i];
  }
  const edges = Array.from({ length: MELS + 2 }, (_, i) => toHz((toMel(8000) * i) / (MELS + 1)));
  const filters = new Float32Array(MELS * BINS);
  const from = new Int32Array(MELS).fill(BINS);
  const to = new Int32Array(MELS);
  for (let m = 0; m < MELS; m++)
    for (let b = 0; b < BINS; b++) {
      const hz = b * 40;
      const w = Math.min((hz - edges[m]) / (edges[m + 1] - edges[m]), (edges[m + 2] - hz) / (edges[m + 2] - edges[m + 1]));
      if (w <= 0) continue;
      filters[m * BINS + b] = (w * 2) / (edges[m + 2] - edges[m]);
      from[m] = Math.min(from[m], b);
      to[m] = b + 1;
    }
  return (tables = { cos, sin, window, filters, from, to });
}

/** The picture of up to thirty seconds of sound: 80 pitches by 3,000 moments. */
export function picture(sound: Float32Array): Float32Array {
  const { cos, sin, window, filters, from, to } = prepare();
  const out = new Float32Array(MELS * FRAMES).fill(-10);
  const length = Math.min(sound.length, WINDOW);
  const moments = Math.min(FRAMES, Math.ceil(length / 160) + 2);
  const frame = new Float32Array(400);
  const power = new Float32Array(BINS);
  let most = -10;
  for (let t = 0; t < moments; t++) {
    for (let i = 0; i < 400; i++) {
      // The first moment looks back past the beginning, into its mirror.
      const at = Math.abs(t * 160 - 200 + i);
      frame[i] = at < length ? sound[at] * window[i] : 0;
    }
    // 400 splits into even and odd halves, which share most of the work.
    for (let k = 0; k <= 100; k++) {
      let er = 0, ei = 0, or = 0, oi = 0;
      for (let i = 0, a = 0; i < 400; i += 2) {
        er += frame[i] * cos[a];
        ei -= frame[i] * sin[a];
        or += frame[i + 1] * cos[a];
        oi -= frame[i + 1] * sin[a];
        a += 2 * k;
        if (a >= 400) a -= 400;
      }
      const r = or * cos[k] + oi * sin[k];
      const j = oi * cos[k] - or * sin[k];
      power[k] = (er + r) ** 2 + (ei + j) ** 2;
      power[200 - k] = (er - r) ** 2 + (ei - j) ** 2;
    }
    for (let m = 0; m < MELS; m++) {
      let sum = 0;
      for (let b = from[m]; b < to[m]; b++) sum += power[b] * filters[m * BINS + b];
      const v = Math.log10(Math.max(sum, 1e-10));
      out[m * FRAMES + t] = v;
      if (v > most) most = v;
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = (Math.max(out[i], most - 8) + 4) / 4;
  return out;
}

const START = 50258;
const END = 50257;
const LANGUAGE: Record<string, number> = { en: 50259, de: 50261, es: 50262, fr: 50265, it: 50274, vi: 50278 };
const WRITE = 50359;
const NO_TIMES = 50363;
/** No one says more than this in half a minute. */
const MOST = 200;

/** The bytes each letter of a word piece stands for. */
const letters = (() => {
  const own = (b: number) => (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || (b >= 174 && b <= 255);
  const map = new Map<string, number>();
  for (let b = 0, extra = 0; b < 256; b++) map.set(String.fromCharCode(own(b) ? b : 256 + extra++), b);
  return map;
})();

export function readPieces(ids: number[], pieces: string[]): string {
  return new TextDecoder().decode(Uint8Array.from(ids.flatMap((id) => [...(pieces[id] ?? '')].map((c) => letters.get(c) ?? 32)))).trim();
}

/** The same few words over and over: the ears are stuck, usually on music. */
export function stuck(ids: number[]): number | null {
  for (let n = 1; n <= 12; n++) {
    const times = n < 3 ? 6 : 3;
    if (ids.length < n * times) continue;
    const last = ids.slice(-n).join();
    let same = 1;
    while (same < times && ids.slice(-n * (same + 1), -n * same).join() === last) same++;
    if (same === times) return ids.length - n * (times - 1);
  }
  return null;
}

type Make = typeof Tensor;

export async function writeWords(sound: Float32Array, lang: string, m: { read: InferenceSession; write: InferenceSession; pieces: string[]; Tensor: Make }): Promise<string> {
  const seen = await m.read.run({ input_features: new m.Tensor('float32', picture(sound), [1, MELS, FRAMES]) });
  const heard = seen[m.read.outputNames[0]];
  const kept: Record<string, Tensor> = {};
  const wants = m.write.inputNames.filter((n) => n.startsWith('past_key_values'));
  const heads = heard.dims[2] / 64;
  for (const n of wants) kept[n] = new m.Tensor('float32', new Float32Array(0), [1, heads, 0, 64]);
  const ids: number[] = [];
  let next = [START, LANGUAGE[lang] ?? LANGUAGE.en, WRITE, NO_TIMES];
  for (let step = 0; step < MOST; step++) {
    const out = await m.write.run({
      input_ids: new m.Tensor('int64', BigInt64Array.from(next, BigInt), [1, next.length]),
      encoder_hidden_states: heard,
      use_cache_branch: new m.Tensor('bool', [step > 0], [1]),
      ...kept,
    });
    for (const n of wants) if (step === 0 || n.includes('decoder')) kept[n] = out[n.replace('past_key_values', 'present')];
    const all = out.logits.data as Float32Array;
    const width = out.logits.dims[2];
    const from = all.length - width;
    let best = END;
    // Only words, or the end.
    for (let i = 0; i < END; i++) if (all[from + i] > all[from + best]) best = i;
    if (best === END) break;
    ids.push(best);
    const cut = stuck(ids);
    if (cut !== null) {
      ids.length = cut;
      break;
    }
    next = [best];
  }
  return readPieces(ids, m.pieces);
}
