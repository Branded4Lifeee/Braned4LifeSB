// The coin wallet, under /StudyBible/api/coins (notes/COINS.md). It belongs to
// the account. A device says what was done; what that is worth is worked out
// here, with the same rules the games use (src/games/run/rules.ts).
import { currentSession, fail, json, overLimit, readBody, type D1Database } from './account';
import { applyRun, buy, earn, fairRun, has, newPurse, type Paid, type Purse } from '../src/games/run/rules';

interface Row {
  data: string;
  rev: number;
  runner_name: string;
  shown: number;
  time_left: number;
  at: number;
}
const DAY = 86_400_000;
const HOUR = 3600;
/** Weeks begin on Monday, by universal time. */
export const weekOf = (now: number) => Math.floor((now / DAY + 3) / 7);
const HOW = ['Swift', 'Bold', 'Merry', 'Steady', 'Bright', 'Quiet', 'Brave', 'Glad', 'Golden', 'Early', 'Gentle', 'Mighty', 'Nimble', 'Faithful', 'Lively', 'Patient'];
const WHO = ['Gazelle', 'Sparrow', 'Lion', 'Dove', 'Eagle', 'Lamb', 'Hind', 'Ox', 'Raven', 'Ibex', 'Camel', 'Swallow', 'Donkey', 'Stork', 'Heron', 'Fox'];
/** Nobody's own words go on the board, so there is nothing in it to watch over. */
function madeName(): string {
  const [a, b, c, d] = crypto.getRandomValues(new Uint8Array(4));
  return `${HOW[a % HOW.length]} ${WHO[b % WHO.length]} ${10 + ((c * 256 + d) % 990)}`;
}

/**
 * Changes a purse. [change] is given the purse as it is and answers with it
 * changed, or null to leave it; it is asked again if another device was first.
 */
async function withPurse<T>(db: D1Database, user: string, now: number, change: (p: Purse, row: Row) => { purse: Purse; row?: Partial<Row>; also: T } | null): Promise<{ purse: Purse; row: Row; also: T | null }> {
  for (let tries = 0; tries < 5; tries++) {
    let row = await db.prepare('SELECT data, rev, runner_name, shown, time_left, at FROM purses WHERE user = ?').bind(user).first<Row>();
    if (!row) {
      row = { data: JSON.stringify(newPurse()), rev: 0, runner_name: madeName(), shown: 1, time_left: HOUR, at: now };
      await db.prepare('INSERT OR IGNORE INTO purses (user, data, rev, coins, runner_name, shown, time_left, at) VALUES (?, ?, 0, 0, ?, 1, ?, ?)').bind(user, row.data, row.runner_name, row.time_left, now).run();
      continue;
    }
    const purse = { ...newPurse(), ...(JSON.parse(row.data) as Purse) };
    const out = change(purse, row);
    if (!out) return { purse, row, also: null };
    const next = { ...row, ...out.row };
    const done = (await db
      .prepare('UPDATE purses SET data = ?, rev = rev + 1, coins = ?, runner_name = ?, shown = ?, time_left = ?, at = ? WHERE user = ? AND rev = ?')
      .bind(JSON.stringify(out.purse), out.purse.coins, next.runner_name, next.shown, next.time_left, next.at, user, row.rev)
      .run()) as { meta: { changes: number } };
    if (done.meta.changes) return { purse: out.purse, row: next, also: out.also };
  }
  throw new Error('The purse kept changing.');
}
const shown = (purse: Purse, row: Row) => ({ purse, name: row.runner_name, shown: !!row.shown });

