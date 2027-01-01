// Optional accounts (notes/ACCOUNTS_DESIGN.md). An account is a name, the
// ways in (passkeys, an email address for sign-in codes, Google and other
// sites, see oauth.ts) and, when the reader
// keeps them there, their notes: one copy in the R2 bucket under
// notes/<account>/, in the backup format, so every device where they sign in
// has the same. Everything on the site works without an account.
//
// Sign-in sets one cookie on the site (HttpOnly, only sent to /StudyBible/api/).
// The Android app asks for the token in the answer instead and sends it as
// `Authorization: Bearer`. Only the SHA-256 of a token is kept.

import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type { RegistrationResponseJSON, AuthenticationResponseJSON } from '@simplewebauthn/server';
import { mailReady, sendCode, type MailEnv } from './email';
import { APP_CERTS } from './app-cert';
import { serveCopy, deleteAll, type Env as FilesEnv } from './sync';
import { forgetUser, exportUser, type MemoryFiles } from './siege/memory';
import { forgetMessages, exportMessages, tidyMessages } from './messages';
import { forgetOpen, exportOpen, tidyOpen } from './open';
import { forgetThings, exportThings } from './things';
import { exportCoins } from './coins';
import { forgetPush } from './push';
import { forgetVault } from './vault';
import { oauth, waysIn, type OAuthEnv } from './oauth';

/** The little of D1 used here (the tests run it on SQLite). */
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
}
export interface D1Database {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown>;
}

export interface Env extends MailEnv, OAuthEnv {
  DB?: D1Database;
  /** Where notes kept in an account are stored. */
  FILES?: FilesEnv['FILES'];
  /** SHA-256 of the Android app's signing certificate, as keytool prints it; by default worker/app-cert.ts (filled in by the Website workflow). */
  ANDROID_CERT_SHA256?: string;
}

export const ANDROID_PACKAGE = 'net.branded4life.studybible';

/** The app's passkey origin: "android:apk-key-hash:" and the certificate's SHA-256 in base64url. */
export function androidOrigin(sha256: string | undefined): string | null {
  const hex = (sha256 ?? '').replace(/[^0-9a-fA-F]/g, '');
  if (hex.length !== 64) return null;
  const bytes = Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
  return `android:apk-key-hash:${b64url(bytes)}`;
}

/**
 * /.well-known/assetlinks.json: lets the Android app open branded4life.net
 * links, and use passkeys made for branded4life.net (and the other way).
 */
export function assetLinks(cert: string | undefined = APP_CERTS[0]): Response {
  const fingerprint = (cert ?? '').toUpperCase();
  const list = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(fingerprint)
    ? [{
        relation: ['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds'],
        target: { namespace: 'android_app', package_name: ANDROID_PACKAGE, sha256_cert_fingerprints: [fingerprint] },
      }]
    : [];
  return Response.json(list, { headers: { 'cache-control': 'public, max-age=3600' } });
}

const COOKIE = 'b4l_session';
const COOKIE_PATH = '/StudyBible/api/';
/** A session that goes unused this long ends. */
const SESSION_DAYS = 90;
const DAY = 86_400_000;
export const CHALLENGE_MS = 5 * 60_000;
const MAX_BODY = 20_000;
export const COLOURS = 8;
const MAX_PASSKEYS = 10;
const MAX_SESSIONS = 20;

/** Requests per hour from one address, by action. */
export const LIMITS: Record<string, number> = { register: 10, login: 30, change: 120, email: 10, emailTo: 5, notes: 600, oauth: 30, syncPut: 600, share: 60, group: 30, chat: 240, message: 600, msgGroup: 20, msgJoin: 30, voice: 120, push: 60, live: 600, liveOpen: 400, room: 30, roomLook: 300, media: 120, call: 30, coins: 300, tale: 60, taleLook: 600, problem: 20, circle: 60, pairs: 200, said: 60, talk: 300, sheet: 20, sheetLine: 200, riding: 4000, way: 300, route: 60, places: 400, placesAll: 1500, churches: 900, churchAdd: 6, sentIn: 20, vote: 10, praying: 6, vault: 600, openPost: 60, openAmen: 300, openReport: 30, openRead: 120 };

