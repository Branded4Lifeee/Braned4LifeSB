// Sign-up sheets, under /StudyBible/api/sheets (notes/SHEETS.md). Someone makes
// one and sends its link; whoever has the link writes one line on it. No
// account: the maker's device keeps a key that shows and changes everything,
// and each line's device a key for that line. Everything is asked for with
// POST, so that no key is ever part of an address.
//
//   POST /                { kind, title, about, ends? }     → { id, key }
//   POST /<id>            { key?, me? }                     the sheet, as that person may see it
//   POST /<id>/line       { me?, data }                     write or change my line → { me, n }
//   POST /<id>/unline     { me } or { key, n }              take a line off
//   POST /<id>/take       { n, data: { name } }             take a line its writer offered
//   POST /<id>/note       { key, n, data }                  what the maker writes on a line
//   POST /<id>/change     { key, title, about, ends? }
//   POST /<id>/end        { key }                           erase it for everyone
//
// Road groups (notes/ROADGROUPS.md) added these:
//   POST /near            {}                                every group and church that may be found, or { kind } of another list
//   POST /<id>/sound/<ticket>   a recording                 for the line the ticket was given for
//   GET  /<id>/sound/<name>                                 that recording
//   POST /<id>/at { me?, data }                          riding together: my line and everyone's at once → { me, n, ticket, … }
//   POST /<id>/draw { key }                                 draws names, each for another
//   GET  /waiting, POST /<id>/show { yes }                  admin: what waits to be looked at
// With `tell: true`, someone signed in is told on their phone when it matters.
import { currentSession, fail, json, overLimit, random, readBody, sha256, type D1Database } from './account';
import { takeSound } from './kept';
import type { MediaFiles } from './media';
import { notify, type PushEnv } from './push';
import { isAdmin, type AccessEnv } from './siege/access';

