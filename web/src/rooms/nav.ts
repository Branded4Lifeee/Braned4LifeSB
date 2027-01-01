// The way there: the road the server worked out (worker/route.ts), and where
// on it I am, what to say and when. Nothing here draws or speaks.
import { host, msg, t } from './host';
import { far, inMiles, long, type Spot, type Stop } from './road';

export interface Step { k: number; i: number; say: string; soon: string; now: string; then: string; km: number; secs: number; street: string }
/** The road from one stop to the next. */
export interface Part { km: number; secs: number; road: [number, number][]; /** Kilometers from its start to each point. */ at: number[]; steps: Step[]; to: string }
/** What a page keeps of the road someone plans, "road.plan". Without [from] it starts where the reader is. */
export interface Plan { from: Stop | null; stops: Stop[]; by: 'car' | 'motorcycle'; back: boolean; loud: boolean }
export const NO_PLAN: Plan = { from: null, stops: [], by: 'motorcycle', back: false, loud: true };
/** Stops in a plan, the start not counted. */
export const MOST = 10;

/** A line as the server writes it, six digits after the point. */
export function unpack(line: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0, lat = 0, lon = 0;
  const next = () => { let r = 0, s = 0, b: number; do { b = line.charCodeAt(i++) - 63; r |= (b & 31) << s; s += 5; } while (b >= 32 && i < line.length); return r & 1 ? ~(r >> 1) : r >> 1; };
  while (i < line.length) { lat += next(); lon += next(); out.push([lat / 1e6, lon / 1e6]); }
  return out;
}
export function measured(road: [number, number][]): number[] {
  const at = [0];
  for (let i = 1; i < road.length; i++) at.push(at[i - 1] + far({ lat: road[i - 1][0], lon: road[i - 1][1] }, { lat: road[i][0], lon: road[i][1] }));
  return at;
}
/** Asks for the road through all of these. Throws with words for the reader. */
export async function findRoad(from: Spot, stops: Stop[], by: Plan['by'], back: boolean): Promise<Part[]> {
  const p = [from, ...stops].map((s) => `${s.lat.toFixed(5)},${s.lon.toFixed(5)}`).join(';');
  const r = await host.api('GET', `/way/route?p=${p}&by=${by}${back ? '&back=1' : ''}&l=${document.documentElement.lang.slice(0, 2)}&u=${inMiles() ? 'mi' : 'km'}`).catch(() => null);
  if (r?.status !== 200) throw new Error(t(r?.data?.error ?? 'The directions could not be read. Try again in a moment.'));
  return (r.data.parts as { km: number; secs: number; line: string; steps: Step[] }[]).map((x, i) => { const road = unpack(x.line); return { km: x.km, secs: x.secs, road, at: measured(road), steps: x.steps, to: stops[i]?.name ?? '' }; });
}

/** The place on the road nearest to [p], looked for from point [from] on for [reach] kilometers. */
export function nearest(part: Part, p: Spot, from = 0, reach = Infinity): { i: number; km: number; off: number; spot: Spot; to: number } {
  const { road, at } = part;
  const side = Math.cos((p.lat * Math.PI) / 180) * 111.32, up = 110.57;
  let best = { i: from, km: at[from] ?? 0, off: Infinity, spot: p, to: 0 };
  for (let i = from; i < road.length - 1 && at[i] - at[from] <= reach; i++) {
    const ax = (road[i][1] - p.lon) * side, ay = (road[i][0] - p.lat) * up, bx = (road[i + 1][1] - p.lon) * side, by = (road[i + 1][0] - p.lat) * up;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const f = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    const off = Math.hypot(ax + f * dx, ay + f * dy);
    if (off < best.off) best = { i, km: at[i] + f * (at[i + 1] - at[i]), off, spot: { lat: road[i][0] + f * (road[i + 1][0] - road[i][0]), lon: road[i][1] + f * (road[i + 1][1] - road[i][1]) }, to: (Math.atan2(dx, dy) * 180) / Math.PI };
  }
  return best;
}

