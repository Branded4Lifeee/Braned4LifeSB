// Voices on the verse, under /StudyBible/api/said (notes/KEEP.md): people of a
// group say, in under a minute, what a verse carried them through. Only the
// group hears them, and only once one of its leaders has let them in.
//
//   GET    /?book=&chapter=     what I may hear, all of it or one chapter's
//   POST   /<convo>?at=43.3.16&seconds=   a recording for a verse
//   GET    /<id>/sound          the recording
//   PUT    /<id>                a leader lets it in
//   DELETE /<id>                whoever said it, or a leader, takes it down
//   POST   /<id>/report         tells us
//
// Each is a row of `things` of kind 'said'; the sound is in R2, said/<id>.
import { currentSession, fail, json, overLimit } from './account';
import { takeSound } from './kept';
import { serveMedia, type MediaFiles } from './media';
import { notify, type PushEnv } from './push';

export const SAID_SECONDS = 60;
const BYTES = 1_500_000;
/** The most one person may leave in one group. */
const MOST = 40;
const ID = /^[a-z0-9]{12}$/;

interface Said {
  id: string;
  convo: string;
  user: string;
  data: string;
  at: number;
}
interface Data {
  book: number;
  chapter: number;
  verse: number;
  secs: number;
  ok: boolean;
}

