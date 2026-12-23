// Starting and joining live rooms, under /StudyBible/api/rooms (notes/LIVE.md).
// Anyone may join with the code; the room itself is liveroom.ts.
import { currentSession, fail, json, overLimit, random, readBody, type D1Database } from './account';
import { notify, type PushEnv } from './push';
import { CODE, newCode, MODES } from './roomstate';

interface Env extends PushEnv {
  DB?: D1Database;
  LIVE?: DurableObjectNamespace;
}

export async function roomsApi(request: Request, rest: string, env: Env, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  if (!env.LIVE || !env.DB) return fail('Live rooms are not on this copy of the site yet.', 503);
  const live = env.LIVE;
  const db = env.DB;
  const room = (code: string) => live.get(live.idFromName(code));

  if (rest === '' && request.method === 'POST') {
    if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
    if (await overLimit(db, 'room', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const b = await readBody(request);
    const mode = MODES.includes(b?.mode as string) ? (b!.mode as string) : 'watch';
    // For a group: its members are told, so only one of them can.
    let group: { id: string; title: string; by: string; me: string } | null = null;
    if (typeof b?.convo === 'string' && b.convo) {
      const session = await currentSession(db, request, now);
      const row = session && (await db.prepare('SELECT c.id, c.kind, c.title, u.name FROM convos c JOIN convo_members m ON m.convo = c.id JOIN users u ON u.id = m.user WHERE c.id = ? AND m.user = ?').bind(b.convo, session.user).first<{ id: string; kind: string; title: string; name: string }>());
      if (!row) return fail('This conversation is not open to you.', 404);
      group = { id: row.id, title: row.kind === 'group' ? row.title : row.name, by: row.name, me: session.user };
    }
    const key = random(18);
    const title = typeof b?.title === 'string' && b.title.trim() ? b.title : (group?.title ?? '');
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      const made = await room(code).fetch('https://room/', { method: 'POST', body: JSON.stringify({ title, mode, key }) });
      if (made.status !== 201) continue;
      if (group) {
        const g = group;
        later(
          (async () => {
            const rows = await db.prepare('SELECT user FROM convo_members WHERE convo = ? AND user != ? AND muted = 0').bind(g.id, g.me).all<{ user: string }>();
            await notify(db, env, rows.results.map((r) => r.user), 'groups', { title: g.title, body: `${g.by} has opened a live room. Come in.`, open: `live/room-${code}`, tag: `room-${g.id}` }, now);
          })(),
        );
      }
      return json({ code, key }, 201);
    }
    return fail('That did not work. Try again.', 500);
  }

  const m = /^\/([A-Za-z0-9]{5})(\/ws)?$/.exec(rest);
  if (!m || request.method !== 'GET') return fail('Not found', 404);
  const code = m[1].toUpperCase();
  if (!CODE.test(code)) return fail('There is no room with this code.', 404);
  // Codes are short, so an address may only try so many. A whole church can
  // share one address: joining (/ws) is not counted.
  if (m[2]) return room(code).fetch(request);
  if (await overLimit(db, 'roomLook', request, now)) return fail('Too many tries. Wait an hour and try again.', 429);
  const r = await room(code).fetch('https://room/');
  return r.ok ? json(await r.json()) : fail('There is no room with this code.', 404);
}