/** Where an account's notes are kept in the R2 bucket. */
const notesAt = (user: string) => `notes/${user}/`;
const CODE_MS = 10 * 60_000;
const CODE_TRIES = 5;

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'private, no-store', ...headers } });
export const fail = (error: string, status: number) => json({ error }, status);

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const random = (n: number) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function sha256(text: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(d, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A display name as kept: trimmed, single spaces, no control characters. Null when not allowed. */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '').replace(/\s+/g, ' ').trim();
  const length = [...name].length;
  return length >= 2 && length <= 40 ? name : null;
}

export const cleanLabel = (raw: unknown) => (typeof raw === 'string' ? raw.replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 60) : '') || 'A device';

/** The passkey's site: branded4life.net for it and www, otherwise the address itself (previews). */
export function rpId(hostname: string): string {
  return hostname === 'branded4life.net' || hostname.endsWith('.branded4life.net') ? 'branded4life.net' : hostname;
}

/** One address per account, kept in lower case; null when it does not look like one. */
export function cleanEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z0-9-]{2,}$/.test(email) ? email : null;
}

export async function overLimit(db: D1Database, action: string, request: Request, now: number, about?: string): Promise<boolean> {
  const who = about ?? request.headers.get('cf-connecting-ip') ?? 'unknown';
  const key = `${action}:${(await sha256(`b4l limit ${who}`)).slice(0, 24)}`;
  const row = await db.prepare('SELECT count, reset FROM limits WHERE key = ?').bind(key).first<{ count: number; reset: number }>();
  if (!row || row.reset <= now) {
    await db.prepare('INSERT OR REPLACE INTO limits (key, count, reset) VALUES (?, 1, ?)').bind(key, now + 3_600_000).run();
    return false;
  }
  if (row.count >= (LIMITS[action] ?? 60)) return true;
  await db.prepare('UPDATE limits SET count = count + 1 WHERE key = ?').bind(key).run();
  return false;
}

const UNUSED_DAYS = 730;

/**
 * What app 1.3.0 asks each passkey for (the PRF extension's input), from when
 * passkeys carried the old locked sync. Base64url of
 * SHA-256("branded4life account sync v1").
 */
export const PRF_SALT = '9j0bqxWq19L6PkcHBVqlk9dD9ExPgd5661KxcxPgkKk';

