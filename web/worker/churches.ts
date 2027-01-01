// Churches from two public lists, under /StudyBible/api/way/churches
// (notes/CHURCHES.md). None of them asked to be listed, so they are kept apart
// from those on the map by their own wish (sheets.ts, kind `near`).
//
//   GET  /<tile>                       the churches of one square degree, a line each
//   GET  /in/<state>                   the churches of a state, "AZ"
//   GET  /find?q=<name, town>[&s=AZ][&n=39_-105]   up to sixty by name, anywhere, those near that square first
//   GET  /all                          how many lie where: "lat,lon,count" for each quarter degree
//   POST /add { name, lat, lon, ... }  anyone: send in one that is missing; an admin looks at it
//   GET  /sent                         admin: what was sent in and waits
//   POST /sent { n, yes }              admin: put it on the list, or throw it away
//   GET  /may                          whether who asks is an admin
//   POST /off { id, tile }             admin: take one off
//   GET  /off                          admin: what is off, newest first
//   POST /back { id }                  admin: put it back
//
// Nobody else takes a church off, but for one the owner said yes to as
// speaking for it: erasing their own page takes it off here too (sheets.ts).
// Everyone else writes to help@branded4life.net.
//
// A tile is the south-west corner of its square, "39_-105". The phone asks for
// the squares around it and measures by itself: the site learns no more than
// the square. The lines lie in web/public/churches (tool/build_churches.py).
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';
import { COMMON, shard, wordsOf } from './churchwords.mjs';
import { isAdmin, type AccessEnv } from './siege/access';

export interface ChurchesEnv extends AccessEnv { DB?: D1Database; ASSETS: { fetch(r: Request): Promise<Response> } }
const TILE = /^-?\d{1,2}_-?\d{1,3}$/;
const ID = /^[nwraou]\d{1,15}$/;
/** Waiting to be looked at, at most. */
const MOST = 500;
const KIND = ['', 'adventist', 'baptist', 'catholic', 'churchofchrist', 'disciples', 'episcopal', 'lutheran', 'mennonite', 'methodist', 'nazarene', 'nondenom', 'orthodox', 'pentecostal', 'presbyterian', 'quaker', 'reformed', 'salvation', 'ucc', 'other'];
interface Sent { n: number; line: string; note: string; at: number }
interface Off { id: string; tile: string; name: string; lat: number; lon: number; at: number }

