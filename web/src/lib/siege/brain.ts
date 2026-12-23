// Siege's brain: where each area sits, what it stands for, the paths between
// areas, and the Mind, which turns what Siege is really doing (the threads the
// server tells of) into how brightly each area and path glows. The areas sit
// where people do the nearest job, but carry plain names. The same shape,
// areas and colours are in the app (lib/siege/siege_brain.dart).
import { msg } from '../i18n/msg';

export type Stage = 'idle' | 'deciding' | 'reading' | 'searching' | 'words' | 'checking' | 'writing' | 'done';
export type Vec = [number, number, number];
type Spot = [x: number, y: number, z: number, radius: number, strength: number];
export type AreaCode =
  | 'think' | 'ask' | 'feel' | 'read' | 'kind' | 'search' | 'topics' | 'people' | 'places' | 'when'
  | 'words' | 'grammar' | 'connect' | 'whole' | 'differ' | 'remember' | 'check' | 'doubt' | 'choose' | 'write'
  | 'setting' | 'languages' | 'bible' | 'pastor' | 'skeptic';

/** The same spot on both sides of the brain. */
const both = (x: number, y: number, z: number, r: number, left = 1, right = 0.9): Spot[] => [[x, y, -z, r, left], [x, y, z, r, right]];

// x runs back (-) to front (+), y down to up, z from the brain's left (-) to
// its right (+). Language sits on the left, as it does in most people.
export const AREAS: { code: AreaCode; label: string; colour: Vec; at: Spot[] }[] = [
  { code: 'think', label: msg('brain|Thinking'), colour: [168, 120, 255], at: both(0.76, 0.34, 0.28, 0.3) },
  { code: 'ask', label: msg('brain|What you’re asking'), colour: [205, 165, 255], at: both(0.93, 0.2, 0.07, 0.2) },
  { code: 'feel', label: msg('brain|How you feel'), colour: [255, 120, 140], at: both(0.3, -0.2, 0.27, 0.17) },
  { code: 'read', label: msg('brain|Reading'), colour: [70, 155, 255], at: both(-0.95, 0.08, 0.2, 0.27) },
  { code: 'kind', label: msg('brain|Kind of writing'), colour: [110, 200, 255], at: [[-0.55, -0.25, -0.38, 0.19, 1]] },
  { code: 'search', label: msg('brain|Searching'), colour: [40, 220, 190], at: both(-0.04, -0.19, 0.3, 0.2) },
  { code: 'topics', label: msg('brain|Topics'), colour: [95, 230, 130], at: both(0.5, -0.26, 0.42, 0.2) },
  { code: 'people', label: msg('brain|People'), colour: [160, 235, 110], at: [[-0.18, -0.27, 0.44, 0.2, 1], [-0.14, -0.32, -0.44, 0.14, 0.6]] },
  { code: 'places', label: msg('brain|Places'), colour: [60, 210, 235], at: both(-0.4, 0.02, 0.13, 0.18) },
  { code: 'when', label: msg('brain|When it happened'), colour: [215, 225, 120], at: both(-0.5, 0.62, 0.1, 0.21) },
  { code: 'words', label: msg('brain|Original words'), colour: [255, 150, 45], at: [[-0.3, 0, -0.57, 0.22, 1]] },
  { code: 'grammar', label: msg('brain|Grammar'), colour: [255, 185, 90], at: [[0.2, 0.08, -0.6, 0.18, 1]] },
  { code: 'connect', label: msg('brain|Connecting'), colour: [255, 215, 80], at: both(-0.56, 0.38, 0.48, 0.22, 1, 0.6) },
  { code: 'whole', label: msg('brain|The whole Bible'), colour: [255, 235, 150], at: [[-0.18, 0.5, 0.5, 0.28, 1], [-0.18, 0.56, -0.46, 0.2, 0.7]] },
  { code: 'remember', label: msg('brain|Remembering you'), colour: [130, 240, 205], at: both(-0.3, 0.3, 0.07, 0.19) },
  { code: 'differ', label: msg('brain|Where Christians differ'), colour: [215, 110, 255], at: [[0.48, 0.5, 0.36, 0.24, 1], [0.44, 0.56, -0.32, 0.16, 0.6]] },
  { code: 'check', label: msg('brain|Checking'), colour: [255, 105, 180], at: both(0.42, 0.32, 0.06, 0.2) },
  { code: 'doubt', label: msg('brain|Looking for mistakes'), colour: [255, 70, 120], at: [[0.56, 0.02, 0.52, 0.22, 1]] },
  { code: 'choose', label: msg('brain|Choosing words'), colour: [255, 110, 60], at: [[0.54, 0, -0.55, 0.2, 1]] },
  { code: 'write', label: msg('brain|Writing'), colour: [255, 75, 50], at: [[0.05, 0.68, -0.35, 0.2, 1], [-0.66, -0.4, 0.22, 0.25, 0.6], [-0.66, -0.4, -0.22, 0.22, 0.4]] },
  // The five thinkers sit at the front and have no surface of their own.
  { code: 'setting', label: msg('brain|Setting'), colour: [90, 200, 255], at: [[0.52, 0.5, -0.26, 0, 0]] },
  { code: 'languages', label: msg('brain|Languages'), colour: [255, 170, 60], at: [[0.76, 0, -0.24, 0, 0]] },
  { code: 'bible', label: msg('brain|Whole Bible'), colour: [255, 235, 130], at: [[0.78, 0.2, -0.16, 0, 0]] },
  { code: 'pastor', label: msg('brain|Pastor'), colour: [120, 240, 170], at: [[0.56, 0.08, -0.42, 0, 0]] },
  { code: 'skeptic', label: msg('brain|Skeptic'), colour: [255, 90, 140], at: [[0.56, 0.34, -0.46, 0, 0]] },
];
export const THINKERS = 5;
/** The areas with a surface of their own; the thinkers come after them. */
export const SURFACE = AREAS.length - THINKERS;
const INDEX = new Map(AREAS.map((a, i) => [a.code, i]));

