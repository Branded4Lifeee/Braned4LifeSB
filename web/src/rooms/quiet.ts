// How quiet a room is, against its own hum. Phones differ a great deal in how
// loud the same room sounds to them, and many hand over a second of pure silence
// while the microphone opens, so nothing here trusts one reading or a fixed level.

const KEEP = 100; // readings, five a second: the last twenty seconds
const DEAD = 1e-6; // below this it is the microphone still opening, not a room
const SETTLE = 5; // the first second it hears is thrown away, since many fade in
const LEAST = 0.0008; // the hum of the quietest room worth measuring against

/** Returns a function that takes each reading and says how loud it is, from 0 (this room's quiet) to 1. */
export function quietMeter() {
  const heard: number[] = [];
  let early = 0;
  return (level: number) => {
    if (!(level > DEAD) || early++ < SETTLE) return 0;
    heard.push(level);
    if (heard.length > KEEP) heard.shift();
    if (heard.length < 5) return 0;
    // The quieter end of what was heard lately. Speech has gaps, so talking does
    // not raise it much, and a fan or an engine that keeps running becomes the hum.
    const hum = [...heard].sort((a, b) => a - b)[Math.floor(heard.length * 0.1)];
    return Math.min(1, Math.max(0, Math.log2(level / (Math.max(hum, LEAST) * 2)) / 5));
  };
}

/** Loud enough to count as noise. */
export const NOISE = 0.22;