const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
/** The lines without those taken off. A church whose number changed on the map is known by its name and place. */
export function without(file: string, off: { id: string; name: string; lat: number; lon: number }[]): string {
  if (!off.length) return file;
  const ids = new Set(off.map((o) => o.id));
  const names = new Map(off.filter((o) => o.name).map((o) => [plain(o.name), o]));
  return file.split('\n').filter((l) => {
    const [id, name, lat, lon] = l.split('|', 4);
    if (ids.has(id)) return false;
    const o = names.get(plain(name ?? ''));
    return !(o && Math.abs(o.lat - +lat) < 0.005 && Math.abs(o.lon - +lon) < 0.005);
  }).join('\n');
}

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.normalize('NFC').replace(/[|\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');
/** What someone sent in, as a line of the list without its number; null when it cannot be one. */
export function lineOf(b: Record<string, unknown>): { line: string; tile: string; area: string } | null {
  const [name, state] = [words(b.name, 120), words(b.state, 2).toUpperCase()];
  const [lat, lon] = [Number(b.lat), Number(b.lon)];
  if (name.length < 3 || !/^[A-Z]{2}$/.test(state) || !(lat > 15 && lat < 72) || !(lon >= -180 && lon < -60)) return null;
  const site = words(b.site, 200), phone = words(b.phone, 24), zip = words(b.zip, 5);
  const row = [name, lat.toFixed(4), lon.toFixed(4), KIND.includes(String(b.kind)) ? String(b.kind) : '', words(b.street, 80), words(b.town, 60), state, /^\d{5}$/.test(zip) ? zip : '', /^[+()\d\s.x-]{7,}$/.test(phone) ? phone : '', /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(site) ? site : '', words(b.times, 160)];
  return { line: row.join('|').replace(/\|+$/, ''), tile: `${Math.floor(lat)}_${Math.floor(lon)}`, area: state };
}

/** Those whose name, town and zip hold every word (or its beginning), the closest names first. */
export function matching(file: string, q: string, near: [number, number] | null = null): string[] {
  const want = wordsOf(q), whole = want.join(' ');
  // A quick look first: most lines lack the rarest word altogether.
  const rare = [...want].sort((a, b) => b.length - a.length).find((w) => !['saint', 'mount', 'first'].includes(w));
  const out: { line: string; rank: number; name: string }[] = [];
  const seen = new Set<string>();
  for (const line of file.split('\n')) {
    if (!line || (rare && /^[\x20-\x7e]*$/.test(line) && !line.toLowerCase().replace(/['`.]/g, '').includes(rare))) continue;
    const [id, name, lat, lon, , , town = '', state = '', zip = ''] = line.split('|', 9);
    if (seen.has(id)) continue;
    const has = wordsOf(name), all = [...has, ...wordsOf(town), state.toLowerCase(), zip];
    if (!want.every((w) => all.some((x) => x.startsWith(w)))) continue;
    seen.add(id);
    const flat = has.join(' ');
    out.push({ line, name: flat, rank: near ? Math.hypot(+lat - near[0], (+lon - near[1]) * 0.78) : flat === whole ? 0 : flat.startsWith(whole) ? 1 : want.every((w) => has.includes(w)) ? 2 : 3 });
  }
  return out.sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name)).map((x) => x.line);
}

export async function churchesApi(request: Request, rest: string, env: ChurchesEnv, now = Date.now()): Promise<Response> {
  const what = rest.replace(/^\//, '');
  const db = env.DB;
  const read = async (t: string) => {
    const r = await env.ASSETS.fetch(new Request(new URL(`/StudyBible/churches/${t}.txt`, request.url)));
    return r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? r.text() : '';
  };
  /** Those sent in that an admin said yes to. */
  const sent = async (where: 'tile' | 'area', is: string) => (db ? (await db.prepare(`SELECT n, line FROM churches_sent WHERE ${where} = ? AND state = 1`).bind(is).all<Sent>()).results.map((s) => `u${s.n}|${s.line}\n`).join('') : '');
  const tile = async (t: string) => (await read(t)) + (await sent('tile', t));
  const admin = async () => {
    const s = db && (await currentSession(db, request, now));
    return !!s && (await isAdmin(db!, env, s.user));
  };
  const area = /^in\/([A-Z]{2})$/.exec(what)?.[1];
  if (request.method === 'GET' && (area || TILE.test(what))) {
    const file = area ? (await read(`in/${area}`)) + (await sent('area', area)) : await tile(what);
    let off: Parameters<typeof without>[1] = [];
    if (db && file) {
      off = (await db.prepare(area ? 'SELECT id, name, lat, lon FROM churches_off WHERE ? IS NOT NULL' : "SELECT id, name, lat, lon FROM churches_off WHERE tile = ? OR tile = ''").bind(what).all<Off>()).results;
      // One that someone spoke for stands on the other list, in their words.
      const own = (await db.prepare("SELECT json_extract(about, '$.osm') AS id FROM sheets WHERE listed = 2 AND kind = 'near' AND json_extract(about, '$.osm') IS NOT NULL").bind().all<{ id: string }>()).results;
      off.push(...own.map((o) => ({ id: o.id, name: '', lat: 0, lon: 0 })));
    }
    return new Response(JSON.stringify({ list: without(file, off) }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
  }
  if (request.method === 'GET' && what === 'find') {
    const url = new URL(request.url).searchParams;
    const q = words(url.get('q'), 80), at = /^[A-Z]{2}$/.test(url.get('s') ?? '') ? url.get('s')! : '';
    const parts = wordsOf(q), rare = parts.filter((w) => w.length >= 2 && !COMMON.has(w));
    if (!parts.length || parts.join('').length < 2) return json({ list: '', all: 0 });
    // Words nearly every church has lead nowhere without a state.
    if (!rare.length && !at) return json({ list: '', all: 0, many: true });
    const from = at ? [`in/${at}`] : [...new Set(rare.sort((a, b) => b.length - a.length).slice(0, 3).map((w) => `by/${shard(w)}`))];
    let file = (await Promise.all(from.map(read))).join('\n');
    if (db) {
      file += `\n${(await db.prepare(`SELECT n, line FROM churches_sent WHERE state = 1${at ? ' AND area = ?' : ' AND ? IS NOT NULL'} LIMIT 5000`).bind(at).all<Sent>()).results.map((s) => `u${s.n}|${s.line}`).join('\n')}`;
    }
    const n = TILE.exec(url.get('n') ?? '')?.[0].split('_').map((x) => +x + 0.5) as [number, number] | undefined;
    let got = matching(file, q, n);
    const all = got.length;
    got = got.slice(0, 80);
    if (db && got.length) got = without(got.join('\n'), (await db.prepare('SELECT id, name, lat, lon FROM churches_off').bind().all<Off>()).results).split('\n');
    return new Response(JSON.stringify({ list: got.slice(0, 60).join('\n'), all }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
  }
  if (request.method === 'GET' && what === 'all') return new Response(JSON.stringify({ list: await read('all') }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=86400' } });
  if (request.method === 'GET' && what === 'may') return json({ admin: await admin() });
  const ours = !!request.headers.get('authorization') || request.headers.get('x-b4l') === '1';
  if (db && request.method === 'POST' && what === 'add') {
    if (!ours) return fail('Not allowed.', 403);
    const b = (await readBody(request)) ?? {};
    const made = lineOf(b);
    if (!made) return fail('Put in the name, and where the church stands.', 400);
    if (await overLimit(db, 'churchAdd', request, now)) return fail('That is a lot in one hour. Try again later.', 429);
    if (((await db.prepare('SELECT count(*) AS n FROM churches_sent WHERE state = 0').bind().first<{ n: number }>())?.n ?? 0) >= MOST) return fail('That is a lot in one hour. Try again later.', 429);
    await db.prepare('INSERT INTO churches_sent (tile, area, line, note, at) VALUES (?, ?, ?, ?, ?)').bind(made.tile, made.area, made.line, words(b.note, 300), now).run();
    return json({ ok: true }, 201);
  }
  if (!db || !['off', 'back', 'sent'].includes(what)) return fail('Not found.', 404);
  if (!(await admin())) return fail('Not allowed.', 403);
  if (request.method === 'GET' && what === 'sent') return json({ sent: (await db.prepare('SELECT n, line, note, at FROM churches_sent WHERE state = 0 ORDER BY at LIMIT 100').bind().all<Sent>()).results });
  if (request.method === 'GET' && what === 'off') return json({ off: (await db.prepare('SELECT * FROM churches_off ORDER BY at DESC LIMIT 200').bind().all<Off>()).results });
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!ours) return fail('Not allowed.', 403);
  const body = (await readBody(request)) ?? {};
  if (what === 'sent') {
    const n = Number(body.n) || 0;
    await db.prepare(body.yes === true ? 'UPDATE churches_sent SET state = 1 WHERE n = ?' : 'DELETE FROM churches_sent WHERE n = ?').bind(n).run();
    return json({ ok: true });
  }
  const id = String(body.id ?? '');
  if (!ID.test(id)) return fail('Not found.', 404);
  if (what === 'back') {
    await db.prepare('DELETE FROM churches_off WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }
  const t = String(body.tile ?? '');
  const line = TILE.test(t) ? (await tile(t)).split('\n').find((l) => l.startsWith(`${id}|`)) : undefined;
  if (!line) return fail('Not found.', 404);
  const [, name, lat, lon] = line.split('|');
  await db.prepare('INSERT OR REPLACE INTO churches_off (id, tile, name, lat, lon, at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, t, name, +lat, +lon, now).run();
  return json({ ok: true });
}