/** The areas joined by a path, by their place in AREAS. */
export const PAIRS: [number, number][] = [
  [3, 0], [3, 4], [4, 10], [3, 10], [10, 11], [11, 18], [10, 18], [18, 19], [12, 0], [12, 10], [5, 12], [5, 0], [5, 6], [6, 0], [6, 2], [2, 1], [2, 0], [1, 0], [14, 1], [14, 5],
  [5, 16], [16, 0], [16, 3], [8, 5], [8, 3], [8, 9], [9, 12], [7, 8], [7, 5], [13, 12], [13, 0], [13, 15], [15, 0], [17, 16], [17, 15], [17, 5], [16, 18], [9, 0], [13, 9], [0, 18],
  [20, 8], [20, 9], [20, 7], [20, 4], [21, 10], [21, 11], [21, 3], [22, 13], [22, 12], [22, 5], [23, 2], [23, 1], [23, 6], [24, 17], [24, 16], [24, 15],
  [20, 0], [21, 0], [22, 0], [23, 0], [24, 0],
];

/** The areas a stage lights when the server names none (older answers, and pages that only know the stage). */
export const LIT: Record<Stage, AreaCode[]> = {
  idle: [],
  deciding: ['think'],
  reading: ['read'],
  searching: ['search'],
  words: ['words', 'grammar'],
  checking: ['check'],
  writing: ['choose', 'write'],
  done: [],
};

/** The stage a status line stands for (the lines come from worker/siege/tools.ts statusLine). */
export function stageOf(status: string | null | undefined, writing = false): Stage {
  if (writing) return 'writing';
  if (!status) return 'deciding';
  if (status.startsWith('Writing')) return 'writing';
  if (status.startsWith('Checking')) return 'checking';
  if (status.startsWith('Looking at the') || status.startsWith('Studying the word')) return 'words';
  if (status.startsWith('Reading')) return 'reading';
  if (status.startsWith('Searching') || status.startsWith('Looking')) return 'searching';
  return 'deciding';
}

// What Siege did, as the page heard it ------------------------------------------------

/** One thread starting or ending, as the server told it. */
export interface Fired {
  id: string;
  state: 'start' | 'end';
  areas: AreaCode[];
  /** The threads whose findings set it off. */
  from: string[];
}

