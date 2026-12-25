// Writes a sermon down away from the page, one stretch of speech at a time.
// The sound comes from the page and never leaves the device.
import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { writeWords } from './ears';
import { quickPieces, writeQuick } from './quick';

ort.env.wasm.wasmPaths = { wasm: wasmUrl };
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;

let ears: Parameters<typeof writeWords>[2] | null = null;
let quick = false;
let queue: Promise<unknown> = Promise.resolve();

self.onmessage = (e: MessageEvent) => {
  const m = e.data as { type: 'load'; files: Blob[]; quick?: boolean } | { type: 'write'; sound: Float32Array; lang: string };
  queue = queue.then(async () => {
    try {
      if (m.type === 'load') {
        const open = async (b: Blob) => ort.InferenceSession.create(new Uint8Array(await b.arrayBuffer()), { executionProviders: ['wasm'] });
        const read = await open(m.files[0]);
        const write = await open(m.files[1]);
        const words = JSON.parse(await m.files[2].text());
        quick = !!m.quick;
        const pieces: string[] = quick ? quickPieces(words) : [];
        if (!quick) for (const [piece, id] of Object.entries(words as Record<string, number>)) pieces[id] = piece;
        ears = { read, write, pieces, Tensor: ort.Tensor };
        self.postMessage({ type: 'ready' });
      } else self.postMessage({ type: 'wrote', text: await (quick ? writeQuick(m.sound, ears!) : writeWords(m.sound, m.lang, ears!)) });
    } catch (err) {
      self.postMessage({ type: m.type === 'load' ? 'failed' : 'wrote', text: '', why: String((err as Error)?.message ?? err) });
    }
  });
};
