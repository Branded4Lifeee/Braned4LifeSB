// The churches nearby, from OpenStreetMap (worker/churches.ts): which squares
// of the map to ask for, what a line says, and what the reader picked.
import { host, msg } from './host';
import { far, type Spot } from './road';

export interface Church { id: string; tile: string; name: string; lat: number; lon: number; kind: string; street: string; town: string; state: string; zip: string; phone: string; site: string; times: string; step: boolean; langs: string[]; km: number }
/** Names of the kinds, as tool/build_churches.py keeps them. */
export const KINDS: Record<string, string> = {
  adventist: msg('Seventh-day Adventist'), baptist: msg('Baptist'), catholic: msg('Catholic'), churchofchrist: msg('Church of Christ'), disciples: msg('Disciples of Christ'), episcopal: msg('Episcopal and Anglican'), lutheran: msg('Lutheran'), mennonite: msg('Mennonite, Amish and Brethren'), methodist: msg('Methodist and Wesleyan'), nazarene: msg('Nazarene'), nondenom: msg('Nondenominational'), orthodox: msg('Orthodox'), pentecostal: msg('Pentecostal and Assemblies of God'), presbyterian: msg('Presbyterian'), quaker: msg('Quaker'), reformed: msg('Reformed'), salvation: msg('Salvation Army'), ucc: msg('United Church of Christ'), other: msg('Another kind'), '': msg('Not said'),
};
export const LANGS: Record<string, string> = { es: msg('Spanish'), ko: msg('Korean'), zh: msg('Chinese'), vi: msg('Vietnamese') };

export function churchesIn(file: string, tile: string): Church[] {
  return file.split('\n').filter(Boolean).map((l) => {
    const [id, name, lat, lon, kind = '', street = '', town = '', state = '', zip = '', phone = '', site = '', times = '', step = '', langs = ''] = l.split('|');
    return { id, tile, name, lat: +lat, lon: +lon, kind: kind in KINDS ? kind : 'other', street, town, state, zip, phone, site: /^https?:\/\//.test(site) ? site : '', times, step: step === 'w', langs: langs ? langs.split(',') : [], km: Infinity };
  });
}
/** The squares of one degree that a circle touches. */
export function tilesAround(p: Spot, km: number): string[] {
  const up = km / 110.6, side = km / (111.3 * Math.max(0.2, Math.cos((Math.min(80, Math.abs(p.lat) + up) * Math.PI) / 180)));
  const out: string[] = [];
  for (let a = Math.floor(p.lat - up); a <= Math.floor(p.lat + up); a++) for (let b = Math.floor(p.lon - side); b <= Math.floor(p.lon + side); b++) out.push(`${a}_${b}`);
  return out;
}
const had = new Map<string, Church[]>();
export const forget = (tile: string) => had.delete(tile);
/** Every church within so many kilometers, nearest first. Throws without a connection. */
export async function around(p: Spot, km: number): Promise<Church[]> {
  const all = await Promise.all(tilesAround(p, km).map(async (tile) => {
    if (!had.has(tile)) {
      const r = await host.api('GET', `/way/churches/${tile}`);
      if (r?.status !== 200) throw new Error('');
      had.set(tile, churchesIn(r.data.list, tile));
    }
    return had.get(tile)!;
  }));
  return all.flat().map((c) => ({ ...c, km: far(p, c) })).filter((c) => c.km <= km).sort((a, b) => a.km - b.km);
}

export interface Wish { text: string; kind: string; town: string; lang: string; reach: boolean; times: boolean; step: boolean }
export const ANY: Wish = { text: '', kind: '*', town: '', lang: '', reach: false, times: false, step: false };
const flat = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\bst\.? /g, 'saint ');
export const townOf = (c: Church) => [c.town, c.state].filter(Boolean).join(', ');
/** Those that fit. With [but], that one wish is left aside, to count what else there is. */
export function fitting(all: Church[], w: Wish, but?: 'kind' | 'town'): Church[] {
  const words = flat(w.text.trim()).split(/\s+/).filter(Boolean);
  return all.filter((c) => (but === 'kind' || w.kind === '*' || c.kind === w.kind) && (but === 'town' || !w.town || townOf(c) === w.town) && (!w.lang || c.langs.includes(w.lang)) && (!w.reach || !!(c.phone || c.site)) && (!w.times || !!c.times) && (!w.step || c.step) && (!words.length || words.every((x) => flat(`${c.name} ${c.street} ${c.town} ${c.zip}`).includes(x))));
}
export function counted(all: Church[], of: (c: Church) => string): [string, number][] {
  const n = new Map<string, number>();
  for (const c of all) n.set(of(c), (n.get(of(c)) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