/** Clears what has run out: challenges, limits, old sessions, and accounts unused for 2 years. */
export async function tidy(db: D1Database, now: number) {
  const gone = now - UNUSED_DAYS * DAY;
  await db.batch([
    db.prepare('DELETE FROM challenges WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM limits WHERE reset < ?').bind(now),
    db.prepare('DELETE FROM email_codes WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM oauth_states WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM oauth_pending WHERE expires < ?').bind(now),
    db.prepare('DELETE FROM siege_use WHERE day < ?').bind(new Date(now - 7 * DAY).toISOString().slice(0, 10)),
    db.prepare('DELETE FROM siege_day WHERE day < ?').bind(new Date(now - 60 * DAY).toISOString().slice(0, 10)),
    db.prepare('DELETE FROM sessions WHERE seen < ?').bind(now - SESSION_DAYS * DAY),
    db.prepare('DELETE FROM sessions WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare('DELETE FROM sync_wraps WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare('DELETE FROM passkeys WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare('DELETE FROM identities WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare('DELETE FROM siege_memory WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare('DELETE FROM siege_conv WHERE user IN (SELECT id FROM users WHERE seen < ?)').bind(gone),
    db.prepare("DELETE FROM siege_memory WHERE state = 'pending' AND made < ?").bind(now - 7 * DAY),
    db.prepare('DELETE FROM users WHERE seen < ?').bind(gone),
  ]);
  await tidyMessages(db);
  await tidyOpen(db);
}

export interface Session {
  id: string;
  user: string;
  seen: number;
}

function token(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim() || null;
  const cookie = request.headers.get('cookie') ?? '';
  const m = cookie.match(/(?:^|;\s*)b4l_session=([A-Za-z0-9_-]{20,100})/);
  return m ? m[1] : null;
}

export async function currentSession(db: D1Database, request: Request, now: number): Promise<Session | null> {
  const t = token(request);
  if (!t) return null;
  const s = await db.prepare('SELECT id, user, seen FROM sessions WHERE hash = ?').bind(await sha256(t)).first<Session>();
  if (!s) return null;
  if (s.seen < now - SESSION_DAYS * DAY) {
    await db.prepare('DELETE FROM sessions WHERE id = ?').bind(s.id).run();
    return null;
  }
  if (s.seen < now - DAY) {
    await db.batch([
      db.prepare('UPDATE sessions SET seen = ? WHERE id = ?').bind(now, s.id),
      db.prepare('UPDATE users SET seen = ? WHERE id = ?').bind(now, s.user),
    ]);
  }
  return s;
}

export const cookieHeader = (value: string, maxAge: number) =>
  `${COOKIE}=${value}; Path=${COOKIE_PATH}; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

/** Makes a session and answers with it: a cookie for the site, the token itself for the app. */
export async function signedIn(db: D1Database, request: Request, user: string, label: string, now: number, extra: Record<string, unknown> = {}): Promise<Response> {
  const t = random(32);
  const id = random(9);
  // Keep the newest sessions only, so a lost list cannot grow without end.
  const old = await db.prepare('SELECT id FROM sessions WHERE user = ? ORDER BY seen DESC LIMIT -1 OFFSET ?').bind(user, MAX_SESSIONS - 1).all<{ id: string }>();
  await db.batch([
    ...old.results.map((r) => db.prepare('DELETE FROM sessions WHERE id = ?').bind(r.id)),
    db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').bind(id, await sha256(t), user, label, now, now),
    db.prepare('UPDATE users SET seen = ? WHERE id = ?').bind(now, user),
  ]);
  const app = request.headers.get('x-b4l-client') === 'app';
  return json({ ...(await me(db, user, id)), ...extra, ...(app ? { token: t } : {}) }, 200, app ? {} : { 'set-cookie': cookieHeader(t, SESSION_DAYS * 86_400) });
}

export async function me(db: D1Database, user: string, sessionId: string) {
  const u = await db.prepare('SELECT id, name, colour, created, email FROM users WHERE id = ?').bind(user).first<{ id: string; name: string; colour: number; created: number; email: string | null }>();
  const keys = await db.prepare('SELECT id, label, created, used FROM passkeys WHERE user = ? ORDER BY created').bind(user).all<{ id: string; label: string; created: number; used: number }>();
  const sessions = await db.prepare('SELECT id, label, created, seen FROM sessions WHERE user = ? ORDER BY seen DESC').bind(user).all<{ id: string; label: string; created: number; seen: number }>();
  const linked = await db.prepare('SELECT COUNT(*) AS n FROM sync_wraps WHERE user = ?').bind(user).first<{ n: number }>();
  const others = await db.prepare('SELECT provider, subject, email, created, used FROM identities WHERE user = ? ORDER BY created').bind(user).all<{ provider: string; subject: string; email: string | null; created: number; used: number }>();
  return {
    account: u,
    /** Only for app 1.3.0, which still carries the old locked sync. */
    syncLinked: (linked?.n ?? 0) > 0,
    passkeys: keys.results,
    /** Other sites (Google, Facebook, Apple) that sign in to this account. */
    identities: others.results,
    sessions: sessions.results.map((s) => ({ ...s, current: s.id === sessionId })),
  };
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const v = JSON.parse(text || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

async function takeChallenge(db: D1Database, id: unknown, kind: string, now: number) {
  if (typeof id !== 'string' || id.length > 40) return null;
  const c = await db.prepare('SELECT challenge, kind, user, name, expires FROM challenges WHERE id = ?').bind(id).first<{ challenge: string; kind: string; user: string | null; name: string | null; expires: number }>();
  // Used once, whatever happens next.
  await db.prepare('DELETE FROM challenges WHERE id = ? OR expires < ?').bind(id, now).run();
  return c && c.kind === kind && c.expires > now ? c : null;
}

/** Answers /StudyBible/api/account…; [rest] is the path after "account". */
export async function account(request: Request, rest: string, env: Env, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Accounts are not ready yet.', 503);
  const url = new URL(request.url);
  const parts = rest.split('/').filter(Boolean);
  const method = request.method;
  const rp = rpId(url.hostname);
  const app = androidOrigin(env.ANDROID_CERT_SHA256 ?? APP_CERTS[0]);
  const origin = app ? [url.origin, app] : url.origin;

  // Anything that changes something must carry this header. Other sites cannot
  // add it without the browser asking first, and this API allows no other site.
  // (Apple sends the reader back with a form POST, guarded by its state instead.)
  const returning = parts[0] === 'oauth' && parts[2] === 'callback';
  if (method !== 'GET' && !returning && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);

  const session = await currentSession(db, request, now);

  // Sign up, or add a passkey to the account you are signed in to.
  if (parts[0] === 'register' && parts[1] === 'options' && method === 'POST') {
    if (await overLimit(db, 'register', request, now)) return fail('Too many tries. Wait an hour and try again.', 429);
    const body = await readBody(request);
    if (!body) return fail('That did not work. Try again.', 400);
    let userName: string;
    let userId: string;
    let exclude: { id: string }[] = [];
    if (session) {
      const count = await db.prepare('SELECT COUNT(*) AS n FROM passkeys WHERE user = ?').bind(session.user).first<{ n: number }>();
      if ((count?.n ?? 0) >= MAX_PASSKEYS) return fail('This account has as many passkeys as it can have.', 400);
      const u = await db.prepare('SELECT name FROM users WHERE id = ?').bind(session.user).first<{ name: string }>();
      userName = u?.name ?? 'Reader';
      userId = session.user;
      exclude = (await db.prepare('SELECT id FROM passkeys WHERE user = ?').bind(session.user).all<{ id: string }>()).results;
    } else {
      const name = cleanName(body.name);
      if (!name) return fail('Choose a name of 2 to 40 letters.', 400);
      if (body.adult !== true) return fail('Accounts are for people aged 13 and over.', 400);
      userName = name;
      userId = random(12);
    }
    const options = await generateRegistrationOptions({
      rpName: 'Branded 4 Life',
      rpID: rp,
      userName,
      userID: new TextEncoder().encode(userId),
      attestationType: 'none',
      excludeCredentials: exclude,
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
    const id = random(12);
    await db
      .prepare('INSERT INTO challenges (id, challenge, kind, user, name, expires) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(id, options.challenge, 'register', userId, session ? null : userName, now + CHALLENGE_MS)
      .run();
    return json({ id, options });
  }

  if (parts[0] === 'register' && parts[1] === 'verify' && method === 'POST') {
    const body = await readBody(request);
    if (!body) return fail('That did not work. Try again.', 400);
    const c = await takeChallenge(db, body.id, 'register', now);
    if (!c?.user) return fail('That took too long. Try again.', 400);
    if (!session && !c.name) return fail('Sign in again first.', 401);
    if (session && c.user !== session.user) return fail('Sign in again first.', 401);
    let result;
    try {
      result = await verifyRegistrationResponse({
        response: body.response as RegistrationResponseJSON,
        expectedChallenge: c.challenge,
        expectedOrigin: origin,
        expectedRPID: rp,
        requireUserVerification: false,
      });
    } catch {
      return fail('The passkey could not be checked. Try again.', 400);
    }
    if (!result.verified) return fail('The passkey could not be checked. Try again.', 400);
    const cred = result.registrationInfo.credential;
    if (await db.prepare('SELECT 1 FROM passkeys WHERE id = ?').bind(cred.id).first()) return fail('That passkey is already in use.', 409);
    const label = cleanLabel(body.label);
    const add = db
      .prepare('INSERT INTO passkeys (id, user, public_key, counter, transports, label, created, used) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(cred.id, c.user, b64url(cred.publicKey), cred.counter, JSON.stringify(cred.transports ?? []), label, now, now);
    if (session) {
      await add.run();
      return json(await me(db, session.user, session.id));
    }
    await db.batch([
      db.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, ?, ?, ?)').bind(c.user, c.name, crypto.getRandomValues(new Uint8Array(1))[0] % COLOURS, now, now),
      add,
    ]);
    return signedIn(db, request, c.user, label, now);
  }

  if (parts[0] === 'login' && parts[1] === 'options' && method === 'POST') {
    if (await overLimit(db, 'login', request, now)) return fail('Too many tries. Wait an hour and try again.', 429);
    await tidy(db, now);
    const options = await generateAuthenticationOptions({ rpID: rp, userVerification: 'preferred' });
    const id = random(12);
    await db.prepare('INSERT INTO challenges (id, challenge, kind, expires) VALUES (?, ?, ?, ?)').bind(id, options.challenge, 'login', now + CHALLENGE_MS).run();
    return json({ id, options });
  }

  if (parts[0] === 'login' && parts[1] === 'verify' && method === 'POST') {
    const body = await readBody(request);
    if (!body) return fail('That did not work. Try again.', 400);
    const c = await takeChallenge(db, body.id, 'login', now);
    if (!c) return fail('That took too long. Try again.', 400);
    const response = body.response as AuthenticationResponseJSON;
    const credId = typeof response?.id === 'string' ? response.id : '';
    const key = await db.prepare('SELECT id, user, public_key, counter, transports FROM passkeys WHERE id = ?').bind(credId).first<{ id: string; user: string; public_key: string; counter: number; transports: string }>();
    if (!key) return fail('This passkey is not linked to an account here. It may have been removed.', 404);
    let result;
    try {
      result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: c.challenge,
        expectedOrigin: origin,
        expectedRPID: rp,
        credential: { id: key.id, publicKey: fromB64url(key.public_key), counter: key.counter, transports: JSON.parse(key.transports) },
        requireUserVerification: false,
      });
    } catch {
      return fail('The passkey could not be checked. Try again.', 400);
    }
    if (!result.verified) return fail('The passkey could not be checked. Try again.', 400);
    await db.prepare('UPDATE passkeys SET counter = ?, used = ? WHERE id = ?').bind(result.authenticationInfo.newCounter, now, key.id).run();
    return signedIn(db, request, key.user, cleanLabel(body.label), now);
  }

  // Email codes: sign in or sign up with a 6-digit code, or add an address to
  // the account you are signed in to.
  if (parts[0] === 'email' && parts.length === 1 && method === 'GET') return json({ ready: mailReady(env) });

  if (parts[0] === 'email' && parts[1] === 'start' && method === 'POST') {
    if (!mailReady(env)) return fail('Email codes are not ready yet. Use a passkey for now.', 503);
    const body = await readBody(request);
    const email = cleanEmail(body?.email);
    if (!body || !email) return fail('Type a whole email address, such as name@example.com.', 400);
    if ((await overLimit(db, 'email', request, now)) || (await overLimit(db, 'emailTo', request, now, email))) {
      return fail('Too many codes. Wait an hour and try again.', 429);
    }
    await tidy(db, now);
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
    const id = random(12);
    await db
      .prepare('INSERT INTO email_codes (id, email, hash, user, tries, expires) VALUES (?, ?, ?, ?, 0, ?)')
      .bind(id, email, await sha256(`b4l email ${id} ${code}`), session?.user ?? null, now + CODE_MS)
      .run();
    if (!(await sendCode(env, email, code, body.lang))) {
      await db.prepare('DELETE FROM email_codes WHERE id = ?').bind(id).run();
      return fail('The email could not be sent. Check the address and try again.', 502);
    }
    return json({ id });
  }

  if (parts[0] === 'email' && parts[1] === 'verify' && method === 'POST') {
    const body = await readBody(request);
    if (!body || typeof body.id !== 'string' || body.id.length > 40) return fail('That did not work. Try again.', 400);
    const c = await db.prepare('SELECT id, email, hash, user, tries, expires FROM email_codes WHERE id = ?').bind(body.id).first<{ id: string; email: string; hash: string; user: string | null; tries: number; expires: number }>();
    if (!c || c.expires < now) return fail('That code has run out. Ask for a new one.', 400);
    const typed = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    if ((await sha256(`b4l email ${c.id} ${typed}`)) !== c.hash) {
      if (c.tries + 1 >= CODE_TRIES) {
        await db.prepare('DELETE FROM email_codes WHERE id = ?').bind(c.id).run();
        return fail('Too many wrong codes. Ask for a new one.', 400);
      }
      await db.prepare('UPDATE email_codes SET tries = tries + 1 WHERE id = ?').bind(c.id).run();
      return fail('That code is not right. Check it and try again.', 400);
    }
    const used = db.prepare('DELETE FROM email_codes WHERE id = ?').bind(c.id);
    const owner = await db.prepare('SELECT id FROM users WHERE email = ?').bind(c.email).first<{ id: string }>();
    if (c.user) {
      // Adding an address to the account that asked for the code.
      if (!session || session.user !== c.user) return fail('Sign in again first.', 401);
      await used.run();
      if (owner && owner.id !== c.user) return fail('That email is already used by another account.', 409);
      await db.prepare('UPDATE users SET email = ? WHERE id = ?').bind(c.email, c.user).run();
      return json(await me(db, session.user, session.id));
    }
    if (owner) {
      await used.run();
      return signedIn(db, request, owner.id, cleanLabel(body.label), now);
    }
    // No account with this address yet: the same code makes one, once a name is chosen.
    if (body.name === undefined) return json({ needName: true });
    const name = cleanName(body.name);
    if (!name) return fail('Choose a name of 2 to 40 letters.', 400);
    if (body.adult !== true) return fail('Accounts are for people aged 13 and over.', 400);
    const user = random(12);
    await db.batch([
      used,
      db.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, ?, ?, ?, ?)').bind(user, name, crypto.getRandomValues(new Uint8Array(1))[0] % COLOURS, now, now, c.email),
    ]);
    return signedIn(db, request, user, cleanLabel(body.label), now);
  }

  if (parts[0] === 'oauth') return oauth(request, parts, env, db, session, now);

  // Everything below needs a signed-in session.
  if (!session) return fail('Not signed in.', 401);

  if (parts.length === 0 && method === 'GET') return json(await me(db, session.user, session.id));

  if (parts.length === 0 && method === 'PATCH') {
    if (await overLimit(db, 'change', request, now)) return fail('Too many changes. Wait an hour and try again.', 429);
    const body = await readBody(request);
    if (!body) return fail('That did not work. Try again.', 400);
    if (body.name !== undefined) {
      const name = cleanName(body.name);
      if (!name) return fail('Choose a name of 2 to 40 letters.', 400);
      await db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, session.user).run();
    }
    if (body.colour !== undefined) {
      if (!Number.isInteger(body.colour) || (body.colour as number) < 0 || (body.colour as number) >= COLOURS) return fail('That did not work. Try again.', 400);
      await db.prepare('UPDATE users SET colour = ? WHERE id = ?').bind(body.colour, session.user).run();
    }
    return json(await me(db, session.user, session.id));
  }

  if (parts[0] === 'logout' && method === 'POST') {
    await db.prepare('DELETE FROM sessions WHERE id = ?').bind(session.id).run();
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
  }

  if (parts[0] === 'sessions' && parts[1] && method === 'DELETE') {
    await db.prepare('DELETE FROM sessions WHERE id = ? AND user = ?').bind(parts[1], session.user).run();
    const headers: Record<string, string> = parts[1] === session.id ? { 'set-cookie': cookieHeader('', 0) } : {};
    return json(await me(db, session.user, session.id), 200, headers);
  }

  if (parts[0] === 'email' && parts.length === 1 && method === 'DELETE') {
    if ((await waysIn(db, session.user)) <= 1) return fail('This is the only way into your account, so it cannot be removed. Add a passkey first, or delete the account.', 400);
    await db.prepare('UPDATE users SET email = NULL WHERE id = ?').bind(session.user).run();
    return json(await me(db, session.user, session.id));
  }

  if (parts[0] === 'passkeys' && parts[1] && method === 'DELETE') {
    const id = decodeURIComponent(parts[1]);
    const own = await db.prepare('SELECT 1 FROM passkeys WHERE id = ? AND user = ?').bind(id, session.user).first();
    if (own && (await waysIn(db, session.user)) <= 1) return fail('This is the only way into your account, so it cannot be removed. Delete the account instead.', 400);
    await db.batch([
      db.prepare('DELETE FROM sync_wraps WHERE passkey = ? AND user = ?').bind(id, session.user),
      db.prepare('DELETE FROM passkeys WHERE id = ? AND user = ?').bind(id, session.user),
    ]);
    return json(await me(db, session.user, session.id));
  }

  if (parts[0] === 'identities' && parts.length === 3 && method === 'DELETE') {
    const [provider, subject] = [decodeURIComponent(parts[1]), decodeURIComponent(parts[2])];
    const own = await db.prepare('SELECT 1 FROM identities WHERE provider = ? AND subject = ? AND user = ?').bind(provider, subject, session.user).first();
    if (own && (await waysIn(db, session.user)) <= 1) return fail('This is the only way into your account, so it cannot be removed. Delete the account instead.', 400);
    await db.prepare('DELETE FROM identities WHERE provider = ? AND subject = ? AND user = ?').bind(provider, subject, session.user).run();
    return json(await me(db, session.user, session.id));
  }

  // Sync carried by the account: locked copies of the sync code, one per passkey.
  if (parts[0] === 'sync' && parts.length === 1) {
    if (method === 'GET') {
      const rows = await db.prepare('SELECT passkey, locked, code_check AS "check" FROM sync_wraps WHERE user = ?').bind(session.user).all<{ passkey: string; locked: string; check: string }>();
      return json({ wraps: rows.results });
    }
    if (method === 'PUT') {
      const body = await readBody(request);
      const passkey = body?.passkey, locked = body?.locked, check = body?.check;
      if (typeof passkey !== 'string' || typeof locked !== 'string' || typeof check !== 'string' || !/^[A-Za-z0-9_-]{20,400}$/.test(locked) || !/^[0-9a-f]{16,64}$/.test(check)) return fail('That did not work. Try again.', 400);
      const own = await db.prepare('SELECT 1 FROM passkeys WHERE id = ? AND user = ?').bind(passkey, session.user).first();
      if (!own) return fail('That passkey is not part of this account.', 400);
      await db.batch([
        // A different code replaces the old one everywhere: one account, one sync.
        db.prepare('DELETE FROM sync_wraps WHERE user = ? AND code_check != ?').bind(session.user, check),
        db.prepare('INSERT OR REPLACE INTO sync_wraps (passkey, user, locked, code_check, changed) VALUES (?, ?, ?, ?, ?)').bind(passkey, session.user, locked, check, now),
      ]);
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      await db.prepare('DELETE FROM sync_wraps WHERE user = ?').bind(session.user).run();
      return json({ ok: true });
    }
  }

  // Notes kept in the account: the device sends its backup, gzipped, and
  // fetches what other devices sent (same rules as sync with a code).
  if (parts[0] === 'notes' && parts.length <= 3) {
    if (!env.FILES) return fail('Accounts are not ready yet.', 503);
    if (parts.length === 1 && method === 'DELETE') {
      await deleteAll({ FILES: env.FILES }, notesAt(session.user));
      return json({ ok: true });
    }
    if (method === 'PUT' && (await overLimit(db, 'notes', request, now, session.user))) return fail('Too many changes. Wait an hour and try again.', 429);
    const meta = { customMetadata: { user: session.user }, httpMetadata: { contentType: 'application/gzip' } };
    return serveCopy(request, { FILES: env.FILES }, notesAt(session.user), parts[1], parts[2], (b) => b.length >= 18 && b[0] === 0x1f && b[1] === 0x8b, meta);
  }

  if (parts[0] === 'export' && method === 'GET') {
    const data = await me(db, session.user, session.id);
    const kept = env.FILES ? await env.FILES.get(`${notesAt(session.user)}now`) : null;
    let notes: unknown = 'No notes are kept in this account. Notes on your devices are in your backup file.';
    if (kept) {
      try {
        const text = await new Response(new Blob([await kept.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
        notes = JSON.parse(text);
      } catch {
        notes = 'Your notes could not be read for this file. Save a backup file from Settings instead.';
      }
    }
    const siege = await exportUser(db, env.FILES as unknown as MemoryFiles | undefined, session.user).catch(() => null);
    const messages = await Promise.all([exportMessages(db, session.user), exportOpen(db, session.user)]).then((all) => all.flat(), () => null);
    return json(
      { what: 'Your Branded 4 Life account', made: new Date(now).toISOString(), ...data, notes, siege, messages, together: await exportThings(db, session.user).catch(() => null), coins: await exportCoins(db, session.user).catch(() => null) },
      200,
      { 'content-disposition': 'attachment; filename="branded-4-life-account.json"' },
    );
  }

  if (parts.length === 0 && method === 'DELETE') {
    const body = await readBody(request);
    if (body?.confirm !== 'delete') return fail('That did not work. Try again.', 400);
    if (env.FILES) await deleteAll({ FILES: env.FILES }, notesAt(session.user));
    if (env.FILES) await forgetVault(env.FILES, session.user);
    await forgetUser(db, env.FILES as unknown as MemoryFiles | undefined, session.user);
    await forgetMessages(db, session.user);
    await forgetOpen(db, session.user);
    await forgetThings(db, session.user);
    await forgetPush(db, session.user);
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM sync_wraps WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM passkeys WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM identities WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM oauth_pending WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM oauth_states WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM challenges WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM email_codes WHERE user = ?').bind(session.user),
      db.prepare('DELETE FROM users WHERE id = ?').bind(session.user),
    ]);
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader('', 0) });
  }

  return fail('Not found', 404);
}
