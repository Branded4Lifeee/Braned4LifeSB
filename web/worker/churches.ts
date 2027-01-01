// Churches from OpenStreetMap, under /StudyBible/api/way/churches
// (notes/CHURCHES.md). None of them asked to be listed, so they are kept apart
// from those on the map by their own wish (sheets.ts, kind `near`).
//
//   GET  /<tile>                       the churches of one square degree, a line each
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
import { currentSession, fail, json, readBody, type D1Database } from './account';
import { isAdmin, type AccessEnv } from './siege/access';

export interface ChurchesEnv extends AccessEnv { DB?: D1Database; ASSETS: { fetch(r: Request): Promise<Response> } }
const TILE = /^-?\d{1,2}_-?\d{1,3}$/;
const ID = /^[nwra]\d{1,15}$/;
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

export async function churchesApi(request: Request, rest: string, env: ChurchesEnv, now = Date.now()): Promise<Response> {
  const what = rest.replace(/^\//, '');
  const db = env.DB;
  const tile = async (t: string) => {
    const r = await env.ASSETS.fetch(new Request(new URL(`/StudyBible/churches/${t}.txt`, request.url)));
    return r.ok && !/html/.test(r.headers.get('content-type') ?? '') ? r.text() : '';
  };
  const admin = async () => {
    const s = db && (await currentSession(db, request, now));
    return !!s && (await isAdmin(db!, env, s.user));
  };
  if (request.method === 'GET' && TILE.test(what)) {
    const file = await tile(what);
    let off: Parameters<typeof without>[1] = [];
    if (db && file) {
      off = (await db.prepare("SELECT id, name, lat, lon FROM churches_off WHERE tile = ? OR tile = ''").bind(what).all<Off>()).results;
      // One that someone spoke for stands on the other list, in their words.
      const own = (await db.prepare("SELECT json_extract(about, '$.osm') AS id FROM sheets WHERE listed = 2 AND kind = 'near' AND json_extract(about, '$.osm') IS NOT NULL").bind().all<{ id: string }>()).results;
      off.push(...own.map((o) => ({ id: o.id, name: '', lat: 0, lon: 0 })));
    }
    return new Response(JSON.stringify({ list: without(file, off) }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
  }
  if (request.method === 'GET' && what === 'may') return json({ admin: await admin() });
  if (!db || !['off', 'back'].includes(what)) return fail('Not found.', 404);
  if (!(await admin())) return fail('Not allowed.', 403);
  if (request.method === 'GET' && what === 'off') return json({ off: (await db.prepare('SELECT * FROM churches_off ORDER BY at DESC LIMIT 200').bind().all<Off>()).results });
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const body = (await readBody(request)) ?? {};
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
