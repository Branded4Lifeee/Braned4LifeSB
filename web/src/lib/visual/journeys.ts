// Journeys in motion (as lib/study/journeys.dart): Abraham, the Exodus, the
// life of Jesus and Paul's journeys, drawn on the map a leg at a time while a
// light travels the road and the view follows it. The stops are in
// journeys.json, a copy of the app's assets/journeys.json (tests check they
// match). Everything here is in map units (map.ts project).
import data from './journeys.json';
import { project } from './map';

export interface Stop {
  name: string;
  lat: number;
  lon: number;
  /** Book code, chapter and verse, such as "ACT 13:2". */
  ref: string;
  note: string;
}
export interface Journey {
  id: string;
  title: string;
  era: string;
  line: string;
  stops: Stop[];
}
export type Pt = [number, number];

export const JOURNEYS = data as Journey[];

/** The stops of a journey in map units. */
export const points = (j: Journey): Pt[] => j.stops.map((s) => project(s.lat, s.lon));

/** Each leg's bend: a little to the left of the straight line, so roads read as travelled, not ruled. */
export function control(a: Pt, b: Pt): Pt {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  return [mx - dy * 0.18, my + dx * 0.18];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The point [t] of the way along leg a to b. */
export function along(a: Pt, b: Pt, t: number): Pt {
  const c = control(a, b);
  return mix(mix(a, c, t), mix(c, b, t), t);
}

/** An SVG path of the leg a to b, drawn as far as [t]. */
export function legPath(a: Pt, b: Pt, t = 1): string {
  const c = control(a, b);
  const c1 = mix(a, c, t);
  const end = along(a, b, t);
  const f = (p: Pt) => `${p[0].toFixed(3)} ${p[1].toFixed(3)}`;
  return `M${f(a)}Q${f(c1)} ${f(end)}`;
}

/** Where the light is at progress [p] (stop index plus how far along the next leg). */
export function at(pts: Pt[], p: number): Pt {
  const clamped = Math.max(0, Math.min(pts.length - 1, p));
  const i = Math.min(pts.length - 2, Math.floor(clamped));
  if (i < 0) return pts[0];
  return along(pts[i], pts[i + 1], clamped - i);
}

/** How wide the view is around leg [i]: the leg and some land around it. */
export function legSpan(pts: Pt[], i: number): number {
  const k = Math.max(0, Math.min(pts.length - 2, i));
  return Math.min(34, Math.max(5, dist(pts[k], pts[k + 1] ?? pts[k]) * 1.7 + 3));
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** Where the view wants to be at progress [p]: centred between the light and the leg's middle, as wide as the leg. */
export function camera(pts: Pt[], p: number): { x: number; y: number; span: number } {
  if (pts.length < 2) return { x: pts[0]?.[0] ?? 0, y: pts[0]?.[1] ?? 0, span: 8 };
  const clamped = Math.max(0, Math.min(pts.length - 1, p));
  const i = Math.min(pts.length - 2, Math.floor(clamped));
  const t = clamped - i;
  const here = at(pts, clamped);
  const middle = along(pts[i], pts[i + 1], 0.5);
  const [x, y] = mix(here, middle, 0.5);
  const span = lerp(legSpan(pts, i), legSpan(pts, i + 1), smooth(0.7, 1, t));
  return { x, y, span };
}

/** The whole journey in view. */
export function overview(pts: Pt[]): { x: number; y: number; span: number } {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, span: Math.min(44, Math.max(6, Math.max(x1 - x0, y1 - y0) * 1.35 + 2)) };
}

/** Seconds the light takes over leg [i]: longer roads take longer, within reason. */
export const legSeconds = (pts: Pt[], i: number) => Math.min(4.5, Math.max(1.4, dist(pts[i], pts[i + 1]) * 0.35));

/** The book code, chapter and verse of a stop. */
export function refOf(ref: string): { code: string; chapter: number; verse: number } | null {
  const m = /^([1-3]?[A-Z]{2,3}) (\d+):(\d+)$/.exec(ref);
  return m ? { code: m[1], chapter: Number(m[2]), verse: Number(m[3]) } : null;
}