export async function coinsApi(request: Request, rest: string, env: { DB?: D1Database }, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Accounts are not on this copy of the site yet.', 503);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in first.', 401);
  const { user } = session;
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  // The day where the reader is, given as minutes from universal time.
  const zone = Number(new URL(request.url).searchParams.get('zone') ?? 0);
  const day = Math.floor((now - Math.max(-840, Math.min(840, Number.isFinite(zone) ? zone : 0)) * 60_000) / DAY);

  if (rest === '' && method === 'GET') {
    const { purse, row } = await withPurse(db, user, now, () => null);
    return json(shown(purse, row));
  }
  if (rest === '/board' && method === 'GET') {
    const week = weekOf(now);
    const top = await db
      .prepare('SELECT b.steps, b.runner, p.runner_name AS name, b.user = ? AS me FROM run_board b JOIN purses p ON p.user = b.user WHERE b.game = ? AND b.week = ? AND (p.shown = 1 OR b.user = ?) ORDER BY b.steps DESC, b.at LIMIT 50')
      .bind(user, 'sea', week, user)
      .all<{ steps: number; runner: string; name: string; me: number }>();
    const mine = await db.prepare('SELECT steps FROM run_board WHERE game = ? AND week = ? AND user = ?').bind('sea', week, user).first<{ steps: number }>();
    const ahead = mine && (await db.prepare('SELECT COUNT(*) AS n FROM run_board b JOIN purses p ON p.user = b.user WHERE b.game = ? AND b.week = ? AND b.steps > ? AND p.shown = 1').bind('sea', week, mine.steps).first<{ n: number }>());
    return json({ top: top.results.map((r) => ({ ...r, me: !!r.me })), mine: mine ? { steps: mine.steps, place: (ahead?.n ?? 0) + 1 } : null, ends: ((week + 1) * 7 - 3) * DAY });
  }
  if (method !== 'POST') return fail('Not found', 404);
  if (await overLimit(db, 'coins', request, now, user)) return fail('Too many changes. Wait an hour and try again.', 429);
  const b = await readBody(request);
  if (!b) return fail('That could not be read.', 400);

  if (rest === '/runs') {
    const runs = (Array.isArray(b.runs) ? b.runs : []).slice(0, 40).map(fairRun).filter((r) => r !== null);
    const { purse, row, also } = await withPurse(db, user, now, (was, r) => {
      // Time run must have passed: it fills with the clock, up to six hours.
      let time = Math.min(6 * HOUR, r.time_left + Math.max(0, Math.floor((now - r.at) / 1000)));
      let p = was;
      let far = 0;
      const paid: Record<string, Paid> = {};
      for (const run of runs) {
        if (p.seen.includes(run.id) || run.seconds > time) continue;
        time -= run.seconds;
        const out = applyRun(p, run, day);
        p = out.purse;
        paid[run.id] = out.paid;
        far = Math.max(far, run.steps);
      }
      for (const m of (Array.isArray(b.made) ? b.made : []).slice(0, 60)) if (m && typeof m === 'object') p = earn(p, String(m.what), String(m.key), day) ?? p;
      return { purse: p, row: { time_left: time, at: now }, also: { far, paid } };
    });
    if (also?.far)
      await db
        .prepare('INSERT INTO run_board (game, week, user, steps, runner, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (game, week, user) DO UPDATE SET steps = excluded.steps, runner = excluded.runner, at = excluded.at WHERE excluded.steps > run_board.steps')
        .bind('sea', weekOf(now), user, also.far, purse.runner, now)
        .run();
    return json({ ...shown(purse, row), paid: also?.paid ?? {} });
  }
  if (rest === '/earn') {
    const { purse, row, also } = await withPurse(db, user, now, (was) => {
      const p = earn(was, String(b.what), String(b.key), day);
      return p && { purse: p, also: p.coins - was.coins };
    });
    return json({ ...shown(purse, row), got: also ?? 0 });
  }
  if (rest === '/buy') {
    const { purse, row, also } = await withPurse(db, user, now, (was) => {
      const p = buy(was, String(b.item));
      return p && { purse: p, also: true };
    });
    return also ? json(shown(purse, row)) : fail('There are not enough coins for that.', 409);
  }
  if (rest === '/runner') {
    const { purse, row, also } = await withPurse(db, user, now, (was) => (has(was, String(b.runner)) ? { purse: { ...was, runner: String(b.runner) }, also: true } : null));
    return also ? json(shown(purse, row)) : fail('That runner is not yours yet.', 409);
  }
  if (rest === '/name') {
    const { purse, row } = await withPurse(db, user, now, (was) => ({ purse: was, row: { ...(b.another ? { runner_name: madeName() } : {}), ...(typeof b.shown === 'boolean' ? { shown: b.shown ? 1 : 0 } : {}) }, also: true }));
    return json(shown(purse, row));
  }
  return fail('Not found', 404);
}
/** For the account's download of everything kept about it. */
export async function exportCoins(db: D1Database, user: string) {
  const purse = await db.prepare('SELECT data, runner_name, shown FROM purses WHERE user = ?').bind(user).first<{ data: string; runner_name: string; shown: number }>();
  const runs = await db.prepare('SELECT game, week, steps, at FROM run_board WHERE user = ?').bind(user).all();
  return { purse: purse && { ...purse, data: JSON.parse(purse.data) }, runs: runs.results };
}
