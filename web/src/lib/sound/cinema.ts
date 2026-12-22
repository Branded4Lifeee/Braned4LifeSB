// Cinema audio: keeps the sounds in step with the verse being read. The
// player (listen.svelte.ts) says where it has got to; scenes.ts says what
// belongs there; engine.ts plays it.
import { settings } from '../settings.svelte';
import { hitsBetween, levelsAt } from './scenes';
import { hushSounds, playOnce, ready, setBeds, wake } from './engine';

let last: { code: string; chapter: number; at: number } | null = null;
let looked = 0;

/** The reading has got to [at] (see scenes.ts) in a chapter. */
export function follow(code: string, chapter: number, at: number) {
  const mode = settings.cinema;
  if (mode === 'off') return;
  const same = last?.code === code && last.chapter === chapter;
  const now = performance.now();
  if (same && Math.floor(last!.at) === Math.floor(at) && now - looked < 120) return;
  looked = now;
  const from = same ? last!.at : at - 0.001;
  for (const hit of hitsBetween(code, chapter, from, at, mode)) void playOnce(hit.name, hit.level);
  last = { code, chapter, at };
  const { levels, seconds } = levelsAt(code, chapter, at, mode);
  setBeds(levels, seconds);
  // What the next two verses need is fetched ahead of time.
  for (const on of [1, 2]) ready(Object.keys(levelsAt(code, chapter, Math.floor(at) + on, mode).levels));
  ready(hitsBetween(code, chapter, at, at + 1, mode).map((h) => h.name));
}

/** The reading paused or ended. */
export function rest() {
  last = null;
  hushSounds();
}

export function setCinema(mode: 'off' | 'subtle' | 'dramatic') {
  settings.cinema = mode;
  last = null;
  if (mode === 'off') hushSounds();
  else wake();
}
