// The quick ears (Moonshine base, English): they work only as long as the
// speech is, where the others (ears.ts) always work through half a minute. So
// a sermon can be followed on other phones while it is preached.
import type { InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import { stuck } from './ears';

const START = 1;
const END = 2;
const HEADS = 8;
const EACH = 52;
/** No one says more word pieces than this in a second. */
const A_SECOND = 6.5;

/** The word pieces by number, from the tokenizer's file. */
export function quickPieces(file: { model: { vocab: Record<string, number> }; added_tokens: { id: number }[] }): string[] {
  const out: string[] = [];
  for (const [piece, id] of Object.entries(file.model.vocab)) out[id] = piece;
  for (const mark of file.added_tokens) out[mark.id] = '';
  return out;
}

export function quickWords(ids: number[], pieces: string[]): string {
  const bytes = ids.flatMap((id) => {
    const p = pieces[id] ?? '';
    const byte = /^<0x([0-9A-F]{2})>$/.exec(p);
    return byte ? [parseInt(byte[1], 16)] : [...new TextEncoder().encode(p.replaceAll('▁', ' '))];
  });
  return new TextDecoder().decode(Uint8Array.from(bytes)).trim();
}

export async function writeQuick(sound: Float32Array, m: { read: InferenceSession; write: InferenceSession; pieces: string[]; Tensor: typeof Tensor }): Promise<string> {
  const seen = await m.read.run({ [m.read.inputNames[0]]: new m.Tensor('float32', sound, [1, sound.length]) });
  const heard = seen[m.read.outputNames[0]];
  const kept: Record<string, Tensor> = {};
  const wants = m.write.inputNames.filter((n) => n.startsWith('past_key_values'));
  for (const n of wants) kept[n] = new m.Tensor('float32', new Float32Array(0), [1, HEADS, 0, EACH]);
  const ids: number[] = [];
  let next = START;
  const most = Math.ceil((sound.length / 16_000) * A_SECOND);
  for (let step = 0; step < most; step++) {
    const out = await m.write.run({
      input_ids: new m.Tensor('int64', BigInt64Array.from([BigInt(next)]), [1, 1]),
      encoder_hidden_states: heard,
      use_cache_branch: new m.Tensor('bool', [step > 0], [1]),
      ...kept,
    });
    for (const n of wants) if (step === 0 || n.includes('decoder')) kept[n] = out[n.replace('past_key_values', 'present')];
    const all = out.logits.data as Float32Array;
    next = 0;
    for (let i = 1; i < all.length; i++) if (all[i] > all[next]) next = i;
    if (next === END) break;
    ids.push(next);
    const cut = stuck(ids);
    if (cut !== null) {
      ids.length = cut;
      break;
    }
  }
  return quickWords(ids, m.pieces);
}
