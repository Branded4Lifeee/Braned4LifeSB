// What stands in the way through the sea, and how fast one runs.
/** The far shore, in steps. */
export const GOAL = 2000;

export type Kind = 'low' | 'bar' | 'rock' | 'cart' | 'horse' | 'ramp';
export interface Thing {
  kind: Kind;
  lane: number;
  /** How far along the leg its near end is, and how long it is. */
  at: number;
  long: number;
}
/** How tall each is: from, to. */
export const TALL: Record<Kind, [number, number]> = { low: [0, 0.75], bar: [1.05, 2.9], rock: [0, 3.2], cart: [0, 1.5], horse: [0, 2.2], ramp: [0, 1.5] };
export const speedAt = (d: number) => 12.5 + 13.5 * (1 - Math.exp(-d / 1500));
/**
 * What stands on a leg of the way. In every row at least one lane can be got
 * through, and it is never more than one lane from the one before.
 */
export function plan(from: number, long: number, dice: () => number = Math.random): { things: Thing[]; gold: { lane: number; at: number; y: number }[]; gift: { lane: number; at: number } | null } {
  const things: Thing[] = [];
  const gold: { lane: number; at: number; y: number }[] = [];
  let gift: { lane: number; at: number } | null = null;
  let open = Math.floor(dice() * 3) - 1;
  const pick = <T>(list: T[]) => list[Math.floor(dice() * list.length)];
  let at = from ? 17 : 34;
  while (at < long - 24) {
    const far = from + at;
    const v = speedAt(far);
    const next = Math.max(-1, Math.min(1, open + pick([-1, 0, 1])));
    const roll = dice();
    let took = 0;
    if (roll < 0.17 && far > 150 && at + 26 < long - 24) {
      // A cart with its ramp down: run up it, over the top of the next.
      const n = far > 700 ? 2 : 1;
      things.push({ kind: 'ramp', lane: next, at, long: 3.4 });
      for (let i = 0; i < n; i++) things.push({ kind: 'cart', lane: next, at: at + 3.4 + i * 7, long: 7 });
      for (const l of [-1, 0, 1]) if (l !== next && dice() < 0.75) things.push({ kind: pick(['rock', 'low', 'bar'] as Kind[]), lane: l, at: at + 3 + dice() * 5, long: 1.2 });
      for (let i = 0; i < 4 * n; i++) gold.push({ lane: next, at: at + 4.6 + i * 1.7, y: 2.3 });
      took = 3.4 + n * 7;
    } else {
      // The open lane is bare, or asks for a jump or a slide.
      const how = far < 60 ? pick(['', 'low']) : pick(['', '', 'low', 'low', 'bar']);
      if (how) things.push({ kind: how as Kind, lane: next, at, long: 0.8 });
      const others = [-1, 0, 1].filter((l) => l !== next);
      const crowd = Math.min(0.95, 0.5 + far / 2200);
      for (const l of others) {
        if (dice() > crowd) continue;
        const kind = far > 450 && dice() < 0.16 ? 'horse' : pick(far < 120 ? (['rock', 'low'] as Kind[]) : (['rock', 'rock', 'low', 'bar', 'cart'] as Kind[]));
        things.push({ kind, lane: l, at, long: kind === 'cart' ? 7 : kind === 'horse' ? 2.4 : 1.2 });
      }
      if (dice() < 0.62) for (let i = 0; i < 5; i++) gold.push({ lane: next, at: at - 3.2 + i * 1.6, y: how === 'low' ? 0.9 + Math.sin(((i + 0.5) / 5) * Math.PI) * 1.2 : how === 'bar' ? 0.5 : 0.9 });
      else if (!gift && far > 160 && !how && dice() < 0.5) gift = { lane: next, at };
    }
    open = next;
    at += took + v * (0.98 - Math.min(0.2, far / 9000));
  }
  return { things, gold, gift };
}
