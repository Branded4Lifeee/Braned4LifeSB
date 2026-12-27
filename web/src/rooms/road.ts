// What the pages for the road share: how far, which way, and where I am now.
import { host, msg, t } from './host';

export interface Spot { lat: number; lon: number }
const R = Math.PI / 180;
/** Kilometers from one place to another. */
export function far(a: Spot, b: Spot): number {
  const h = Math.sin(((b.lat - a.lat) * R) / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(((b.lon - a.lon) * R) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Which way it lies, in degrees from north. */
export function way(a: Spot, b: Spot): number {
  const y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R);
  const x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R);
  return (Math.atan2(y, x) / R + 360) % 360;
}
const WINDS = [msg('north'), msg('northeast'), msg('east'), msg('southeast'), msg('south'), msg('southwest'), msg('west'), msg('northwest')];
export const wind = (deg: number) => t(WINDS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]);
export const inMiles = () => ['US', 'GB'].includes(host.country ?? 'US');
/** "400 feet", "2.3 miles" or "38 km". */
export function long(km: number): string {
  if (inMiles()) {
    const mi = km / 1.609344;
    return mi < 0.2 ? t('{n} feet', { n: Math.max(50, Math.round((mi * 5280) / 50) * 50) }) : t('{n} miles', { n: mi < 10 ? mi.toFixed(1) : Math.round(mi) });
  }
  return km < 0.5 ? t('{n} meters', { n: Math.max(20, Math.round((km * 1000) / 20) * 20) }) : t('{n} km', { n: km < 10 ? km.toFixed(1) : Math.round(km) });
}
export const spotOf = (s: unknown): Spot | null => {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(String(s ?? ''));
  return m ? { lat: +m[1], lon: +m[2] } : null;
};
export const written = (p: Spot, digits = 5) => `${p.lat.toFixed(digits)},${p.lon.toFixed(digits)}`;
/** Opens the maps app of the phone at a place. */
export const mapAt = (p: Spot, name = '') => (/iPhone|iPad/.test(navigator.userAgent) ? `maps:?q=${written(p)}` : `geo:${written(p)}?q=${written(p)}${name ? `(${encodeURIComponent(name)})` : ''}`);

/** Asks where I am again and again while the page is open. Tells of each new place. */
export function follow(seconds: number, got: (p: Spot | null) => void): () => void {
  let on = true, timer: ReturnType<typeof setTimeout> | undefined;
  const step = async () => {
    const p = await host.here().catch(() => null);
    if (!on) return;
    got(p);
    timer = setTimeout(() => void step(), seconds * 1000);
  };
  void step();
  return () => { on = false; clearTimeout(timer); };
}
/** Adds a place to a road, leaving out the jitter of standing still and leaps no wheel makes. */
export function longer(road: [number, number][], p: Spot, seconds: number): number {
  const last = road.at(-1);
  const at: [number, number] = [+p.lat.toFixed(4), +p.lon.toFixed(4)];
  if (!last) { road.push(at); return 0; }
  const km = far({ lat: last[0], lon: last[1] }, p);
  if (km < 0.04 || km / (seconds / 3600) > 260) return 0;
  road.push(at);
  return km;
}
/** A road drawn into a box of [w] by [h], as a path. */
export function drawn(road: [number, number][], w: number, h: number, pad = 8): string {
  if (road.length < 2) return '';
  const squeeze = Math.cos((road[0][0] * Math.PI) / 180);
  const xs = road.map((p) => p[1] * squeeze), ys = road.map((p) => -p[0]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min((w - 2 * pad) / (x1 - x0 || 1e-6), (h - 2 * pad) / (y1 - y0 || 1e-6));
  const [dx, dy] = [(w - (x1 - x0) * k) / 2, (h - (y1 - y0) * k) / 2];
  return xs.map((x, i) => `${i ? 'L' : 'M'}${(dx + (x - x0) * k).toFixed(1)} ${(dy + (ys[i] - y0) * k).toFixed(1)}`).join('');
}

export interface Ridden { id: string; title: string; day: string; km: number; mins: number; road: [number, number][]; with: string; note: string }
export interface Stop extends Spot { name: string; area: string }
export interface Hour { at: string; temp: number; wind: number; from: number; rain: number; sky: string }
export interface Leg extends Spot { name: string; at: number; to: number }
/** Where the road passes, about every [step] kilometers, and when. Roads are about a fifth longer than a straight line. */
export function along(stops: Stop[], leave: number, kmh: number, step = 70): Leg[] {
  const out: Leg[] = [];
  let at = leave;
  stops.forEach((a, i) => {
    const b = stops[i + 1];
    out.push({ name: a.name, lat: a.lat, lon: a.lon, at, to: way(b ? a : stops[i - 1], b ?? a) });
    if (!b) return;
    const km = far(a, b);
    const n = Math.min(12, Math.max(1, Math.round(km / step)));
    for (let k = 1; k < n; k++) {
      const p = { lat: a.lat + ((b.lat - a.lat) * k) / n, lon: a.lon + ((b.lon - a.lon) * k) / n };
      out.push({ name: '', ...p, at: at + ((km * 1.2 * k) / n / kmh) * 36e5, to: way(a, b) });
    }
    at += ((km * 1.2) / kmh) * 36e5;
  });
  return out;
}
/** What a rider should know of an hour, the worst first. Meters a second, millimeters an hour, degrees Celsius. */
export function minds(h: Hour, to: number): string[] {
  const out: string[] = [];
  const off = Math.abs(((h.from - to + 540) % 360) - 180);
  if (/thunder/.test(h.sky)) out.push(msg('Thunderstorms. Get off the road and wait it out.'));
  if (/snow|sleet/.test(h.sky) || (h.temp <= 2 && h.rain > 0)) out.push(msg('Snow or ice. Do not ride this.'));
  else if (h.temp <= 3) out.push(msg('Near freezing. Bridges freeze first.'));
  if (h.rain >= 2.5) out.push(msg('Heavy rain.'));
  else if (h.rain >= 0.3) out.push(msg('Wet road.'));
  if (h.wind >= 10 && off > 45 && off < 135) out.push(msg('Strong wind from the side.'));
  else if (h.wind >= 10) out.push(off <= 45 ? msg('Strong wind in your face.') : msg('Strong wind at your back.'));
  if (/fog/.test(h.sky)) out.push(msg('Fog.'));
  if (h.temp >= 36) out.push(msg('Very hot. Stop for water every hour.'));
  return out;
}
/** The hour of a forecast nearest to a time, if it reaches that far. */
export const hourAt = (all: Hour[], at: number) => { const h = all.reduce<Hour | null>((a, b) => (!a || Math.abs(+new Date(b.at) - at) < Math.abs(+new Date(a.at) - at) ? b : a), null); return h && Math.abs(+new Date(h.at) - at) < 4 * 36e5 ? h : null; };