/** What the screen shows while driving. */
export interface Now { spot: Spot; /** Degrees from north. */ to: number; /** The turn ahead, how far, and the one after it. */ step: Step | null; left: number; after: Step | null; /** To the end of this part, and of all. */ part: number; all: number; secs: number; kmh: number; off: boolean; /** The name of the stop just reached. */ reached: string | null; over: boolean; say: string }
const OFF = 0.06;
/** Follows a phone along the road. Give it each new place with [step]. */
export class Guide {
  n = 0;
  private i = 0;
  private said = new Set<string>();
  private lost = 0;
  private last: { p: Spot; at: number } | null = null;
  private kmh = 0;
  private to = 0;
  constructor(readonly parts: Part[]) {}
  step(p: Spot, at = Date.now()): Now {
    if (this.last) {
      const hours = (at - this.last.at) / 36e5;
      if (hours > 0) { const v = far(this.last.p, p) / hours; if (v < 260) this.kmh += (v - this.kmh) * 0.5; }
    }
    this.last = { p, at };
    const part = this.parts[this.n];
    // First a little way ahead, so that a road that crosses itself does not jump; then anywhere.
    let on = nearest(part, p, Math.max(0, this.i - 3), 1.5);
    if (on.off > OFF) { const any = nearest(part, p); if (any.off <= OFF / 2) on = any; }
    const off = on.off > OFF;
    this.lost = off ? this.lost + 1 : 0;
    if (!off) { this.i = on.i; this.to = on.to; }
    const km = off ? part.at[this.i] : on.km;
    const steps = part.steps;
    let k = steps.findIndex((s) => part.at[s.i] > km + 0.012);
    if (k < 0) k = steps.length - 1;
    const step = steps[k] ?? null, left = step ? Math.max(0, part.at[step.i] - km) : 0;
    const restOf = Math.max(0, part.at.at(-1)! - km);
    const later = this.parts.slice(this.n + 1);
    const share = part.at.at(-1)! ? restOf / part.at.at(-1)! : 0;
    const now: Now = {
      spot: off ? p : on.spot, to: this.to, step, left, after: steps[k + 1] ?? null, part: restOf, all: restOf + later.reduce((x, y) => x + y.km, 0),
      secs: part.secs * share + later.reduce((x, y) => x + y.secs, 0), kmh: this.kmh, off: this.lost >= 3, reached: null, over: false, say: '',
    };
    const end = part.road.at(-1)!;
    if ((!off && restOf < 0.03) || far(p, { lat: end[0], lon: end[1] }) < 0.04) {
      now.reached = part.to; now.over = this.n === this.parts.length - 1;
      now.say = t('You have arrived. {name}', { name: part.to });
      if (!now.over) { this.n++; this.i = 0; this.said.clear(); this.lost = 0; }
      return now;
    }
    if (off || !step) return now;
    const once = (key: string, words: string) => { if (!this.said.has(key) && words) { this.said.add(key); now.say = words; } };
    const fast = this.kmh > 75;
    // The farewell of the turn before, then a warning, then the turn itself.
    if (!this.said.size) once('start', steps[0]?.now ?? '');
    else if (left < Math.max(0.05, (this.kmh / 3600) * 7)) { this.said.add(`w${k}`); this.said.add(`t${k}`); once(`n${k}`, step.now); }
    else if (left < (fast ? 1.7 : 0.45)) { this.said.add(`t${k}`); once(`w${k}`, t('In {far}: {what}', { far: aloud(left), what: step.soon })); }
    else if (k > 0) once(`t${k}`, steps[k - 1].then);
    return now;
  }
}
/** A distance as it is said, rounder than it is written. */
export function aloud(km: number): string {
  if (!inMiles()) return km < 1 ? t('{n} meters', { n: Math.max(50, Math.round(km * 20) * 50) }) : long(km);
  const mi = km / 1.609344;
  if (mi < 0.19) return t('{n} feet', { n: Math.max(100, Math.round((mi * 5280) / 100) * 100) });
  if (mi < 0.38) return t('a quarter mile');
  if (mi < 0.63) return t('half a mile');
  if (mi < 0.88) return t('three quarters of a mile');
  if (mi < 1.25) return t('one mile');
  return long(km);
}
/** "1 h 20 min" */
export function lasting(secs: number): string {
  const m = Math.max(1, Math.round(secs / 60));
  return m < 60 ? t('{n} min', { n: m }) : t('{h} h {m} min', { h: Math.floor(m / 60), m: m % 60 });
}
/** An arrow for a turn, by the numbers the server gives, 24 by 24. */
export function arrow(k: number): string {
  if ([4, 5, 6].includes(k)) return 'M6 21V4 M6 5h11l-3 3.5 3 3.5H6';
  if (k === 26 || k === 27) return 'M12 21v-6 M12 15a4.5 4.5 0 1 0-4.5-4.5 M12 6l0-4 M9 4.5L12 2l3 2.5';
  if (k === 12 || k === 13) return 'M17 21V9a5 5 0 0 0-10 0v6 M3.5 11.5L7 15l3.5-3.5';
  if ([10, 11].includes(k)) return 'M7 21v-9a3 3 0 0 1 3-3h9 M15 5l4 4-4 4';
  if ([14, 15].includes(k)) return 'M17 21v-9a3 3 0 0 0-3-3H5 M9 5L5 9l4 4';
  if ([9, 18, 20, 23, 37].includes(k)) return 'M8 21v-7l8-8 M10 5h7v7';
  if ([16, 19, 21, 24, 38].includes(k)) return 'M16 21v-7L8 6 M14 5H7v7';
  return 'M12 21V4 M6 10l6-6 6 6';
}
/** Points about every [step] kilometers, with the stops, and how many seconds in each is reached. */
export function sampled(parts: Part[], from: string, step = 60): { name: string; lat: number; lon: number; secs: number }[] {
  const out = [{ name: from, lat: parts[0].road[0][0], lon: parts[0].road[0][1], secs: 0 }];
  let gone = 0;
  for (const p of parts) {
    const all = p.at.at(-1)!, n = Math.max(1, Math.round(all / step));
    for (let k = 1; k < n; k++) { const i = p.at.findIndex((x) => x >= (all * k) / n); out.push({ name: '', lat: p.road[i][0], lon: p.road[i][1], secs: Math.round(gone + (p.secs * k) / n) }); }
    gone += p.secs;
    out.push({ name: p.to, lat: p.road.at(-1)![0], lon: p.road.at(-1)![1], secs: Math.round(gone) });
  }
  return out;
}
/** The squares of the map the road passes, and those within [km] of it. */
export function tilesOn(parts: Part[], km: number): string[] {
  const out = new Set<string>();
  const up = km / 110.6, side = km / 85;
  for (const p of parts) for (const [a, b] of p.road) for (const x of [a - up, a + up]) for (const y of [b - side, b + side]) out.add(`${Math.floor(x)}_${Math.floor(y)}`);
  return [...out];
}
/** How far along the whole road, and how far off it, a place lies; null when farther than [km]. */
export function beside(parts: Part[], boxes: number[][], p: Spot, km: number): { along: number; off: number } | null {
  let best: { along: number; off: number } | null = null, gone = 0;
  const up = km / 110.6, side = km / (111.3 * Math.cos((p.lat * Math.PI) / 180));
  parts.forEach((part, n) => {
    for (let b = 0; b < boxes[n].length; b += 5) {
      const [i, a0, a1, o0, o1] = boxes[n].slice(b, b + 5);
      if (p.lat < a0 - up || p.lat > a1 + up || p.lon < o0 - side || p.lon > o1 + side) continue;
      const on = nearest({ ...part, road: part.road.slice(i, i + CHUNK + 1), at: part.at.slice(i, i + CHUNK + 1) }, p);
      if (on.off <= km && (!best || on.off < best.off)) best = { along: gone + on.km, off: on.off };
    }
    gone += part.km;
  });
  return best;
}
const CHUNK = 60;
/** The road cut into short pieces with the box of each, so that [beside] need not walk all of it. */
export const boxed = (parts: Part[]) => parts.map((p) => {
  const out: number[] = [];
  for (let i = 0; i < p.road.length - 1; i += CHUNK) { const r = p.road.slice(i, i + CHUNK + 1); const a = r.map((x) => x[0]), o = r.map((x) => x[1]); out.push(i, Math.min(...a), Math.max(...a), Math.min(...o), Math.max(...o)); }
  return out;
});
// The server's own words, so that they are translated.
export const SAID = [msg('That is too far for one road. Put in fewer stops, or go part of the way first.'), msg('No road was found between these places.'), msg('The directions could not be read. Try again in a moment.')];
