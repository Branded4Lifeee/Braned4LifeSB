// Fair use: how many questions each person may ask a day, and how much of the
// site's free daily allowance of the AI service is left. Counted in the
// accounts database (migrations/0005_siege.sql).
import { sha256, type D1Database } from '../account';

export const LIMITS = {
  signedOut: { asks: 3, sermons: 0 },
  signedIn: { asks: 10, sermons: 3 },
};

/** Spoken questions turned into words, a day. */
export const HEARS = { signedOut: 8, signedIn: 40 };
/** Verses said from memory and checked, a day (src/rooms/ear.ts): a few seconds each, so they do not count as questions. */
export const RECITES = { signedOut: 20, signedIn: 80 };
/** Turns against Siege playing the skeptic, a day. They are small, so they do not count as questions. */
export const SPARS = { signedOut: 8, signedIn: 40 };

/** Small helps a day: an answer in another language, a picture looked at. */
export const EXTRAS = { signedOut: 6, signedIn: 30 };

/** Workers AI's free allocation is 10,000 neurons a day; Siege stops a little short of it. */
export const DAILY_NEURONS = 9_500;
/** Signed-out use stops earlier, so signed-in people keep some of the day. */
export const SIGNED_OUT_SHARE = 0.85;

export const today = (now: number) => new Date(now).toISOString().slice(0, 10);

/** When the day's counts start again: midnight UTC. */
export const resetsAt = (now: number) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

export async function whoIs(request: Request, user: string | null): Promise<string> {
  if (user) return `u:${user}`;
  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  return `ip:${(await sha256(`b4l siege ${ip}`)).slice(0, 24)}`;
}

export interface Allowance {
  asks: number;
  sermons: number;
  resets: number;
  /** A fully unlocked account: nothing runs out. */
  unlimited?: true;
}

/** What a fully unlocked account is told it has left, for apps that only know numbers. */
const PLENTY = 999;

export async function allowance(db: D1Database, who: string, signedIn: boolean, now: number, full = false): Promise<Allowance> {
  if (full) return { asks: PLENTY, sermons: PLENTY, resets: resetsAt(now), unlimited: true };
  const row = await db.prepare('SELECT asks, sermons FROM siege_use WHERE who = ? AND day = ?').bind(who, today(now)).first<{ asks: number; sermons: number }>();
  const limit = signedIn ? LIMITS.signedIn : LIMITS.signedOut;
  return { asks: Math.max(0, limit.asks - (row?.asks ?? 0)), sermons: Math.max(0, limit.sermons - (row?.sermons ?? 0)), resets: resetsAt(now) };
}

export async function count(db: D1Database, who: string, kind: 'asks' | 'sermons' | 'hears' | 'spars' | 'extras' | 'recites', now: number) {
  await db
    .prepare(`INSERT INTO siege_use (who, day, ${kind}) VALUES (?, ?, 1) ON CONFLICT (who, day) DO UPDATE SET ${kind} = ${kind} + 1`)
    .bind(who, today(now))
    .run();
}

export async function hearsToday(db: D1Database, who: string, now: number): Promise<number> {
  const row = await db.prepare('SELECT hears FROM siege_use WHERE who = ? AND day = ?').bind(who, today(now)).first<{ hears: number }>();
  return row?.hears ?? 0;
}

export async function recitesToday(db: D1Database, who: string, now: number): Promise<number> {
  const row = await db.prepare('SELECT recites FROM siege_use WHERE who = ? AND day = ?').bind(who, today(now)).first<{ recites: number }>();
  return row?.recites ?? 0;
}

export async function sparsToday(db: D1Database, who: string, now: number): Promise<number> {
  const row = await db.prepare('SELECT spars FROM siege_use WHERE who = ? AND day = ?').bind(who, today(now)).first<{ spars: number }>();
  return row?.spars ?? 0;
}

export async function extrasToday(db: D1Database, who: string, now: number): Promise<number> {
  const row = await db.prepare('SELECT extras FROM siege_use WHERE who = ? AND day = ?').bind(who, today(now)).first<{ extras: number }>();
  return row?.extras ?? 0;
}

export async function siteUsed(db: D1Database, now: number): Promise<number> {
  const row = await db.prepare('SELECT neurons FROM siege_day WHERE day = ?').bind(today(now)).first<{ neurons: number }>();
  return row?.neurons ?? 0;
}

export async function addSiteUse(db: D1Database, neurons: number, now: number) {
  await db
    .prepare('INSERT INTO siege_day (day, neurons) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET neurons = neurons + excluded.neurons')
    .bind(today(now), Math.ceil(neurons))
    .run();
}

/** Whether the site has free allowance left today for this person. Fully unlocked accounts are not stopped. */
export function siteOpen(used: number, signedIn: boolean, full = false): boolean {
  if (full) return true;
  return used < DAILY_NEURONS * (signedIn ? 1 : SIGNED_OUT_SHARE);
}
