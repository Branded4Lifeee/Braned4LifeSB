// Which sounds lie under a verse in cinema audio (tool/sounds/build_scenes.py,
// lib/sound/scenes.dart in the app). A place in a chapter is the verse's
// number from zero with how much of it has been said: 3.5 is halfway through
// the fourth.
import data from './scenes.json';

export type Mode = 'subtle' | 'dramatic';
export type Levels = Record<string, number>;
type Span = [number, number, Levels, 1?];
type Hit = [number, string, number];

const SCENES = data as unknown as {
  lead: number;
  loops: Record<string, number>;
  under: Record<string, Levels>;
  kinds: Record<string, string>;
  chapters: Record<string, { spans: Span[]; hits: Hit[] }>;
};

/** Where a loop's repeating part begins in its file, in seconds, and how long each is. */
export const LEAD = SCENES.lead;
export const LOOPS = SCENES.loops;

// How loud everything is beside the voice, and what stands in its way most.
const BED: Record<Mode, number> = { subtle: 0.11, dramatic: 0.34 };
const ONCE: Record<Mode, number> = { subtle: 0.13, dramatic: 0.5 };
const TRIM: Levels = { shout: 0.7, murmur: 0.8, birds: 0.8, night: 0.8 };

const key = (code: string, chapter: number) => `${code} ${chapter}`;

/** Whether a chapter has sounds of its own, not only a quiet background. */
export const hasScene = (code: string, chapter: number) => key(code, chapter) in SCENES.chapters;

/** The sounds that should be heard at a place, how loud, and how many seconds to take getting there. */
export function levelsAt(code: string, chapter: number, at: number, mode: Mode): { levels: Levels; seconds: number } {
  const spans = SCENES.chapters[key(code, chapter)]?.spans ?? [];
  const here = spans.filter(([a, b]) => at >= a && at < b);
  const beds: Levels = {};
  for (const [, , levels] of here) for (const [name, n] of Object.entries(levels)) beds[name] = Math.max(beds[name] ?? 0, n);
  if (!here.length) Object.assign(beds, SCENES.under[SCENES.kinds[code] ?? 'story']);
  const levels: Levels = {};
  for (const [name, n] of Object.entries(beds)) {
    // The low drone is for drama only.
    if (name === 'drone' && mode === 'subtle') continue;
    levels[name] = n * BED[mode] * (TRIM[name] ?? 1);
  }
  const cut = spans.some(([, b, , c]) => c && at >= b && at - b < 0.2);
  return { levels, seconds: cut ? 0.5 : 2.4 };
}

/** What sounds once between two places a moment apart. Jumping about sets nothing off. */
export function hitsBetween(code: string, chapter: number, from: number, to: number, mode: Mode): { name: string; level: number }[] {
  if (to <= from || to - from > 1.01) return [];
  return (SCENES.chapters[key(code, chapter)]?.hits ?? [])
    .filter(([at]) => at > from && at <= to)
    .map(([, name, n]) => ({ name, level: n * ONCE[mode] }));
}