/** Reads a thread event; an older server names no areas, so its line says which. */
export function firedBy(ev: { id?: unknown; state?: unknown; text?: unknown; areas?: unknown; from?: unknown }): Fired {
  const areas = Array.isArray(ev.areas) ? ev.areas.filter((a): a is AreaCode => INDEX.has(a)) : [];
  return {
    id: String(ev.id ?? ''),
    state: ev.state === 'start' ? 'start' : 'end',
    areas: areas.length ? areas : LIT[stageOf(String(ev.text ?? ''))],
    from: Array.isArray(ev.from) ? ev.from.map(String) : [],
  };
}

// Lookups take a few thousandths of a second, too quick to see. Each is shown
// in the order it really ran, stretched to these times (seconds).
const APART = 0.13;
const SHOWN = 1.7;
/** How long a signal between two areas glows. */
const SIGNAL = 1.8;

type Running = { areas: number[]; from: number; to: number; paths?: number[] };

/**
 * How lit each area and path is. It only ever answers to `fire` and `setStage`:
 * nothing glows for show, beyond the faint resting glow of the whole brain.
 */
export class Mind {
  readonly level = new Float32Array(AREAS.length);
  readonly flow = new Float32Array(PAIRS.length);
  /** How often each path has been used on this device, "a-b" by area code. */
  constructor(private used: Record<string, number> = {}) {}
  private stage: Stage = 'idle';
  private running = new Map<string, Running>();
  private signals = new Map<number, number>();
  private clear = 0;
  private at = 0;
  /** While the answer is being written, words run from the thinking to the hand. */
  private readonly hand = new Set([...route(0, INDEX.get('choose')!), ...route(INDEX.get('choose')!, INDEX.get('write')!)]);

  setStage(stage: Stage) {
    if (stage === 'writing' && this.stage !== 'writing') this.signal([0], [INDEX.get('choose')!], this.at);
    this.stage = stage;
  }

  /** A new question: what the last one lit fades out on its own. */
  forget() {
    this.running.clear();
  }

  fire(e: Fired) {
    const had = this.running.get(e.id);
    if (e.state === 'end') {
      if (!had) return;
      had.to = Math.max(this.at, had.from + SHOWN);
      // What it found goes back to where the thinking is done.
      this.signal(had.areas, [0], had.to - 0.5);
      return;
    }
    const from = Math.max(this.at, this.clear);
    this.clear = from + APART;
    const areas = e.areas.map((a) => INDEX.get(a)!);
    // Set off by other threads, or by the thinking itself.
    const sources = e.from.map((id) => this.running.get(id)).filter((r): r is Running => !!r);
    const start = Math.max(from, ...sources.map((s) => Math.min(s.from + SHOWN * 0.6, from + 1.2)));
    this.running.set(e.id, { areas, from: start, to: Infinity });
    const back = sources.length ? [...new Set(sources.map((s) => s.areas[0]))] : [0];
    this.signal(back, areas, start - 0.3);
    // A thinker works together with the areas it leans on.
    if (areas[0] >= SURFACE) {
      this.running.get(e.id)!.paths = areas.slice(1).flatMap((b) => route(areas[0], b));
      this.signal([areas[0]], areas.slice(1), start);
    }
  }

  private signal(from: number[], to: number[], when: number) {
    for (const a of from) for (const b of to) for (const p of route(a, b)) {
      this.signals.set(p, Math.max(this.signals.get(p) ?? 0, Math.max(when, this.at) + SIGNAL));
      const key = keyOf(p);
      this.used[key] = (this.used[key] ?? 0) + 1;
    }
  }

  /** How worn in a path is, 0 to 1: the more Siege has used it here, the more it shows. */
  worn(path: number): number {
    return 1 - Math.exp(-(this.used[keyOf(path)] ?? 0) / 60);
  }
  get uses() {
    return this.used;
  }

  /** The areas at work now, brightest first. */
  lit(): number[] {
    return [...this.level.keys()].filter((i) => this.level[i] > 0.45).sort((a, b) => this.level[b] - this.level[a]);
  }

