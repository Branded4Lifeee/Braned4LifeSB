// How many listen to Radio Branded: for each hour, how many times someone
// tuned in and stayed, and how many minutes were heard. Nothing about who:
// no address, no device, no account. Read on public/admin.html.
import { currentSession, fail, json, type D1Database } from '../account';
import { isAdmin, type AccessEnv } from '../siege/access';
/** Told once when someone has stayed, and again for each few minutes they do (heard.ts). */
export type Tally = (starts: number, minutes: number) => Promise<unknown>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The station's own clock. */
const STATION = -7 * HOUR;

export const tallyIn = (db: D1Database, clock = Date.now): Tally => (starts, minutes) =>
  db
    .prepare('INSERT INTO station_hours (hour, starts, minutes) VALUES (?, ?, ?) ON CONFLICT (hour) DO UPDATE SET starts = starts + excluded.starts, minutes = minutes + excluded.minutes')
    .bind(Math.floor(clock() / HOUR), starts, minutes)
    .run();

/** The last [days] days by station time, newest first, with the busiest hour of each. */
export async function heard(db: D1Database, now = Date.now(), days = 30) {
  const first = Math.floor((now + STATION) / DAY) - days + 1;
  const { results } = await db.prepare('SELECT hour, starts, minutes FROM station_hours WHERE hour >= ? ORDER BY hour').bind((first * DAY - STATION) / HOUR).all<{ hour: number; starts: number; minutes: number }>();
  const by = new Map<number, { starts: number; minutes: number; top: number; at: number }>();
  for (const r of results) {
    const local = r.hour * HOUR + STATION;
    const day = Math.floor(local / DAY);
    const d = by.get(day) ?? { starts: 0, minutes: 0, top: 0, at: 0 };
    d.starts += r.starts;
    d.minutes += r.minutes;
    // Minutes heard in an hour, over sixty: how many were listening at once.
    if (r.minutes / 60 > d.top) Object.assign(d, { top: r.minutes / 60, at: new Date(local).getUTCHours() });
    by.set(day, d);
  }
  return Array.from({ length: days }, (_, i) => first + days - 1 - i).map((day) => {
    const d = by.get(day);
    return { day: new Date(day * DAY).toISOString().slice(0, 10), starts: d?.starts ?? 0, hours: Math.round((d?.minutes ?? 0) / 6) / 10, most: Math.ceil(d?.top ?? 0), at: d?.at ?? 0 };
  });
}

/** /StudyBible/api/station/heard, for an admin. */
export async function heardApi(request: Request, env: AccessEnv & { DB?: D1Database }, now = Date.now()): Promise<Response> {
  if (!env.DB) return fail('This is not on yet.', 503);
  const session = await currentSession(env.DB, request, now);
  if (!session || !(await isAdmin(env.DB, env, session.user))) return fail('Not allowed.', 403);
  return json({ days: await heard(env.DB, now) });
}
