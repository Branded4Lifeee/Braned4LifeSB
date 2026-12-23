// Talking with Siege (notes/SIEGE.md, "Siege's voice").
//
//   GET  /voice/<file>   the files Siege's voice is made from on the person's
//                        own device: kept in R2 after the first time
//   POST /hear?lang=en   a spoken question; answers { text }
//
// A recording is turned into words and dropped: it is never kept.
import { tierOf, type AccessEnv } from './access';
import { addSiteUse, allowance, HEARS, hearsToday, count, siteOpen, siteUsed, whoIs } from './guard';
import type { AiBinding } from './model';
import type { D1Database } from '../account';

// One fixed version of the voice, so every device gets the same files.
const FROM = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const EARS = 'https://huggingface.co/onnx-community/whisper-base/resolve/27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c';
const VOICE_FILES: Record<string, { from: string; bytes: number }> = {
  'model-1': { from: `${FROM}/onnx/model_quantized.onnx`, bytes: 92_361_116 },
  'fenrir-1': { from: `${FROM}/voices/am_fenrir.bin`, bytes: 522_240 },
  // The ears that write a sermon down on the person's own device (src/lib/siege/sermon).
  'ears-read-1': { from: `${EARS}/onnx/encoder_model_quantized.onnx`, bytes: 23_201_314 },
  'ears-write-1': { from: `${EARS}/onnx/decoder_model_merged_quantized.onnx`, bytes: 53_693_315 },
  'ears-words-1': { from: `${EARS}/vocab.json`, bytes: 1_036_584 },
};

interface VoiceFiles {
  get(key: string): Promise<{ body: ReadableStream | null; size: number } | null>;
  put(key: string, value: ReadableStream): Promise<unknown>;
}
interface Waits {
  waitUntil(p: Promise<unknown>): void;
}

export async function voiceFile(name: string, files: VoiceFiles | undefined, ctx?: Waits, get: typeof fetch = fetch): Promise<Response> {
  const file = Object.hasOwn(VOICE_FILES, name) ? VOICE_FILES[name] : null;
  if (!file) return new Response('Not found', { status: 404 });
  const headers = { 'content-type': 'application/octet-stream', 'content-length': String(file.bytes), 'cache-control': 'public, max-age=31536000, immutable' };
  const key = `siege-voice/${name}`;
  const kept = await files?.get(key);
  if (kept?.body && kept.size === file.bytes) return new Response(kept.body, { headers });
  const r = await get(file.from);
  if (!r.ok || !r.body) return new Response('Not ready', { status: 502, headers: { 'cache-control': 'no-store' } });
  if (files) {
    ctx?.waitUntil(
      (async () => {
        const again = await get(file.from);
        // R2 takes a stream only when its length is known.
        if (again.ok && again.body && Number(again.headers.get('content-length')) === file.bytes) await files.put(key, again.body);
      })().catch((e) => console.error('siege voice keep', String(e).slice(0, 200))),
    );
  }
  return new Response(r.body, { headers });
}

/** About 45 seconds of speech, the most the page records (voice/ear.ts). */
export const MOST_SOUND = 1_500_000;
const HEAR_MODEL = '@cf/openai/whisper-large-v3-turbo';
const NEURONS_A_MINUTE = 47;

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** What is heard in silence and noise: not a question. */
const NOTHING = /^(thank you|thanks for watching|you|bye|\W*)[.!]*$/i;

export async function hear(request: Request, env: AccessEnv & { AI: AiBinding; DB: D1Database }, user: string | null, lang: string, now: number, ctx?: Waits): Promise<Response> {
  if (!/^audio\/wav/.test(request.headers.get('content-type') ?? '')) return Response.json({ error: 'bad request' }, { status: 415 });
  if (Number(request.headers.get('content-length') ?? 0) > MOST_SOUND) return Response.json({ error: 'too long' }, { status: 413 });
  const who = await whoIs(request, user);
  const full = (await tierOf(env.DB, env, user)) === 'full';
  const left = await allowance(env.DB, who, !!user, now, full);
  const heard = await hearsToday(env.DB, who, now);
  if (!full && (left.asks <= 0 || heard >= (user ? HEARS.signedIn : HEARS.signedOut))) return Response.json({ error: 'limit', signedIn: !!user, left }, { status: 429 });
  if (!siteOpen(await siteUsed(env.DB, now), !!user, full)) return Response.json({ error: 'resting', left }, { status: 429 });
  const sound = new Uint8Array(await request.arrayBuffer());
  if (!sound.length) return Response.json({ error: 'bad request' }, { status: 400 });
  if (sound.length > MOST_SOUND) return Response.json({ error: 'too long' }, { status: 413 });
  await count(env.DB, who, 'hears', now);
  try {
    const out = (await env.AI.run(HEAR_MODEL, {
      audio: base64(sound),
      task: 'transcribe',
      language: lang,
      vad_filter: true,
      initial_prompt: 'A question about the Bible, for Siege.',
    })) as { text?: unknown; transcription_info?: { duration?: number } };
    const minutes = Math.max(0.1, Math.min(2, Number(out?.transcription_info?.duration ?? 60) / 60));
    const used = addSiteUse(env.DB, minutes * NEURONS_A_MINUTE, now);
    if (ctx) ctx.waitUntil(used);
    else await used;
    const text = typeof out?.text === 'string' ? out.text.trim().slice(0, 4000) : '';
    return Response.json({ text: NOTHING.test(text) ? '' : text }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    const why = String((e as Error)?.message ?? e);
    console.error('siege hear', why.slice(0, 300));
    if (/3036|allocation/i.test(why)) return Response.json({ error: 'resting', left }, { status: 429 });
    return Response.json({ error: 'server' }, { status: 502 });
  }
}
