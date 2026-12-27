// Siege's own voice for everything else that is read aloud. Its files come
// only when asked for: the first time the device's voice has to do, a line
// offers them (OwnVoice.svelte), once.
import { settings } from './settings.svelte';

export const own = $state({ offer: false, getting: false, got: 0, failed: false });
const ASKED = 'b4l-own-voice-asked';
const siege = () => import('./siege/voice/voice.svelte');
let talking = false;

/** Says it in Siege's voice; false where it is not on this device or cannot speak. */
export async function spoken(text: string, lang: string): Promise<boolean> {
  if (typeof Worker === 'undefined' || typeof caches === 'undefined') return false;
  try {
    const v = await siege();
    if (!v.canVoice() || lang !== (v.voiceNow() === 'alex' ? 'es' : 'en')) return false;
    await v.lookForVoice();
    if (!v.voice.kept) {
      if (!settings.lowData && !localStorage.getItem(ASKED)) own.offer = true;
      return false;
    }
    const { pieces } = await import('./siege/voice/spoken');
    const es = lang === 'es';
    talking = true;
    await v.sayPieces(-1, pieces(text, { name: (r) => r, verse: async () => '', word: async () => '', es, gravel: !es }));
    return true;
  } catch {
    return false;
  } finally {
    talking = false;
  }
}
export function unspoken() {
  if (talking) void siege().then((v) => v.voice.saying === -1 && v.hushSiege());
}
export function notNow() {
  own.offer = false;
  try {
    localStorage.setItem(ASKED, '1');
  } catch {}
}
export async function getVoice() {
  const v = await siege();
  own.getting = true;
  own.failed = false;
  const watch = setInterval(() => (own.got = v.voice.got), 400);
  try {
    v.unlockSound();
    await v.wakeVoice();
    notNow();
  } catch {
    own.failed = true;
  } finally {
    clearInterval(watch);
    own.getting = false;
  }
}
