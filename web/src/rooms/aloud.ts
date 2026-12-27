// What the pages say in Gravel's and Roots's own recordings (tool/rooms/said.py),
// with the voice of the device where one is missing, and the sounds under them.
import { host, tongue } from './host';

let now: HTMLAudioElement | null = null;
let turn = 0;
const gone = new Set<string>();

/** Says [name], or [words] where it has no recording; ends when it has been said or stopped. In Spanish the words are read, not the English recording. */
export async function spoken(name: string, words: string, how: { rate?: number; loud?: number } = {}): Promise<void> {
  stopSpoken();
  const mine = ++turn;
  const src = tongue() === 'es' || gone.has(name) ? null : await host.sight(`${name}.mp3`).catch(() => null);
  if (mine !== turn) return;
  if (src && (await play(src, how, mine))) return;
  if (src) gone.add(name);
  if (mine === turn) await host.say(words, undefined, how.rate ?? 0.92).catch(() => {});
}
function play(src: string, how: { rate?: number; loud?: number }, mine: number): Promise<boolean> {
  return new Promise((done) => {
    const a = (now = new Audio(src));
    a.playbackRate = how.rate ?? 1;
    a.volume = how.loud ?? 1;
    a.onended = () => done(true);
    a.onpause = () => mine !== turn && done(true);
    a.onerror = () => done(mine !== turn);
    a.play().catch(() => done(mine !== turn));
  });
}
export function stopSpoken() {
  turn++;
  now?.pause();
  now = null;
  host.hush();
}

/** One of the app's own sounds, going round while [loop]. */
export async function sound(name: string, how: { loop?: boolean; loud?: number } = {}): Promise<HTMLAudioElement | null> {
  const file = await host.asset(`sounds/${name}.mp3`).catch(() => null);
  if (!file) return null;
  const a = new Audio(URL.createObjectURL(file));
  a.loop = !!how.loop;
  a.volume = how.loud ?? 1;
  await a.play().catch(() => {});
  return a;
}
export function endSound(a: HTMLAudioElement | null) {
  a?.pause();
  if (a) URL.revokeObjectURL(a.src);
}
/** Shakes the phone: milliseconds on, off, on. */
export const shake = (ms: number | number[]) => { try { navigator.vibrate?.(ms); } catch { /* No motor. */ } };
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
