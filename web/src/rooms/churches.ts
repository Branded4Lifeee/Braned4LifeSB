// The churches of the public lists (worker/churches.ts): which squares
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
export const forget = (tile: string) => { had.delete(tile); states.clear(); };
/** The churches of one square. Throws without a connection. */
export async function square(tile: string): Promise<Church[]> {
  if (!had.has(tile)) {
    const r = await host.api('GET', `/way/churches/${tile}`);
    if (r?.status !== 200) throw new Error('');
    had.set(tile, churchesIn(r.data.list, tile));
  }
  return had.get(tile)!;
}
/** Every church within so many kilometers, nearest first. Throws without a connection. */
export async function around(p: Spot, km: number): Promise<Church[]> {
  const all = await Promise.all(tilesAround(p, km).map(square));
  return all.flat().map((c) => ({ ...c, km: far(p, c) })).filter((c) => c.km <= km).sort((a, b) => a.km - b.km);
}
/** As the lists have them, by name. */
export const STATES: Record<string, string> = Object.fromEntries('AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming'.split(',').map((x) => [x.slice(0, 2), x.slice(3)]));
const states = new Map<string, Church[]>();
/** Every church of a state, by name. Throws without a connection. */
export async function inState(code: string): Promise<Church[]> {
  if (!states.has(code)) {
    const r = await host.api('GET', `/way/churches/in/${code}`);
    if (r?.status !== 200) throw new Error('');
    // One at a time: a large state is a few megabytes.
    states.clear();
    states.set(code, byName(churchesIn(r.data.list, '').map((c) => ({ ...c, tile: `${Math.floor(c.lat)}_${Math.floor(c.lon)}` }))));
  }
  return states.get(code)!;
}
const order = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
/** A name as it is looked up: without "The" in front. */
const filed = (c: Church) => c.name.replace(/^(the|la|el)\s+/i, '').replace(/^[^\p{L}\p{N}]+/u, '');
export function byName(all: Church[]): Church[] {
  return all.map((c) => [filed(c), c] as const).sort((a, b) => order.compare(a[0], b[0]) || order.compare(townOf(a[1]), townOf(b[1]))).map((x) => x[1]);
}
/** The letter it stands under; # for numbers and the rest. */
export function letter(c: Church): string {
  const l = filed(c).normalize('NFD').charAt(0).toUpperCase();
  return l >= 'A' && l <= 'Z' ? l : '#';
}
/** Looks a church up by its name anywhere, or in one state. The lines are short; [whole] gives all of one. */
export async function named(q: string, state = '', near: Spot | null = null): Promise<{ list: Church[]; all: number; many: boolean }> {
  const r = await host.api('GET', `/way/churches/find?q=${encodeURIComponent(q)}${state ? `&s=${state}` : ''}${near ? `&n=${Math.floor(near.lat)}_${Math.floor(near.lon)}` : ''}`);
  if (r?.status !== 200) throw new Error('');
  return { list: churchesIn(r.data.list, '').map((c) => ({ ...c, tile: `${Math.floor(c.lat)}_${Math.floor(c.lon)}`, km: near ? far(near, c) : Infinity })), all: r.data.all, many: !!r.data.many };
}
export const whole = async (c: Church): Promise<Church> => ({ ...((await square(c.tile)).find((x) => x.id === c.id) ?? c), km: c.km });
/** How many lie where, for the map from far away. */
export async function everywhere(): Promise<[number, number, number][]> {
  const r = await host.api('GET', '/way/churches/all');
  if (r?.status !== 200) throw new Error('');
  return String(r.data.list).split('\n').filter(Boolean).map((l) => l.split(',').map(Number) as [number, number, number]);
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
