// Gravel, Siege's English voice, made on the person's device and away from the
// page. This file runs twice, side by side, so one sentence is turned into
// sound while the next is thought out:
//
//   "mind"   a sentence becomes the shape of its sound, 12.5 steps a second
//   "mouth"  that shape becomes sound at 24,000 samples a second (clean.ts
//            then takes the breaths out)
//
// The files come from tool/voices/live/build.py; notes/SIEGE.md, "Gravel".
import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { clean, join } from './clean';
import { splitter } from './tokens';

/** Small steps from noise to sound; five is what the owner heard and chose. */
const STEPS = 5;
/** Steps kept after the voice says it is done, so the last sound rings out. */
const TAIL = 3;
/** Forty seconds, far past any sentence. */
const MOST = 500;
/** One step of memory in one of the six layers: 16 heads of 64 numbers. */
const STEP = 16 * 64;
const LAYERS = 6;

type State = Record<string, ort.Tensor>;
type Info = { vocab: [string, number][]; decoder: { inputs: [string, number[], string][] } };

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
// Two of these run at once, so each takes half of what the device has.
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) >> 1)) : 1;

const S: { main?: ort.InferenceSession; words?: ort.InferenceSession; flow?: ort.InferenceSession; mouth?: ort.InferenceSession } = {};
let split: (text: string) => number[];
let info: Info;
/** The memory after hearing Gravel once: every sentence begins from it. */
let heard: State;

const floats = (d: Float32Array, dims: number[]) => new ort.Tensor('float32', d, dims);
const steps = (s: State) => s.state_0.dims[2];

/** An empty memory with room for `room` steps. */
function blank(room: number): State {
  const s: State = {};
  for (let i = 0; i < LAYERS * 3; i += 3) {
    s[`state_${i}`] = floats(new Float32Array(2 * room * STEP), [2, 1, room, 16, 64]);
    s[`state_${i + 1}`] = floats(new Float32Array(0), [0]);
    s[`state_${i + 2}`] = new ort.Tensor('int64', new BigInt64Array(1), [1]);
  }
  return s;
}

/** The same memory with more room. Only what a sentence needs is carried, as all of it is copied at each step. */
function grown(from: State, room: number): State {
  const s = blank(room);
  const was = steps(from) * STEP;
  for (let i = 0; i < LAYERS * 3; i += 3) {
    const a = from[`state_${i}`].data as Float32Array;
    const to = s[`state_${i}`].data as Float32Array;
    to.set(a.subarray(0, was), 0);
    to.set(a.subarray(was), room * STEP);
    s[`state_${i + 2}`] = new ort.Tensor('int64', (from[`state_${i + 2}`].data as BigInt64Array).slice(), [1]);
  }
  return s;
}

async function think(state: State, last: Float32Array, words?: ort.Tensor) {
  const r = await S.main!.run({ sequence: floats(last, [1, last.length / 32, 32]), text_embeddings: words ?? floats(new Float32Array(0), [1, 0, 1024]), ...state });
  for (let i = 0; i < LAYERS * 3; i++) state[`state_${i}`] = r[`out_state_${i}`];
  return r;
}

/** Noise that is the same each time, so a sentence always comes out the same. */
function dice(seed: number): () => number {
  let a = seed;
  const u = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
}

async function shape(text: string): Promise<Float32Array> {
  const ids = split(text);
  if (!ids.length) return new Float32Array(0);
  const words = (await S.words!.run({ token_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]) })).embeddings;
  let used = steps(heard) + ids.length;
  let room = used + 40 + ids.length * 5;
  let state = grown(heard, room);
  await think(state, new Float32Array(0), words);
  const roll = dice(1);
  const wide = Math.sqrt(0.7);
  const made: Float32Array[] = [];
  let last: Float32Array = new Float32Array(32).fill(NaN);
  let end = -1;
  for (let step = 0; step < MOST; step++) {
    if (used + 1 >= room) state = grown(state, (room += 80));
    const r = await think(state, last);
    used++;
    if (end < 0 && (r.eos_logit.data[0] as number) > -4) end = step;
    if (end > 0 && step >= end + TAIL) break;
    const x = Float32Array.from({ length: 32 }, () => roll() * wide);
    for (let k = 0; k < STEPS; k++) {
      const one = (n: number) => floats(new Float32Array([n / STEPS]), [1, 1]);
      const way = (await S.flow!.run({ c: r.conditioning, s: one(k), t: one(k + 1), x: floats(x.slice(), [1, 32]) })).flow_dir.data as Float32Array;
      for (let i = 0; i < 32; i++) x[i] += way[i] / STEPS;
    }
    made.push(x);
    last = x;
  }
  return join(made);
}

async function sound(made: Float32Array): Promise<Float32Array> {
  const state: State = {};
  for (const [name, dims, type] of info.decoder.inputs) {
    const n = dims.reduce((p, q) => p * q, 1);
    state[name] = type.includes('bool') ? new ort.Tensor('bool', new Uint8Array(n), dims) : type.includes('int64') ? new ort.Tensor('int64', new BigInt64Array(n), dims) : floats(new Float32Array(n), dims);
  }
  const out: Float32Array[] = [];
  for (let i = 0; i < made.length; i += 15 * 32) {
    const part = made.slice(i, i + 15 * 32);
    const r = await S.mouth!.run({ latent: floats(part, [1, part.length / 32, 32]), ...state });
    for (const [name] of info.decoder.inputs) state[name] = r[`out_${name}`];
    out.push(r.audio_frame.data as Float32Array);
  }
  return join(out);
}

const open = async (b: Blob) => ort.InferenceSession.create(new Uint8Array(await b.arrayBuffer()), { executionProviders: ['wasm'] });

type Told =
  | { type: 'mind'; info: Blob; main: Blob; words: Blob; flow: Blob; voice: Blob }
  | { type: 'mouth'; info: Blob; mouth: Blob }
  | { type: 'think'; id: number; text: string }
  | { type: 'sound'; id: number; text: string; made: Float32Array };

let queue: Promise<unknown> = Promise.resolve();
self.onmessage = (e: MessageEvent<Told>) => {
  const m = e.data;
  queue = queue.then(async () => {
    try {
      if (m.type === 'mind') {
        info = JSON.parse(await m.info.text());
        split = splitter(info.vocab);
        S.words = await open(m.words);
        S.flow = await open(m.flow);
        S.main = await open(m.main);
        const voice = new Float32Array(await m.voice.arrayBuffer());
        heard = blank(voice.length / 1024);
        await think(heard, new Float32Array(0), floats(voice, [1, voice.length / 1024, 1024]));
        self.postMessage({ type: 'ready' });
      } else if (m.type === 'mouth') {
        info = JSON.parse(await m.info.text());
        S.mouth = await open(m.mouth);
        self.postMessage({ type: 'ready' });
      } else if (m.type === 'think') {
        const made = await shape(m.text);
        self.postMessage({ type: 'thought', id: m.id, text: m.text, made }, { transfer: [made.buffer] });
      } else {
        const said = clean(await sound(m.made), m.text);
        self.postMessage({ type: 'said', id: m.id, sound: said }, { transfer: [said.buffer] });
      }
    } catch (err) {
      self.postMessage({ type: 'failed', id: 'id' in m ? m.id : null, why: String((err as Error)?.message ?? err) });
    }
  });
};
