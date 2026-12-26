// Makes Siege's voice, away from the page so nothing stutters. It gets the
// files from the page (voice.svelte.ts keeps them on the device) and turns one
// sentence at a time into sound at 24,000 samples a second.
import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { phonemize } from 'phonemizer';
import { ids, sonidos, sounds } from './sounds';

let session: ort.InferenceSession | null = null;
let style: Float32Array | null = null;

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

async function speak(text: string, speed: number, lang: string): Promise<Float32Array> {
  const list = ids(lang === 'es' ? sonidos(text) : await sounds(text, phonemize));
  if (list.length <= 2) return new Float32Array(0);
  // One row of the voice for each length of sentence.
  const row = Math.min(list.length - 2, style!.length / 256 - 1) * 256;
  const out = await session!.run({
    input_ids: new ort.Tensor('int64', BigInt64Array.from(list, BigInt), [1, list.length]),
    style: new ort.Tensor('float32', style!.slice(row, row + 256), [1, 256]),
    speed: new ort.Tensor('float32', [speed], [1]),
  });
  return out[session!.outputNames[0]].data as Float32Array;
}

let queue: Promise<unknown> = Promise.resolve();

self.onmessage = (e: MessageEvent) => {
  const m = e.data as { type: 'load'; model: Blob; voice: Blob } | { type: 'say'; id: number; text: string; speed: number; lang: string };
  queue = queue.then(async () => {
    try {
      if (m.type === 'load') {
        style = new Float32Array(await m.voice.arrayBuffer());
        session = await ort.InferenceSession.create(new Uint8Array(await m.model.arrayBuffer()), { executionProviders: ['wasm'] });
        self.postMessage({ type: 'ready' });
      } else {
        const sound = await speak(m.text, m.speed, m.lang);
        self.postMessage({ type: 'said', id: m.id, sound }, { transfer: [sound.buffer] });
      }
    } catch (err) {
      self.postMessage({ type: 'failed', id: m.type === 'say' ? m.id : null, why: String((err as Error)?.message ?? err) });
    }
  });
};