interface Kind {
  /** What the sheet itself may say. */
  about: string[];
  /** What a line may say; `must` cannot be left out. */
  line: string[];
  must: string[];
  /** Only the maker sees these. '*' is every line but one's own. */
  hidden: string[];
  /** Where only so many lines may name the same thing: [the line's field, the sheet's list of "thing|how many"]. */
  room?: [string, string];
  /** One device may write more than one line. */
  many?: boolean;
  /** What only the maker writes on a line. */
  desk?: string[];
  /** A line may be offered to someone else: the field that says so. */
  swap?: string;
  /** Days after the last day until it is erased; thirty if not said. */
  gone?: number;
  /** It stays for as long as its maker looks in once a year. */
  lasts?: boolean;
  /** Counts what a line brings, not lines, against `room`. */
  sums?: string;
  /** Anyone can find it once the owner has looked at it. */
  listed?: boolean;
  /** What of the sheet only its maker sees, and those the maker said yes to. */
  secret?: string;
  /** A line may carry a recording. */
  sound?: boolean;
  /** That recording is a picture. */
  picture?: boolean;
  /** What the maker writes on a line before anyone else sees it. */
  pass?: string;
  /** Riders write where they are again and again; it ends within a day. */
  live?: boolean;
  /** Names are drawn: POST /<id>/draw { key } gives each line another's name in this field. Only its own writer sees it, and what `quiet` says, until the sheet's `open` is '1'. */
  draws?: string;
  quiet?: string[];
  /** The page it opens on, for notes to a phone. */
  page?: string;
}
export const SHEETS: Record<string, Kind> = {
  crew: { about: ['item', 'sizes', 'price', 'note'], line: ['name', 'size', 'count', 'note'], must: ['name', 'size', 'count'], hidden: ['*'] },
  // A new person says hello to a church (24.4).
  visitor: { about: ['words', 'church'], line: ['name', 'reach', 'from', 'pray'], must: ['name'], hidden: ['*'], desk: ['who', 'done'] },
  // Who serves when (24.5). A job is "2027-01-03 Greeter", with "|2" where two are wanted.
  serve: { about: ['jobs', 'note'], line: ['name', 'job', 'swap'], must: ['name', 'job'], hidden: [], room: ['job', 'jobs'], many: true, swap: 'swap' },
  // Prayer requests, each given to one person to follow up (24.6).
  desk: { about: ['words'], line: ['name', 'text', 'reach', 'quiet'], must: ['text'], hidden: ['*'], many: true, desk: ['who', 'done', 'told'] },
  // Who is home after a ride (18.5). `due` is when to ask, in milliseconds.
  home: { about: ['where', 'note', 'due'], line: ['name', 'home', 'watch'], must: ['name'], hidden: [], gone: 1, page: 'riders/home' },
  // A ride day (18.3). A stop is "Place|ROM 8:28|note".
  ride: { about: ['start', 'place', 'stops', 'note'], line: ['name', 'coming', 'with'], must: ['name', 'coming'], hidden: [], gone: 7 },
  // Broken down on the road (18.6).
  hand: { about: ['need', 'spot', 'note', 'tel', 'name', 'done'], line: ['name', 'can', 'note'], must: ['name', 'can'], hidden: [], gone: 1, page: 'riders/hand' },
  // Those who have died (18.8).
  wall: { about: ['note'], line: ['name', 'born', 'died', 'ref', 'words', 'by'], must: ['name'], hidden: [], many: true, lasts: true },
  // What a shelter or a recovery house needs (25.9). A need is "Socks|20".
  place: { about: ['needs', 'who', 'note'], line: ['name', 'thing', 'count', 'brought'], must: ['name', 'thing'], hidden: [], room: ['thing', 'needs'], sums: 'count', many: true, lasts: true },
  // Two churches praying for each other (24.10).
  sister: { about: ['note'], line: ['name', 'what', 'text'], must: ['name', 'what', 'text'], hidden: [], many: true, lasts: true },
  // A chapter, one verse each (20.10).
  chain: { about: ['ref', 'parts'], line: ['name', 'part'], must: ['name', 'part'], hidden: [], room: ['part', 'parts'], many: true, sound: true, gone: 7 },
  // Who in the group can be reached tonight. A night is "2027-01-03".
  watch: { about: ['note'], line: ['name', 'tel', 'night'], must: ['name', 'tel', 'night'], hidden: [], many: true, gone: 7 },
  // A few recorded words from each, for someone's milestone. Only the maker hears them.
  chip: { about: ['days', 'day'], line: ['name'], must: ['name'], hidden: ['*'], many: true, sound: true },
  // A lift to one gathering: who needs one, and who takes whom (`for` is the line's number).
  lift: { about: ['day', 'time', 'place', 'note'], line: ['name', 'side', 'area', 'tel', 'for'], must: ['name', 'side', 'tel'], hidden: [], many: true, gone: 1, page: 'giveout/lift' },
  // What a church gathers for someone's first week home. A thing is "Towels|2".
  first: { about: ['needs', 'who', 'day', 'note'], line: ['name', 'thing', 'count', 'brought'], must: ['name', 'thing'], hidden: [], room: ['thing', 'needs'], sums: 'count', many: true },
  // A light left on for someone. Whoever has the link sees whether it is on.
  porch: { about: ['on', 'words', 'since', 'tel'], line: ['name', 'words'], must: ['name'], hidden: ['*'], many: true, lasts: true, page: 'giveout/porch' },
  // Work, and places to stay, for people starting over: anyone can find them once looked at.
  open: { about: ['what', 'area', 'spot', 'words', 'place', 'tel', 'who'], line: ['name', 'reach', 'note'], must: ['name', 'reach'], hidden: ['*'], listed: true, lasts: true, page: 'giveout/opendoors' },
  // A ride while it lasts (Ride together). A stop is "3|39.123,-104.5|Gas|time"; `at` on a line is "39.123,-104.5|heading|speed".
  pack: { about: ['step', 'round', 'stop', 'note'], line: ['name', 'tel', 'at', 'seen', 'round', 'down', 'home'], must: ['name'], hidden: [], many: true, sound: true, live: true, gone: 0, page: 'riders/pack' },
  // One card, or one leather Bible (the next one), that goes from hand to hand. `spot` is where each one had it.
  passed: { about: ['who', 'words', 'ref'], line: ['name', 'where', 'spot', 'words'], must: ['name', 'where'], hidden: [], many: true, sound: true, lasts: true, page: 'riders/leftcard' },
  bible: { about: ['who', 'words', 'ref'], line: ['name', 'where', 'spot', 'words'], must: ['name', 'where'], hidden: [], many: true, sound: true, lasts: true, page: 'riders/roadbible' },
  // Four people, one corner each, for one friend. A line with a day says that the corner was held then.
  carry: { about: ['day', 'note'], line: ['name', 'corner', 'day', 'note'], must: ['name', 'corner'], hidden: [], many: true, gone: 7, page: 'parish/carry' },
  // A week of good done in secret, for the one whose name was drawn.
  good: { about: ['day', 'open', 'note'], line: ['name', 'like', 'did'], must: ['name'], hidden: [], draws: 'got', quiet: ['did'], gone: 7, page: 'parish/secretgood' },
  // A rally. A time is "2027-06-12T09:00|what|who|where", a mark "39.12345,-104.5|Food|food", a talk "title|LUK 15:11-24|who".
  rally: { about: ['day', 'until', 'place', 'spot', 'times', 'marks', 'talks', 'tel', 'note'], line: ['name'], must: ['name'], hidden: ['*'], gone: 120, page: 'parish/rally' },
  // Who has their bike blessed when. A time is "10:20|2". Riders see which times are full, and not whose they are.
  bless: { about: ['day', 'times', 'place', 'note'], line: ['name', 'bike', 'time', 'pray'], must: ['name', 'time'], hidden: ['name', 'bike', 'pray'], room: ['time', 'times'], desk: ['done'], gone: 7 },
  // What someone writes at the altar. Only the leaders see it.
  altar: { about: ['church', 'words'], line: ['name', 'reach', 'what', 'words'], must: ['name', 'what'], hidden: ['*'], many: true, desk: ['who', 'done'] },
  // Photos for the big screen. Nobody sees one before the leader says yes.
  photos: { about: ['words', 'ref'], line: ['name', 'words'], must: ['name'], hidden: [], many: true, sound: true, picture: true, desk: ['ok'], pass: 'ok', gone: 1 },
  // A quiz a leader wrote. A question is "question|right|wrong|wrong|wrong|LUK 15:4".
  quiz: { about: ['asks', 'note'], line: ['name', 'score'], must: ['name', 'score'], hidden: [], lasts: true },
  // Bibles given, meals served: everyone adds, and it fills.
  goal: { about: ['many', 'what', 'day', 'note'], line: ['name', 'count', 'words'], must: ['name', 'count'], hidden: [], many: true },
  // One verse read by everyone in the same minute. `at` is that minute, in milliseconds.
  roar: { about: ['ref', 'at'], line: ['name'], must: ['name'], hidden: [], sound: true, page: 'parish/roar' },
  // A chapter a group writes down from memory while their Bibles are "taken away". A line is one verse.
  recall: { about: ['ref', 'many', 'day'], line: ['name', 'verse', 'words'], must: ['name', 'verse', 'words'], hidden: [], many: true, page: 'world/nobible' },
  // Phones round a fire, each one voice of a story. `at` is when it begins, in milliseconds.
  campfire: { about: ['at'], line: ['name', 'voice'], must: ['name', 'voice'], hidden: [], gone: 0, page: 'world/campfire' },
  // Riders who go to a crash, a hospital or a jail. Found only once looked at; who can vouch for them is never shown.
  chap: { about: ['area', 'spot', 'goes', 'words', 'tel', 'vouch'], line: ['name'], must: ['name'], hidden: ['*'], secret: 'vouch', listed: true, lasts: true, page: 'parish/chaplains' },
  // A group (18.2) or a church (18.9) anyone can find, once looked at.
  near: { about: ['what', 'area', 'spot', 'when', 'words', 'place', 'meet', 'osm', 'proof', 'site', 'denom'], line: ['name', 'reach', 'note'], must: ['name', 'reach'], hidden: ['*'], desk: ['yes'], secret: 'meet', listed: true, lasts: true, page: 'riders/near' },
};
const ID = /^[A-Za-z0-9_-]{12}$/;
const DAY = 86_400_000;
const MOST_LINES = 300;
type Data = Record<string, string | string[]>;
interface Row { id: string; kind: string; title: string; about: string; owner: string; ends: number; made: number; listed: number; user: string | null }
interface Line { n: number; data: string; key: string; at: number; user: string | null }
export interface SheetsEnv extends PushEnv, AccessEnv { FILES?: MediaFiles }
const SOUND = 1_500_000;