  /** Moves everything on to `now` (seconds). Areas swell and fade; none snaps on or off. */
  step(now: number, settle = false) {
    const dt = settle ? 10 : Math.min(0.1, Math.max(0, now - this.at));
    this.at = Math.max(this.at, now);
    const goal = new Float32Array(AREAS.length);
    const busy = new Set<number>(this.stage === 'writing' ? this.hand : []);
    const working = this.stage !== 'idle' && this.stage !== 'done';
    // The thinking part holds the question from start to finish.
    if (working) goal[0] = this.stage === 'deciding' ? 1 : 0.7;
    for (const a of LIT[this.stage]) goal[INDEX.get(a)!] = 1;
    for (const [id, r] of this.running) {
      if (now > r.to) {
        if (this.running.size > 60) this.running.delete(id);
      } else if (now >= r.from || settle) {
        r.areas.forEach((a, i) => (goal[a] = Math.max(goal[a], i ? 0.8 : 1)));
        r.paths?.forEach((p) => busy.add(p));
      }
    }
    for (let i = 0; i < goal.length; i++) {
      const rest = i >= SURFACE ? 0 : this.stage === 'done' ? 0.34 : this.stage === 'idle' ? 0.17 + 0.05 * Math.sin(now * 0.9 + i * 1.9) : 0.07 + 0.04 * Math.sin(now * 1.1 + i * 1.9);
      const to = Math.max(rest, goal[i]);
      this.level[i] += (to - this.level[i]) * (1 - Math.exp(-dt / (to > this.level[i] ? 0.38 : 0.85)));
    }
    for (let p = 0; p < PAIRS.length; p++) {
      const until = this.signals.get(p) ?? 0;
      const to = until > now && until - now <= SIGNAL + 0.05 ? 1 : busy.has(p) ? 0.85 : 0;
      this.flow[p] += (to - this.flow[p]) * (1 - Math.exp(-dt / (to ? 0.3 : 0.7)));
    }
  }
}

const keyOf = (path: number) => `${AREAS[PAIRS[path][0]].code}-${AREAS[PAIRS[path][1]].code}`;

const JOINED: [to: number, path: number][][] = AREAS.map((_, i) => PAIRS.flatMap(([a, b], p) => (a === i ? [[b, p] as [number, number]] : b === i ? [[a, p] as [number, number]] : [])));
const routes = new Map<number, number[]>();
/** The fewest paths that lead from one area to another; never through a thinker. */
export function route(a: number, b: number): number[] {
  if (a === b) return [];
  const key = a * 100 + b;
  const had = routes.get(key);
  if (had) return had;
  const came = new Map<number, [number, number]>([[a, [-1, -1]]]);
  const queue = [a];
  while (queue.length && !came.has(b)) {
    const u = queue.shift()!;
    if (u !== a && u >= SURFACE) continue;
    for (const [v, p] of JOINED[u]) if (!came.has(v)) came.set(v, [u, p]), queue.push(v);
  }
  const out: number[] = [];
  for (let at = b; came.has(at) && at !== a; at = came.get(at)![0]) out.unshift(came.get(at)![1]);
  routes.set(key, out);
  return out;
}

// The shape ---------------------------------------------------------------------------

/** A small seeded random, so the brain looks the same every time. */
export function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x: number, y: number, z: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 610839777);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth noise from -1 to 1. */
function noise(x: number, y: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const u = fade(x - i), v = fade(y - j), w = fade(z - k);
  const row = (b: number, c: number) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w) * 2 - 1;
}
/** How deep in a fold of the surface a place is: 1 at the bottom of a groove. */
function groove(x: number, y: number, z: number): number {
  const wx = noise(x * 2.2 + 9, y * 2.2, z * 2.2) * 0.5, wy = noise(x * 2.2, y * 2.2 + 7, z * 2.2) * 0.5, wz = noise(x * 2.2, y * 2.2, z * 2.2 + 5) * 0.5;
  return Math.exp(-((noise((x + wx) * 5.2, (y + wy) * 5.2, (z + wz) * 5.2) * 13) ** 2));
}

