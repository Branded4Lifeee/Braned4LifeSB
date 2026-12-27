// Siege's voice and ears for the Android app (lib/siege/siege_engine.dart).
// The app opens this page out of sight and calls window.siege; the page tells
// it what is happening through the App channel, as JSON:
//
//   { voice: {...} }        the state of the voice, whenever it changes
//   { sermon: {...} }       the state of the sermon companion
//   { level }               how loud the question is, while listening for one
//   { heard }               a spoken question as WAV, in base64; '' for nothing
//   { said: id, off, why }  an answer was said to the end, or could not be
import { flushSync } from 'svelte';
import { books } from './lib/data';
import { setLang, type Lang } from './lib/i18n/index.svelte';
import { tokenName } from './lib/siege/answer';
import { openEar, type Ear } from './lib/siege/voice/ear';
import { toWav } from './lib/siege/voice/sound';
import { lookups } from './lib/siege/voice/lookups';
import { pieces } from './lib/siege/voice/spoken';
import { hushSiege, lookForVoice, removeVoice, sayPieces, SoundOff, speakAsBefore, unlockSound, voice, wakeVoice } from './lib/siege/voice/voice.svelte';
import { forgetSermon, loadSermon, removeEars, sermon, startListening, stopListening } from './lib/siege/sermon/sermon.svelte';

const tell = (what: object) => (window as { App?: { postMessage(s: string): void } }).App?.postMessage(JSON.stringify(what));

async function base64(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

let ear: Ear | null = null;
let turn = 0;

const engine = {
  async begin(code: string) {
    speakAsBefore();
    await setLang(code as Lang);
    await Promise.all([lookForVoice(), loadSermon()]);
    $effect.root(() => {
      $effect(() => tell({ voice: $state.snapshot(voice) }));
      // The clock and the loudness change often: they are told apart from the words.
      $effect(() => {
        const { state, kept, got, behind, words, problem, why } = sermon;
        tell({ sermon: { state, kept, got, behind, words, problem, why } });
      });
      $effect(() => tell({ sermon: { level: Math.round(sermon.level * 50) / 50, heard: Math.floor(sermon.heard) } }));
    });
    flushSync();
    tell({ ready: true });
  },
  wake: () => wakeVoice().catch(() => {}),
  async say(id: number, text: string) {
    try {
      const by = new Map((await books()).map((b) => [b.code, b]));
      await sayPieces(id, pieces(text, lookups(by, (ref) => tokenName(ref, by))));
      tell({ said: id });
    } catch (e) {
      tell({ said: id, off: e instanceof SoundOff, why: voice.why || String((e as Error)?.message ?? e).slice(0, 90) });
    }
  },
  hush: hushSiege,
  /** Newer apps speak English by themselves and want the room back. */
  dropVoice: removeVoice,
  /** Listens for one question. */
  async ask() {
    ear?.cancel();
    const mine = ++turn;
    try {
      const open = await openEar(unlockSound(), (n) => tell({ level: Math.round(n * 50) / 50 }));
      if (mine !== turn) return open.cancel();
      ear = open;
      const sound = await open.heard;
      if (mine !== turn) return;
      ear = null;
      tell({ heard: sound ? await base64(await toWav(sound)) : '' });
    } catch {
      if (mine === turn) tell({ heard: null });
    }
  },
  finish: () => ear?.finish(),
  stop() {
    turn++;
    ear?.cancel();
    ear = null;
  },
  listen: startListening,
  over: stopListening,
  forget: forgetSermon,
  remove: () => Promise.all([removeVoice(), removeEars()]),
};
(window as unknown as { siege: typeof engine }).siege = engine;

/** What this page is made of is kept, so it opens with no connection too. */
async function keepPage() {
  await navigator.serviceWorker.register('/StudyBible/siege-sw.js', { scope: '/StudyBible/siege-engine' });
  await navigator.serviceWorker.ready;
  const cache = await caches.open('siege-engine-1');
  const here = location.href.split('#')[0];
  if (!(await cache.match(here))) await cache.add(here);
  // The parts fetched before the worker was minding the page.
  for (const { name } of performance.getEntriesByType('resource')) if (name.includes('/StudyBible/assets/') && !(await cache.match(name, { ignoreVary: true }))) await cache.add(name);
}
void keepPage().catch(() => {});
tell({ open: true });
