// What is read aloud and was not recorded: Siege's own voice says it where its
// files are on this device (Gravel in English, Alex in Spanish), and the
// browser's own (the app's "phone's voice") where they are not.
import { spoken, unspoken } from './spokenby.svelte';

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

let voices: SpeechSynthesisVoice[] = [];
function refresh() {
  voices = speechSynthesis.getVoices();
}
if (canSpeak) {
  refresh();
  speechSynthesis.addEventListener?.('voiceschanged', refresh);
}

/** The best voice for a language ("en", "he", "el"), or null if the device has none. */
export function voiceFor(lang: string): SpeechSynthesisVoice | null {
  if (!canSpeak) return null;
  if (!voices.length) refresh();
  const mine = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  return mine.find((v) => v.localService) ?? mine[0] ?? null;
}

/** Slower than this is for learning words, which the device's voice does and Gravel does not. */
const SLOW = 0.8;
let turn = 0;

/** Says [text] once, stopping anything already speaking. Resolves when it ends. */
export async function say(text: string, lang = 'en', rate = 1, pitch = 1): Promise<void> {
  const mine = ++turn;
  if (rate >= SLOW && pitch === 1 && text.trim()) {
    const said = await spoken(text, lang.slice(0, 2));
    if (said || mine !== turn) return;
  }
  return deviceSays(text, lang, rate, pitch);
}

function deviceSays(text: string, lang: string, rate: number, pitch: number): Promise<void> {
  if (!canSpeak) return Promise.resolve();
  speechSynthesis.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = voiceFor(lang);
    if (v) u.voice = v;
    u.lang = v?.lang ?? lang;
    u.rate = rate;
    u.pitch = pitch;
    u.onend = u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export function hush() {
  turn++;
  unspoken();
  if (canSpeak) speechSynthesis.cancel();
}
