// Chords moved from one key to another (pages/Chords.svelte).
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Keys written with flats. */
const FLATS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm']);
export const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const place = (note: string) => { const i = SHARP.indexOf(note); return i < 0 ? FLAT.indexOf(note) : i; };
/** A chord or a key, so many half steps higher, written as the key it lands in is written. */
export function move(chord: string, by: number, key?: string): string {
  const m = /^([A-G][#b]?)(.*)$/.exec(chord);
  if (!m) return chord;
  const to = (((place(m[1]) + by) % 12) + 12) % 12;
  const home = key ?? KEYS[to];
  return (FLATS.has(home) ? FLAT : SHARP)[to] + m[2].replace(/\/([A-G][#b]?)/, (_, b) => `/${move(b, by, home)}`);
}
/** Half steps up from one key to another. */
export const easy = (from: string, to: string) => (place(to) - place(from) + 12) % 12;
/** "A[G]mazing" as its parts: a chord and the words that begin under it. */
export function bits(line: string): { c: string; w: string }[] {
  const out: { c: string; w: string }[] = [];
  for (const m of line.matchAll(/(?:\[([^\]]+)\])?([^[]*)/g)) if (m[1] || m[2]) out.push({ c: m[1] ?? '', w: m[2] });
  return out;
}
export const chordIn = (line: string) => [...line.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
/** Open chords, from the lowest string to the highest. */
const HANDS: Record<string, string> = { C: 'x32010', D: 'xx0232', E: '022100', G: '320003', A: 'x02220', Am: 'x02210', Em: '022000', Dm: 'xx0231', F: 'xx3211', C7: 'x32310', D7: 'xx0212', E7: '020100', G7: '320001', A7: 'x02020', B7: 'x21202', F7: 'xx1211', Bm: 'xx4432', Bb: 'xx3331', B: 'xx4442', 'F#m': 'xx4222', 'F#': 'xx4322', Gm: 'xx0333', Cm: 'xx1013' };
export const shape = (chord: string): string[] | null => HANDS[chord]?.split('') ?? null;