/** The two areas a place belongs to most, and how much: [area, weight, area, weight]. */
export function areasAt(p: Vec): [number, number, number, number] {
  const ragged = 1.15 * (0.55 + 0.9 * (noise(p[0] * 5 + 3, p[1] * 5, p[2] * 5) * 0.9 + 0.5));
  let a = 0, wa = 0, b = 0, wb = 0;
  for (let i = 0; i < SURFACE; i++) {
    let m = 0;
    for (const [x, y, z, r, k] of AREAS[i].at) m = Math.max(m, k * Math.exp((-1.15 * ((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2)) / (r * r)));
    if (m > wa) (b = a), (wb = wa), (a = i), (wa = m);
    else if (m > wb) (b = i), (wb = m);
  }
  return [a, Math.min(1, wa * ragged), b, Math.min(1, wb * ragged)];
}

const oval = (p: Vec, c: Vec, r: Vec) => ((p[0] - c[0]) / r[0]) ** 2 + ((p[1] - c[1]) / r[1]) ** 2 + ((p[2] - c[2]) / r[2]) ** 2;

export interface Place { p: Vec; n: Vec; groove: number }

/** One place on the brain's surface, at random. */
export function place(r: () => number): Place {
  const part = r();
  for (;;) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), side = r() < 0.5 ? 1 : -1;
    const d: Vec = [s * Math.cos(a), u, s * Math.sin(a)];
    if (part >= 0.97) {
      const t = r(), w = 0.115 - 0.035 * t;
      return { p: [-0.3 - t * 0.13 + Math.cos(a) * w, -0.32 - t * 0.55, Math.sin(a) * w], n: [Math.cos(a), 0, Math.sin(a)], groove: 0.25 };
    }
    const kind = part < 0.7 ? 'half' : part < 0.86 ? 'lobe' : 'small';
    const c: Vec = kind === 'half' ? [0, 0.12, side * 0.235] : kind === 'lobe' ? [0.12, -0.23, side * 0.41] : [-0.66, -0.4, side * 0.22];
    const size: Vec = kind === 'half' ? [1.04, 0.7, 0.385] : kind === 'lobe' ? [0.6, 0.27, 0.225] : [0.33, 0.23, 0.3];
    let p = c.map((v, i) => v + d[i] * size[i]) as Vec;
    const long = Math.hypot(d[0] / size[0], d[1] / size[1], d[2] / size[2]);
    const n = d.map((v, i) => v / size[i] / long) as Vec;
    if (kind === 'half') {
      if (p[1] < -0.22) p[1] = -0.22 + (p[1] + 0.22) * 0.35;
      if (p[2] * side < 0.015) continue;
      p[1] *= 1 - 0.12 * Math.max(0, p[0]);
      if (oval(p, [0.12, -0.23, side * 0.41], [0.58, 0.25, 0.2]) < 1) continue;
    } else if (oval(p, [0, 0.12, side * 0.235], kind === 'lobe' ? [1, 0.66, 0.365] : [1, 0.6, 0.365]) < (kind === 'lobe' ? 1 : 0.95)) continue;
    const g = kind === 'small' ? 0.5 + 0.5 * Math.sin(p[1] * 95 + Math.sin(p[2] * 9) * 1.5 + p[0] * 8) : groove(...p);
    const deep = g * (kind === 'small' ? 0.02 : 0.075);
    p = p.map((v, i) => v - n[i] * deep) as Vec;
    return { p, n, groove: g };
  }
}

const inside = (p: Vec) =>
  [1, -1].some((s) => (oval(p, [0, 0.12, s * 0.235], [0.97, 0.63, 0.35]) < 1 && p[1] > -0.27) || oval(p, [0.12, -0.23, s * 0.41], [0.56, 0.24, 0.2]) < 1 || oval(p, [-0.66, -0.4, s * 0.22], [0.31, 0.21, 0.28]) < 1);

const apart = (a: Vec, b: Vec) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** A branch of neurons firing outward from the middle of an area. */
export interface Branch { area: number; strength: number; late: number; seat: Vec; links: { a: Vec; m: Vec; b: Vec; depth: number }[] }

