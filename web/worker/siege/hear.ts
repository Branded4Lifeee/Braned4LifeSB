// Talking with Siege (notes/SIEGE.md, "Siege's voice").
//
//   GET  /voice/<file>   the files Siege's voice is made from on the person's
//                        own device: kept in R2 after the first time
//   POST /hear?lang=en   a spoken question; answers { text }. With for=verse it
//                        is a verse said from memory, counted by itself
//
// A recording is turned into words and dropped: it is never kept.
import { tierOf, type AccessEnv } from './access';
import { addSiteUse, allowance, HEARS, hearsToday, RECITES, recitesToday, count, siteOpen, siteUsed, whoIs } from './guard';
import type { AiBinding } from './model';
import type { D1Database } from '../account';

// One fixed version of the voice, so every device gets the same files.
const FROM = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231';
const EARS = 'https://huggingface.co/onnx-community/whisper-base/resolve/27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c';
// Moonshine (MIT license): hears a few seconds at a time, for a sermon followed live.
const QUICK = 'https://huggingface.co/onnx-community/moonshine-base-ONNX/resolve/b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad';
// Mozilla's translation models (MPL 2.0), packed with gzip.
const TONGUES = 'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/models';
// Gravel, Siege's English voice: made by the workflow "Gravel" (tool/voices/live/build.py).
const GRAVEL = 'https://github.com/Branded4Lifeee/Braned4LifeSB/releases/download/siege-gravel-1';
const VOICE_FILES: Record<string, { from: string; bytes: number }> = {
  'model-1': { from: `${FROM}/onnx/model_quantized.onnx`, bytes: 92_361_116 },
  'fenrir-1': { from: `${FROM}/voices/am_fenrir.bin`, bytes: 522_240 },
  'gravel-info-1': { from: `${GRAVEL}/info.json`, bytes: 89_680 },
  'gravel-main-1': { from: `${GRAVEL}/main-web.onnx`, bytes: 76_341_205 },
  'gravel-words-1': { from: `${GRAVEL}/words.onnx`, bytes: 16_388_343 },
  'gravel-flow-1': { from: `${GRAVEL}/flow.onnx`, bytes: 9_962_530 },
  'gravel-voice-1': { from: `${GRAVEL}/gravel.f32`, bytes: 53_248 },
  'gravel-mouth-1': { from: `${GRAVEL}/mouth.onnx`, bytes: 22_693_618 },
  // The same for the app, whose engine wants a few of them in another form (lib/siege/voice/gravel_store.dart).
  'gravel-app-main-1': { from: `${GRAVEL}/main-app.onnx`, bytes: 76_341_079 },
  'gravel-app-voice-1': { from: `${GRAVEL}/gravel.onnx`, bytes: 53_389 },
  'gravel-app-vocab-1': { from: `${GRAVEL}/vocab.json`, bytes: 69_478 },
  'gravel-app-scores-1': { from: `${GRAVEL}/scores.json`, bytes: 123_616 },
  // Spanish, from the same maker as the voice before Gravel.
  'alex-1': { from: `${FROM}/voices/em_alex.bin`, bytes: 522_240 },
  // The ears that write a sermon down on the person's own device (src/lib/siege/sermon).
  'ears-read-1': { from: `${EARS}/onnx/encoder_model_quantized.onnx`, bytes: 23_201_314 },
  'ears-write-1': { from: `${EARS}/onnx/decoder_model_merged_quantized.onnx`, bytes: 53_693_315 },
  'ears-words-1': { from: `${EARS}/vocab.json`, bytes: 1_036_584 },
  // The quick ears and the languages of a live sermon (src/lib/live/tongue.svelte.ts).
  'quick-read-1': { from: `${QUICK}/onnx/encoder_model_quantized.onnx`, bytes: 20_513_063 },
  'quick-write-1': { from: `${QUICK}/onnx/decoder_model_merged_quantized.onnx`, bytes: 42_498_870 },
  'quick-words-1': { from: `${QUICK}/tokenizer.json`, bytes: 3_761_754 },
  'say-es-model-1': { from: `${TONGUES}/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/model.enes.intgemm.alphas.bin.gz`, bytes: 22_698_792 },
  'say-es-list-1': { from: `${TONGUES}/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/lex.50.50.enes.s2t.bin.gz`, bytes: 2_265_250 },
  'say-es-vocab-1': { from: `${TONGUES}/en-es/retrain_hr_fix_names_CUAEXUHoQum_cFqh-ZAryw/exported/vocab.enes.spm.gz`, bytes: 409_312 },
  'say-fr-model-1': { from: `${TONGUES}/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/model.enfr.intgemm.alphas.bin.gz`, bytes: 23_045_432 },
  'say-fr-list-1': { from: `${TONGUES}/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/lex.50.50.enfr.s2t.bin.gz`, bytes: 2_297_334 },
  'say-fr-vocab-1': { from: `${TONGUES}/en-fr/retrain_hr_NLIxDbE1TBGyOTI-zwZagw/exported/vocab.enfr.spm.gz`, bytes: 409_706 },
  'say-de-model-1': { from: `${TONGUES}/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/model.ende.intgemm.alphas.bin.gz`, bytes: 22_992_073 },
  'say-de-list-1': { from: `${TONGUES}/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/lex.50.50.ende.s2t.bin.gz`, bytes: 2_314_750 },
  'say-de-vocab-1': { from: `${TONGUES}/en-de/retrain_hr_fix_names_SCgGhxUPQ2WAECHLRtzrMg/exported/vocab.ende.spm.gz`, bytes: 413_879 },
  'say-it-model-1': { from: `${TONGUES}/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/model.enit.intgemm.alphas.bin.gz`, bytes: 23_892_889 },
  'say-it-list-1': { from: `${TONGUES}/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/lex.50.50.enit.s2t.bin.gz`, bytes: 2_209_348 },
  'say-it-vocab-1': { from: `${TONGUES}/en-it/retrain_hr_fix_names_GPSr_u8PSmC9fOx1ZDCHoA/exported/vocab.enit.spm.gz`, bytes: 407_598 },
  'say-vi-model-1': { from: `${TONGUES}/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/model.envi.intgemm.alphas.bin.gz`, bytes: 24_244_705 },
  'say-vi-list-1': { from: `${TONGUES}/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/lex.50.50.envi.s2t.bin.gz`, bytes: 2_246_027 },
  'say-vi-vocab-1': { from: `${TONGUES}/en-vi/test_prompsit_Ep8JhBQ3QRizDT91JVy8KQ/exported/vocab.envi.spm.gz`, bytes: 400_183 },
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
/** About 31 seconds: a long verse, said slowly. */
export const MOST_VERSE = 1_000_000;
const HEAR_MODEL = '@cf/openai/whisper-large-v3-turbo';
const NEURONS_A_MINUTE = 47;

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** What is heard in silence and noise: not a question. */
const NOTHING = /^(gracias\.?( por ver( el video)?)?|subtítulos.*|thank you|thanks for watching|you|bye|\W*)[.!]*$/i;

export async function hear(request: Request, env: AccessEnv & { AI: AiBinding; DB: D1Database }, user: string | null, lang: string, now: number, ctx?: Waits, verse = false): Promise<Response> {
  const most = verse ? MOST_VERSE : MOST_SOUND;
  if (!/^audio\/wav/.test(request.headers.get('content-type') ?? '')) return Response.json({ error: 'bad request' }, { status: 415 });
  if (Number(request.headers.get('content-length') ?? 0) > most) return Response.json({ error: 'too long' }, { status: 413 });
  const who = await whoIs(request, user);
  const full = (await tierOf(env.DB, env, user)) === 'full';
  const left = await allowance(env.DB, who, !!user, now, full);
  const heard = await (verse ? recitesToday : hearsToday)(env.DB, who, now);
  const limit = verse ? RECITES : HEARS;
  if (!full && ((!verse && left.asks <= 0) || heard >= (user ? limit.signedIn : limit.signedOut))) return Response.json({ error: 'limit', signedIn: !!user, left }, { status: 429 });
  if (!siteOpen(await siteUsed(env.DB, now), !!user, full)) return Response.json({ error: 'resting', left }, { status: 429 });
  const sound = new Uint8Array(await request.arrayBuffer());
  if (!sound.length) return Response.json({ error: 'bad request' }, { status: 400 });
  if (sound.length > most) return Response.json({ error: 'too long' }, { status: 413 });
  await count(env.DB, who, verse ? 'recites' : 'hears', now);
  try {
    const out = (await env.AI.run(HEAR_MODEL, {
      audio: base64(sound),
      task: 'transcribe',
      language: lang,
      vad_filter: true,
      // Never the verse itself: the machine would write down what it expects to hear.
      initial_prompt: lang === 'es' ? (verse ? 'Un versículo de la Biblia, dicho de memoria.' : 'Una pregunta sobre la Biblia, para Siege.') : verse ? 'A Bible verse, said from memory.' : 'A question about the Bible, for Siege.',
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