const words = (x: unknown, most: number) => (typeof x === 'string' ? x.normalize('NFC').replace(/[^\P{C}\n]/gu, '').trim().slice(0, most) : '');
/** Only the fields a kind knows, as text or as lists of text. */
export function clean(raw: unknown, fields: string[], most: number): Data {
  const out: Data = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const f of fields) {
    const v = (raw as Record<string, unknown>)[f];
    if (Array.isArray(v)) out[f] = v.slice(0, 60).map((x) => words(x, 300)).filter(Boolean);
    else if (words(v, most)) out[f] = words(v, most);
  }
  return out;
}
/** A place on the map, only to about ten kilometers. */
function roughly(spot: string): string {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(spot);
  return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? `${(+m[1]).toFixed(1)},${(+m[2]).toFixed(1)}` : '';
}
/** What a sheet says, as its kind keeps it: a place on the map only to about ten kilometers. */
function told(raw: unknown, kind: Kind): Data {
  const out = clean(raw, kind.about, 1500);
  if (out.spot && kind.listed) {
    const rough = roughly(String(out.spot));
    if (rough) out.spot = rough;
    else delete out.spot;
  }
  // A group meets where its leader says, and only to those the leader says it to.
  if (kind.secret && out.what !== 'church') for (const f of ['place', 'osm', 'proof', 'site', 'denom']) delete out[f];
  if (out.osm && !/^[nwraou]\d{1,15}$/.test(String(out.osm))) delete out.osm;
  if (out.site && !/^https?:\/\/[^\s"'<>]+$/.test(String(out.site))) delete out.site;
  return out;
}
const dueOf = (about: Data, now: number) => { const at = Number(about.due); return at > now - DAY && at < now + 30 * DAY ? at : null; };
/** How many of a thing are wanted: "Bread|2" is two. */
export const wanted = (list: string | string[] | undefined, thing: string) => {
  const at = (Array.isArray(list) ? list : []).map((x) => x.split('|')).find((x) => x[0] === thing);
  return at ? Math.max(1, Number(at[1]) || 1) : 0;
};

export async function sheetsApi(request: Request, rest: string, env: SheetsEnv, now = Date.now(), later: (p: Promise<unknown>) => void = (p) => void p.catch(() => {})): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Sign-up sheets are not on yet.', 503);
  const [id, act, extra] = rest.split('/').filter(Boolean);
  if (request.method === 'GET' && id === 'waiting') {
    if (!(await admin(db, env, request, now))) return fail('Not allowed.', 403);
    return json({ waiting: (await db.prepare('SELECT id, title, about, made FROM sheets WHERE listed = 1 ORDER BY made LIMIT 50').all<Row>()).results.map((r) => ({ ...r, about: JSON.parse(r.about) })) });
  }
  if (request.method === 'GET' && act === 'sound' && extra && ID.test(id) && TICKET.test(extra)) {
    const got = await env.FILES?.get(`chain/${id}/${extra}`);
    return got?.body ? new Response(got.body, { headers: { 'content-type': got.httpMetadata?.contentType ?? 'audio/webm', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff' } }) : fail('Not found.', 404);
  }
  if (request.method !== 'POST') return fail('Not found.', 404);
  if (!request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  if (act === 'sound') return takeOne(request, db, env.FILES, id, extra ?? '', now);
  const body = (await readBody(request)) ?? {};
  const ends = () => Math.min(now + 366 * DAY, Math.max(now + DAY, typeof body.ends === 'number' && body.ends > 0 ? body.ends : now + 90 * DAY));

  /** The account to tell, when someone signed in asked for it. */
  const user = async () => (body.tell === true ? ((await currentSession(db, request, now))?.user ?? null) : null);
  const tell = (kind: Kind, to: (string | null | undefined)[], title: string, text: string) => {
    const users = to.filter((x): x is string => !!x);
    if (kind.page && users.length) later(notify(db, env, users, 'groups', { title, body: text, open: `${kind.page}#${id}`, tag: `sheet-${id}` }, now));
  };
  if (id === 'near') {
    const which = Object.hasOwn(SHEETS, String(body.kind)) && SHEETS[String(body.kind)].listed ? String(body.kind) : 'near';
    const all = (await db.prepare('SELECT id, title, about FROM sheets WHERE kind = ? AND listed = 2 AND ends > ? ORDER BY title LIMIT 2000').bind(which, now).all<Row>()).results;
    return json({ all: all.map((r) => { const about = JSON.parse(r.about) as Data; delete about[SHEETS[which].secret!]; delete about.proof; return { id: r.id, title: r.title, ...about }; }) });
  }

  if (id === 'fire') return fire(db, request, body, now);
  if (!id) {
    if (await overLimit(db, 'sheet', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const kind = Object.hasOwn(SHEETS, String(body.kind)) ? SHEETS[String(body.kind)] : null;
    const title = words(body.title, 80);
    if (!kind || !title) return fail('Give it a name first.', 400);
    const [made, key] = [random(9), random(24)];
    const about = told(body.about, kind);
    const last = kind.lasts ? now + 366 * DAY : kind.live ? now + DAY : ends();
    await db.prepare('INSERT INTO sheets (id, kind, title, about, owner, ends, made, listed, gone, due, user) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(made, String(body.kind), title, JSON.stringify(about), await sha256(key), last, now, kind.listed ? 1 : 0, last + (kind.gone ?? 30) * DAY, String(body.kind) === 'home' ? dueOf(about, now) : null, await user()).run();
    return json({ id: made, key });
  }
  const row = ID.test(id) ? await db.prepare('SELECT * FROM sheets WHERE id = ?').bind(id).first<Row>() : null;
  if (!row) return fail('This list is gone. Ask for a new link.', 404);
  const kind = SHEETS[row.kind];
  if (act === 'show' && kind.listed) {
    if (!(await admin(db, env, request, now))) return fail('Not allowed.', 403);
    await db.prepare('UPDATE sheets SET listed = ? WHERE id = ?').bind(body.yes === true ? 2 : 0, id).run();
    const osm = (JSON.parse(row.about) as Data).osm;
    if (body.yes === true && osm) await db.prepare('INSERT OR REPLACE INTO church_heads (sheet, osm) VALUES (?, ?)').bind(id, String(osm)).run();
    else await db.prepare('DELETE FROM church_heads WHERE sheet = ?').bind(id).run();
    if (body.yes === true) tell(kind, [row.user], row.title, row.kind === 'near' ? 'You are on the map now. People nearby can find you.' : 'It is on the list now. People can find it.');
    return json({ ok: true });
  }
  const mine = typeof body.key === 'string' && (await sha256(body.key)) === row.owner;
  const about = JSON.parse(row.about) as Data;
  const lines = async () => (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ? ORDER BY n').bind(id).all<Line>()).results;
  const keys = (Array.isArray(body.me) ? body.me : [body.me]).filter((k): k is string => typeof k === 'string' && !!k).slice(0, 60);
  const mes = await Promise.all(keys.map(sha256));
  const me = mes[0] ?? '';

  if (!act) {
    const all = await lines();
    if (mine && kind.lasts && row.ends < now + 300 * DAY) await db.prepare('UPDATE sheets SET ends = ?, gone = ? WHERE id = ?').bind(now + 366 * DAY, now + 396 * DAY, id).run();
    if (kind.secret && !mine && !all.some((l) => mes.includes(l.key) && JSON.parse(l.data).yes)) delete about[kind.secret];
    // How a church can be asked whether it was its own people who wrote is for the admin.
    if (!mine) delete about.proof;
    return json({
      now, kind: row.kind, title: row.title, about, ends: row.ends, listed: row.listed, stays: !!kind.lasts, gone: kind.gone ?? 30, mine, many: !!kind.many, count: all.length,
      lines: all.filter((l) => mine || mes.includes(l.key) || !kind.hidden.includes('*')).flatMap((l) => {
        const data = JSON.parse(l.data) as Data;
        if (kind.pass && !data[kind.pass] && !mine && !mes.includes(l.key)) return [];
        if (!mine) for (const f of kind.desk ?? []) if (!(f === 'yes' && mes.includes(l.key))) delete data[f];
        delete data.ticket;
        if (kind.draws && about.open !== '1' && !mes.includes(l.key)) for (const f of [kind.draws, ...(kind.quiet ?? [])]) delete data[f];
        if (!mine && !mes.includes(l.key)) for (const f of kind.hidden) delete data[f];
        return { n: l.n, me: mes.includes(l.key), at: l.at, ...data };
      }),
    });
  }
  if (await overLimit(db, kind.live && act === 'at' ? 'riding' : 'sheetLine', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);

  if (act === 'line' || (act === 'at' && kind.live)) {
    if (row.ends < now) return fail('This list is closed.', 409);
    const data = clean(body.data, kind.line, 400);
    if (kind.page && kind.line.includes('spot') && data.spot) { const rough = roughly(String(data.spot)); if (rough) data.spot = rough; else delete data.spot; }
    if (kind.must.some((f) => !data[f]?.length)) return fail('Something is missing. Fill in every line.', 400);
    const all = await lines();
    // With many lines to a device, only a line named by its number is changed.
    const old = me ? all.find((l) => l.key === me && (!kind.many || l.n === body.n)) : undefined;
    if (old) for (const f of [...(kind.desk ?? []), ...(kind.draws ? [kind.draws] : [])]) { const was = JSON.parse(old.data)[f]; if (was) data[f] = was; }
    if (kind.room) {
      const [field, list] = kind.room;
      const thing = String(data[field]);
      const room = wanted(about[list], thing);
      if (!room) return fail('That is no longer on the list.', 409);
      const size = (d: Data) => (kind.sums ? Math.min(999, Math.max(1, Math.round(Number(d[kind.sums])) || 1)) : 1);
      const had = all.filter((l) => l !== old).map((l) => JSON.parse(l.data) as Data).filter((d) => d[field] === thing).reduce((n, d) => n + size(d), 0);
      if (had + size(data) > room) return fail('Someone just took that one. Pick another.', 409);
    }
    if (old && kind.sound) for (const f of ['sound', 'ticket']) { const was = JSON.parse(old.data)[f]; if (was) data[f] = was; }
    const ticket = kind.sound ? { ticket: (data.ticket = random(18)) } : {};
    if (old) {
      await db.prepare('UPDATE sheet_lines SET data = ?, at = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify(data), now, id, old.n).run();
      if (act === 'at') return json({ me: body.me, n: old.n, ...ticket, title: row.title, about, mine, lines: (await lines()).map((l) => { const { ticket: _, ...d } = JSON.parse(l.data) as Data; return { n: l.n, me: mes.includes(l.key), at_: l.at, ...d }; }) });
      return json({ me: body.me, n: old.n, ...ticket });
    }
    if (all.length >= MOST_LINES) return fail('This list is full.', 409);
    const key = random(18);
    const n = (all.at(-1)?.n ?? 0) + 1;
    await db.prepare('INSERT INTO sheet_lines (sheet, n, data, key, at, user) VALUES (?, ?, ?, ?, ?, ?)').bind(id, n, JSON.stringify(data), await sha256(key), now, await user()).run();
    if (row.kind !== 'home') tell(kind, [row.user], row.title, kind.listed ? `${data.name} would like to come. Open it to answer.` : `${data.name} answered.`);
    return json({ me: key, n, ...ticket });
  }
  if (act === 'unline') {
    if (mine && Number.isInteger(body.n)) await db.prepare('DELETE FROM sheet_lines WHERE sheet = ? AND n = ?').bind(id, body.n as number).run();
    else if (me) await db.prepare('DELETE FROM sheet_lines WHERE sheet = ? AND key = ?').bind(id, me).run();
    else return fail('Not allowed.', 403);
    return json({ ok: true });
  }
  if (act === 'take' && kind.swap) {
    // A line its owner offered goes to whoever takes it first.
    const l = (await lines()).find((x) => x.n === body.n);
    const was = l && (JSON.parse(l.data) as Data);
    const name = clean(body.data, ['name'], 60).name;
    if (!was?.[kind.swap] || !name) return fail('Someone just took that one. Pick another.', 409);
    delete was[kind.swap];
    const key = random(18);
    const done = await db.prepare('UPDATE sheet_lines SET data = ?, key = ?, at = ? WHERE sheet = ? AND n = ? AND data = ?').bind(JSON.stringify({ ...was, name }), await sha256(key), now, id, l!.n, l!.data).run();
    if (!(done as { meta?: { changes?: number } }).meta?.changes) return fail('Someone just took that one. Pick another.', 409);
    return json({ me: key, n: l!.n });
  }
  if (!mine) return fail('Only the person who made this list can change it.', 403);
  if (act === 'draw' && kind.draws) {
    // One ring through everybody, so that nobody draws themselves.
    const ring = await lines();
    if (ring.length < 3) return fail('It takes at least three.', 409);
    for (let i = ring.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [ring[i], ring[j]] = [ring[j], ring[i]]; }
    await db.batch(ring.map((l, i) => db.prepare('UPDATE sheet_lines SET data = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify({ ...JSON.parse(l.data), [kind.draws!]: JSON.parse(ring[(i + 1) % ring.length].data).name }), id, l.n)));
    return json({ ok: true });
  }
  if (act === 'note' && kind.desk) {
    const l = (await lines()).find((x) => x.n === body.n);
    if (!l) return fail('Not found.', 404);
    const data = JSON.parse(l.data) as Data;
    for (const f of kind.desk) { const v = clean(body.data, [f], 60)[f]; if (v) data[f] = v; else delete data[f]; }
    await db.prepare('UPDATE sheet_lines SET data = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify(data), id, l.n).run();
    if (kind.secret && data.yes === '1') tell(kind, [l.user], row.title, 'They said yes. Open it to see where they meet.');
    return json({ ok: true });
  }
  if (act === 'change') {
    const title = words(body.title, 80) || row.title;
    const next = told(body.about, kind);
    const last = body.ends ? ends() : row.ends;
    // Whatever strangers read is looked at again after a change.
    const same = title === row.title && JSON.stringify({ ...next, meet: '' }) === JSON.stringify({ ...(JSON.parse(row.about) as Data), meet: '' });
    await db.prepare('UPDATE sheets SET title = ?, about = ?, ends = ?, gone = ?, listed = ? WHERE id = ?').bind(title, JSON.stringify(next), last, last + (kind.gone ?? 30) * DAY, kind.listed && !same ? 1 : row.listed, id).run();
    return json({ ok: true });
  }
  if (act === 'end') {
    // A church whose own people were verified comes off the public list with its page (churches.ts).
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO churches_off (id, tile, name, lat, lon, at) SELECT osm, '', ?, 0, 0, ? FROM church_heads WHERE sheet = ?").bind(row.title, now, id),
      db.prepare('DELETE FROM church_heads WHERE sheet = ?').bind(id),
    ]);
    await db.batch([db.prepare('DELETE FROM sheet_lines WHERE sheet = ?').bind(id), db.prepare('DELETE FROM sheets WHERE id = ?').bind(id)]);
    return json({ ok: true });
  }
  return fail('Not found.', 404);
}

/** The fire that never goes out: one flame for everyone. Chapters read are logs, counted by the hour and by nothing else. */
const FIRE = 'livingfire01';
const hourOf = (at: number) => `h${Math.floor(at / 3_600_000)}`;
async function fire(db: D1Database, request: Request, body: Record<string, unknown>, now: number): Promise<Response> {
  const add = Math.min(20, Math.max(0, Math.round(Number(body.add)) || 0));
  await db.prepare("INSERT OR IGNORE INTO sheets (id, kind, title, about, owner, ends, made, listed, gone) VALUES (?, 'fire', 'Fire', '{}', '', ?, ?, 0, ?)").bind(FIRE, 9e15, now, 9e15).run();
  if (add) {
    if (await overLimit(db, 'sheetLine', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const at = `$.${hourOf(now)}`;
    await db.prepare("UPDATE sheets SET about = json_set(about, ?, COALESCE(json_extract(about, ?), 0) + ?, '$.all', COALESCE(json_extract(about, '$.all'), 0) + ?) WHERE id = ?").bind(at, at, add, add, FIRE).run();
  }
  const row = await db.prepare('SELECT about, made FROM sheets WHERE id = ?').bind(FIRE).first<{ about: string; made: number }>();
  const about = JSON.parse(row!.about) as Record<string, number>;
  const old = Object.keys(about).filter((k) => /^h\d+$/.test(k) && +k.slice(1) < now / 3_600_000 - 48);
  if (old.length) await db.prepare(`UPDATE sheets SET about = json_remove(about, ${old.slice(0, 90).map(() => '?').join(', ')}) WHERE id = ?`).bind(...old.slice(0, 90).map((k) => `$.${k}`), FIRE).run();
  return json({ hours: Array.from({ length: 24 }, (_, i) => about[hourOf(now - (23 - i) * 3_600_000)] ?? 0), all: about.all ?? 0, since: row!.made });
}

const TICKET = /^[A-Za-z0-9_-]{24}$/;
async function admin(db: D1Database, env: SheetsEnv, request: Request, now: number) {
  const session = await currentSession(db, request, now);
  return !!session && (await isAdmin(db, env, session.user));
}

/** A recording for the line whose ticket this is. The ticket is used up. */
async function takeOne(request: Request, db: D1Database, files: MediaFiles | undefined, id: string, ticket: string, now: number): Promise<Response> {
  if (!files) return fail('Sign-up sheets are not on yet.', 503);
  if (!ID.test(id) || !TICKET.test(ticket)) return fail('Not found.', 404);
  if (await overLimit(db, 'sheetLine', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
  const l = (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ?').bind(id).all<Line>()).results.find((x) => JSON.parse(x.data).ticket === ticket);
  if (!l) return fail('Not found.', 404);
  const name = random(18);
  const kind = (await db.prepare('SELECT kind FROM sheets WHERE id = ?').bind(id).first<{ kind: string }>())?.kind;
  const bad = await takeSound(request, files, `chain/${id}/${name}`, SOUND, !!SHEETS[kind ?? '']?.picture);
  if (bad) return fail(bad, 400);
  const { ticket: _, sound: old, ...data } = JSON.parse(l.data) as Data;
  await db.prepare('UPDATE sheet_lines SET data = ?, at = ? WHERE sheet = ? AND n = ?').bind(JSON.stringify({ ...data, sound: name }), now, id, l.n).run();
  if (old) await files.delete(`chain/${id}/${String(old)}`);
  return json({ ok: true });
}

/** Each minute: asks who is not home yet, once the time they gave has passed. */
export async function homeTick(db: D1Database, env: PushEnv, now: number) {
  const late = (await db.prepare('SELECT id, title FROM sheets WHERE due IS NOT NULL AND due <= ? LIMIT 20').bind(now).all<{ id: string; title: string }>()).results;
  for (const s of late) {
    await db.prepare('UPDATE sheets SET due = NULL WHERE id = ?').bind(s.id).run();
    const lines = (await db.prepare('SELECT n, data, key, at, user FROM sheet_lines WHERE sheet = ?').bind(s.id).all<Line>()).results.map((l) => ({ user: l.user, ...(JSON.parse(l.data) as { name: string; home?: string; watch?: string }) }));
    const out = lines.filter((l) => !l.home && !l.watch);
    if (!out.length) continue;
    const say = (to: typeof lines, body: string, plain: string) => {
      const users = to.map((l) => l.user).filter((x): x is string => !!x);
      return users.length ? notify(db, env, users, 'groups', { title: s.title, body, plain, open: `riders/home#${s.id}`, tag: `home-${s.id}` }, now) : null;
    };
    await say(out, 'Did you make it home? Tap to tell them.', 'Did you make it home? Tap to tell them.');
    await say(lines.filter((l) => !out.includes(l)), `Not home yet: ${out.map((l) => l.name).join(', ')}. Give them a call.`, 'Someone has not said they are home. Give them a call.');
  }
}

/** Erases sheets when their time has come, and recordings whose sheet is gone. */
export async function tidySheets(db: D1Database, now: number, files?: MediaFiles) {
  const old = 'SELECT id FROM sheets WHERE COALESCE(gone, ends + 2592000000) < ?';
  await db.batch([db.prepare(`DELETE FROM sheet_lines WHERE sheet IN (${old})`).bind(now), db.prepare('DELETE FROM sheets WHERE COALESCE(gone, ends + 2592000000) < ?').bind(now)]);
  if (!files) return;
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const got = await files.list({ prefix: 'chain/', cursor, limit: 500 });
    for (const o of got.objects) {
      if (o.uploaded.getTime() > now - 3_600_000) continue;
      const [, sheet, name] = o.key.split('/');
      if (!(await db.prepare('SELECT 1 AS x FROM sheet_lines WHERE sheet = ? AND data LIKE ?').bind(sheet, `%"sound":"${name}"%`).first())) await files.delete(o.key);
    }
    if (!got.truncated) return;
    cursor = got.cursor;
  }
}