/** The neurons, and from each area's middle the branch of them it fires. */
export function neurons(count: number, most: number, seed = 11): { nodes: Vec[]; branches: Branch[] } {
  const r = random(seed);
  const nodes: Vec[] = [];
  while (nodes.length < count) {
    const s = place(r);
    if (s.groove > 0.45) continue;
    const deep = r() < 0.6 ? 0.03 + r() * 0.05 : 0.1 + r() * 0.22;
    nodes.push(s.p.map((v, i) => v - s.n[i] * deep) as Vec);
  }
  const near = Math.max(6, Math.round(count / 60));
  for (const a of AREAS.slice(0, SURFACE))
    for (const [x, y, z, size] of a.at)
      for (let i = 0; i < near; i++) {
        const p: Vec = [x + (r() + r() - 1) * size * 0.9, y + (r() + r() - 1) * size * 0.8, z * 0.93 + (r() + r() - 1) * size * 0.6];
        if (inside(p)) nodes.push(p);
      }
  const joined: { to: number; m: Vec }[][] = nodes.map(() => []);
  nodes.forEach((a, i) => {
    const best: [number, number][] = [];
    for (let j = 0; j < nodes.length; j++) {
      const d = apart(a, nodes[j]);
      if (j === i || d > 0.06 || (best.length === 4 && d >= best[3][0])) continue;
      best.push([d, j]);
      best.sort((m, n) => m[0] - n[0]);
      if (best.length > 4) best.pop();
    }
    for (const [, j] of best) {
      if (joined[i].some((e) => e.to === j)) continue;
      const m = a.map((v, k) => (v + nodes[j][k]) / 2 + (r() - 0.5) * 0.07) as Vec;
      joined[i].push({ to: j, m });
      joined[j].push({ to: i, m });
    }
  });
  const branches: Branch[] = [];
  AREAS.slice(0, SURFACE).forEach((area, ai) =>
    area.at.forEach(([x, y, z, size, strength], n) => {
      const c: Vec = [x, y, z * 0.93];
      let seat = 0;
      nodes.forEach((p, i) => { if (joined[i].length > 2 && apart(p, c) < apart(nodes[seat], c)) seat = i; });
      const depth = new Map([[seat, 0]]);
      const queue = [seat];
      const links: Branch['links'] = [];
      while (queue.length && links.length < most) {
        const u = queue.shift()!;
        for (const { to, m } of joined[u]) {
          if (depth.has(to) || apart(nodes[to], c) > (size * 2) ** 2) continue;
          depth.set(to, depth.get(u)! + 1);
          links.push({ a: nodes[u], m, b: nodes[to], depth: depth.get(u)! });
          queue.push(to);
        }
      }
      branches.push({ area: ai, strength, late: n * 0.8 + ai * 0.37, seat: nodes[seat], links });
    }),
  );
  return { nodes, branches };
}

/** Where a path is at each quarter of its way: four places a smooth curve passes through. */
export interface Tract { path: number; points: [Vec, Vec, Vec, Vec] }

/** The bundles along each path, on the left and, where both areas are on both sides, on the right. */
export function tracts(): Tract[] {
  const middle = (i: number, n: number): Vec => { const [x, y, z] = AREAS[i].at[n]; return [x, y, z * 0.92]; };
  const curve = (a: Vec, b: Vec, i: number): Tract['points'] => {
    const long = Math.sqrt(apart(a, b));
    const lift = (((i * 0.618) % 1) - 0.35) * 0.34 * long;
    const at = (f: number): Vec => {
      const w = Math.sin(Math.PI * f), y = mix(a[1], b[1], f);
      return [mix(a[0], b[0], f), y + lift * w + (y < 0.05 ? 0.1 * w * long : 0), mix(a[2], b[2], f) * (1 - 0.3 * w * Math.min(1, long))];
    };
    return [a, at(1 / 3), at(2 / 3), b];
  };
  const out: Tract[] = [];
  PAIRS.forEach(([a, b], path) => {
    out.push({ path, points: curve(middle(a, 0), middle(b, 0), path) });
    if (path % 3 === 0 && AREAS[a].at.length > 1 && AREAS[b].at.length > 1) out.push({ path, points: curve(middle(a, 1), middle(b, 1), path) });
  });
  return out;
}

/** A place along a tract, 0 to 1. */
export function along(q: Tract['points'], f: number): Vec {
  const x = Math.min(2.99999, Math.max(0, f * 3)), i = Math.floor(x), t = x - i;
  const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(3, i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)) as Vec;
}