export async function saidApi(request: Request, rest: string, env: PushEnv & { FILES?: MediaFiles }, later: (p: Promise<unknown>) => void = () => {}, now = Date.now()): Promise<Response> {
  const { DB: db, FILES: files } = env;
  if (!db || !files) return fail('This is not on yet.', 503);
  const [first, part] = rest.split('/').filter(Boolean);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const me = (await currentSession(db, request, now))?.user;
  if (!me) return fail('Sign in first.', 401);
  const asked = new URL(request.url).searchParams;
  const role = async (convo: string) =>
    (await db.prepare("SELECT m.role FROM convo_members m JOIN convos c ON c.id = m.convo WHERE m.convo = ? AND m.user = ? AND c.kind = 'group'").bind(convo, me).first<{ role: string }>())?.role ?? null;

  if (!first && method === 'GET') {
    const groups = (await db.prepare("SELECT c.id, c.title, m.role FROM convo_members m JOIN convos c ON c.id = m.convo WHERE m.user = ? AND c.kind = 'group' ORDER BY c.title").bind(me).all<{ id: string; title: string; role: string }>()).results;
    const book = Number(asked.get('book'));
    const one = Number.isInteger(book) && book > 0;
    // Someone who has left the group is no longer heard there, and nobody hears those they blocked.
    const rows = (
      await db
        .prepare(
          `SELECT t.id, t.convo, t.user, t.data, t.at, u.name, u.colour, c.title, (SELECT role FROM convo_members WHERE convo = t.convo AND user = ?) AS mine
           FROM things t JOIN convos c ON c.id = t.convo JOIN users u ON u.id = t.user
           WHERE t.kind = 'said' AND (t.user = ? OR (EXISTS (SELECT 1 FROM convo_members WHERE convo = t.convo AND user = ?)
             AND EXISTS (SELECT 1 FROM convo_members WHERE convo = t.convo AND user = t.user)
             AND t.user NOT IN (SELECT blocked FROM blocks WHERE user = ?)))
             ${one ? "AND json_extract(t.data, '$.book') = ? AND json_extract(t.data, '$.chapter') = ?" : ''}
           ORDER BY t.at DESC LIMIT 400`,
        )
        .bind(me, me, me, me, ...(one ? [book, Number(asked.get('chapter')) || 0] : []))
        .all<Said & { name: string; colour: number; title: string; mine: string | null }>()
    ).results;
    const said = rows
      .map((r) => ({ id: r.id, convo: r.convo, group: r.title, by: r.name, colour: r.colour, mine: r.user === me, lead: !!r.mine && r.mine !== 'member', when: r.at, ...(JSON.parse(r.data) as Data) }))
      // Until it is let in, only the one who said it and the leaders know of it.
      .filter((r) => r.ok || r.mine || r.lead);
    return json({ groups: groups.map((g) => ({ id: g.id, title: g.title, lead: g.role !== 'member' })), said });
  }

  if (!first || !ID.test(first)) return fail('Not found', 404);

  if (!part && method === 'POST') {
    const mine = await role(first);
    if (!mine) return fail('This conversation is not open to you.', 404);
    const at = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(asked.get('at') ?? '');
    if (!at || !Number(at[1]) || !Number(at[2]) || !Number(at[3])) return fail('Choose a verse first.', 400);
    const count = await db.prepare("SELECT count(*) AS n FROM things WHERE convo = ? AND kind = 'said' AND user = ?").bind(first, me).first<{ n: number }>();
    if ((count?.n ?? 0) >= MOST) return fail('There are too many of these. Remove one first.', 400);
    if (await overLimit(db, 'said', request, now, me)) return fail('Too many changes. Wait an hour and try again.', 429);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
    const wrong = await takeSound(request, files, `said/${id}`, BYTES);
    if (wrong) return fail(wrong, 400);
    const lead = mine !== 'member';
    const data: Data = { book: Number(at[1]), chapter: Number(at[2]), verse: Number(at[3]), secs: Math.min(SAID_SECONDS, Math.max(1, Math.round(Number(asked.get('seconds')) || 1))), ok: lead };
    await db.prepare("INSERT INTO things (id, kind, convo, user, data, at, until) VALUES (?, 'said', ?, ?, ?, ?, NULL)").bind(id, first, me, JSON.stringify(data), now).run();
    if (!lead) {
      const leaders = (await db.prepare("SELECT user FROM convo_members WHERE convo = ? AND role != 'member'").bind(first).all<{ user: string }>()).results.map((r) => r.user);
      const group = await db.prepare('SELECT title FROM convos WHERE id = ?').bind(first).first<{ title: string }>();
      later(notify(db, env, leaders, 'groups', { title: group?.title ?? 'Branded 4 Life', body: 'Someone recorded a voice for a verse. Listen, and let it in.', open: 'live/voices', tag: `said-${first}` }, now));
    }
    return json({ id, ok: lead }, 201);
  }

  const it = await db.prepare("SELECT id, convo, user, data, at FROM things WHERE id = ? AND kind = 'said'").bind(first).first<Said>();
  if (!it) return fail('There is nothing at this link any more.', 404);
  const mine = it.user === me;
  const where = await role(it.convo);
  const lead = !!where && where !== 'member';
  const data = JSON.parse(it.data) as Data;
  if (!mine && !lead && !(where && data.ok)) return fail('There is nothing at this link any more.', 404);

  if (part === 'sound' && method === 'GET') return serveMedia(request, files, `said/${it.id}`);
  if (part === 'report' && method === 'POST') {
    await db.prepare('INSERT INTO reports (reporter, convo, n, author, text, reason, at) VALUES (?, ?, 0, ?, ?, ?, ?)').bind(me, it.id, it.user, `voice on a verse ${it.data}`, 'No reason given', now).run();
    return json({ ok: true });
  }
  if (part) return fail('Not found', 404);
  if (method === 'PUT') {
    if (!lead) return fail('Only the group’s owner and admins can do that.', 403);
    if (!data.ok) {
      await db.prepare('UPDATE things SET data = ? WHERE id = ?').bind(JSON.stringify({ ...data, ok: true }), it.id).run();
      if (!mine) later(notify(db, env, [it.user], 'groups', { title: 'Branded 4 Life', body: 'Your group can hear your voice on the verse now.', open: 'live/voices', tag: `said-${it.id}` }, now));
    }
    return json({ ok: true });
  }
  if (method === 'DELETE') {
    if (!mine && !lead) return fail('Only the person who made this can do that.', 403);
    await db.prepare('DELETE FROM things WHERE id = ?').bind(it.id).run();
    await files.delete(`said/${it.id}`);
    return json({ ok: true });
  }
  return fail('Not found', 404);
}
