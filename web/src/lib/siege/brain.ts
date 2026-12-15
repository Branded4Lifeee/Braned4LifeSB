// Siege's brain: a cloud of glowing points in the shape of a brain, with each
// part lit while Siege does the work it stands for. The same shape and colours
// are in the app (lib/siege/siege_brain.dart).

export type Stage = 'idle' | 'deciding' | 'reading' | 'searching' | 'words' | 'checking' | 'writing' | 'done';
export type Region = 'frontal' | 'parietal' | 'temporal' | 'language' | 'occipital' | 'cerebellum' | 'stem';
export const REGIONS: Region[] = ['frontal', 'parietal', 'temporal', 'language', 'occipital', 'cerebellum', 'stem'];

/**
 * Which parts work hardest at each stage. Siege does several things at once,
 * so while it works every part keeps glowing in its own colour, and these
 * burn brightest.
 */
export const LIT: Record<Stage, Region[]> = {
  idle: [],
  deciding: ['frontal'],
  reading: ['occipital'],
  searching: ['temporal'],
  words: ['language'],
  checking: ['parietal'],
  writing: ['cerebellum', 'stem', 'language'],
  done: ['frontal', 'parietal', 'temporal', 'language', 'occipital', 'cerebellum', 'stem'],
};

/** Each part's own colour, as [r, g, b], and what it stands for. */
export const REGION_COLOURS: Record<Region, [number, number, number]> = {
  frontal: [168, 120, 255], // thinking: violet
  occipital: [80, 170, 255], // reading: blue
  temporal: [40, 220, 190], // searching, memory: teal
  language: [255, 160, 50], // the original words: orange
  parietal: [255, 215, 90], // checking: gold
  cerebellum: [255, 90, 60], // writing: ember
  stem: [255, 120, 80],
};

/** The colour of each stage's label: the colour of the part it lights. */
export const COLOURS: Record<Stage, [number, number, number]> = {
  idle: [220, 179, 106],
  deciding: REGION_COLOURS.frontal,
  reading: REGION_COLOURS.occipital,
  searching: REGION_COLOURS.temporal,
  words: REGION_COLOURS.language,
  checking: REGION_COLOURS.parietal,
  writing: REGION_COLOURS.cerebellum,
  done: [220, 179, 106],
};

/** The calm gold of the brain at rest. */
export const IDLE: [number, number, number] = [220, 179, 106];

/** The resting glow of an unlit part. */
export const REST: [number, number, number] = [176, 146, 104];

/** The stage a status line stands for (the lines come from worker/siege/tools.ts statusLine). */
export function stageOf(status: string | null | undefined, writing = false): Stage {
  if (writing) return 'writing';
  if (!status) return 'deciding';
  if (status.startsWith('Writing')) return 'writing';
  if (status.startsWith('Checking')) return 'checking';
  if (status.startsWith('Looking at the') || status.startsWith('Studying the word')) return 'words';
  if (status.startsWith('Reading')) return 'reading';
  if (status.startsWith('Searching') || status.startsWith('Looking')) return 'searching';
  if (status.startsWith('Studying the passage') || status.startsWith('Planning')) return 'deciding';
  return 'deciding';
}

export type Point = { x: number; y: number; z: number; region: Region; seed: number };

/** A small seeded random, so the brain looks the same every time. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The points of the brain: x runs back (-) to front (+), y down to up, z
 * across. Most points lie on the folded surface, some inside for depth.
 */
export function brainPoints(count: number, seed = 7): Point[] {
  const r = random(seed);
  const out: Point[] = [];
  const cerebellum = Math.round(count * 0.12);
  const stem = Math.round(count * 0.04);
  const cerebrum = count - cerebellum - stem;
  for (let i = 0; i < cerebrum; i++) {
    // A point on a hemisphere, by angle.
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    let x = s * Math.cos(a);
    let y = u;
    let z = s * Math.sin(a);
    const side = z >= 0 ? 1 : -1;
    // Flat where the two halves meet.
    z = side * (Math.abs(z) * 0.55 + 0.04);
    x *= 1.05;
    y *= 0.72;
    // A flatter base, and the temporal lobe hanging lower at the sides.
    if (y < 0) y *= 0.7 + 0.5 * Math.max(0, Math.abs(z) - 0.25) * (x > -0.5 && x < 0.55 ? 1.6 : 0.4);
    // The folds.
    const fold = 1 + 0.055 * Math.sin(x * 13 + Math.sin(y * 7) * 2) * Math.sin(y * 11 + z * 9) + 0.03 * Math.sin(z * 23 + x * 5);
    const inside = r() < 0.16 ? 0.35 + r() * 0.55 : 1;
    x *= fold * inside;
    y *= fold * inside;
    z *= fold * inside;
    y += 0.12;
    // The left temporal lobe holds language; the right, memory.
    const region: Region =
      y < 0.02 && Math.abs(z) > 0.28 && x > -0.6 && x < 0.6 ? (z > 0 ? 'language' : 'temporal')
      : x > 0.3 ? 'frontal'
      : x < -0.6 ? 'occipital'
      : 'parietal';
    out.push({ x, y, z, region, seed: r() });
  }
  for (let i = 0; i < cerebellum; i++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const ridge = 1 + 0.07 * Math.sin(u * 26);
    const inside = r() < 0.15 ? 0.5 + r() * 0.4 : 1;
    out.push({
      x: -0.68 + s * Math.cos(a) * 0.32 * ridge * inside,
      y: -0.42 + u * 0.2 * inside,
      z: s * Math.sin(a) * 0.58 * ridge * inside,
      region: 'cerebellum',
      seed: r(),
    });
  }
  for (let i = 0; i < stem; i++) {
    const a = r() * Math.PI * 2;
    const t = r();
    const w = 0.11 - t * 0.03;
    out.push({ x: -0.32 - t * 0.12 + Math.cos(a) * w * 0.8, y: -0.3 - t * 0.55, z: Math.sin(a) * w, region: 'stem', seed: r() });
  }
  return out;
}
