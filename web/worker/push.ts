// Notifications, under /StudyBible/api/push (notes/LIVE.md).
//
// Browsers: web push, with each message locked for that browser (RFC 8291) and
// signed with a key the server makes for itself the first time (RFC 8292).
// The Android app: Firebase Cloud Messaging, once FIREBASE_SERVICE_ACCOUNT is
// set. What goes through Firebase never carries the words of a message.
import { isAdmin, type AccessEnv } from './siege/access';
import { currentSession, fail, json, overLimit, random, readBody, type D1Database } from './account';

export interface PushEnv {
  DB?: D1Database;
  FIREBASE_SERVICE_ACCOUNT?: string;
}

export type Topic = 'messages' | 'groups' | 'nudges' | 'hour' | 'admin';
export interface Note {
  title: string;
  body: string;
  /** Said instead of [body] where another company passes the note on. */
  plain?: string;
  /** Opened by a tap: a path under /StudyBible/. */
  open: string;
  /** Notes with the same tag replace each other. */
  tag: string;
  /** Takes the note with this tag away (a call that was answered or ended); phones only. */
  stop?: boolean;
}
interface Device {
  id: string;
  kind: 'web' | 'fcm';
  address: string;
  p256dh: string | null;
  auth: string | null;
}

/** Cloudflare allows 50 calls out for each request on the free plan; the rest are queued. */
const AT_ONCE = 30;
const MOST_DEVICES = 10;
const DAY = 86_400_000;

const enc = new TextEncoder();
const b64 = (b: Uint8Array<ArrayBuffer>) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts: Uint8Array<ArrayBuffer>[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
};
const EC = { name: 'ECDSA', namedCurve: 'P-256' } as const;

/** Only the push services browsers really use, so the server cannot be sent to call anything else. */
export function pushHost(address: string): boolean {
  let u: URL;
  try {
    u = new URL(address);
  } catch {
    return false;
  }
  const h = u.hostname;
  return (
    u.protocol === 'https:' && !u.port && !u.username &&
    (h === 'fcm.googleapis.com' || h === 'updates.push.services.mozilla.com' || h.endsWith('.push.apple.com') || h.endsWith('.notify.windows.com'))
  );
}

interface Vapid {
  open: string;
  jwk: JsonWebKey;
}
/** The key that signs web push, made the first time it is wanted. */
export async function vapid(db: D1Database): Promise<Vapid> {
  const read = () => db.prepare("SELECT value FROM server_keys WHERE name = 'vapid'").first<{ value: string }>();
  const had = await read();
  if (had) return JSON.parse(had.value) as Vapid;
  const pair = (await crypto.subtle.generateKey(EC, true, ['sign', 'verify'])) as CryptoKeyPair;
  const made: Vapid = {
    open: b64(new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer)),
    jwk: (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey,
  };
  await db.prepare("INSERT OR IGNORE INTO server_keys (name, value) VALUES ('vapid', ?)").bind(JSON.stringify(made)).run();
  return JSON.parse((await read())!.value) as Vapid;
}

async function jwt(header: object, claims: object, sign: (data: Uint8Array<ArrayBuffer>) => Promise<ArrayBuffer>) {
  const body = `${b64(enc.encode(JSON.stringify(header)))}.${b64(enc.encode(JSON.stringify(claims)))}`;
  return `${body}.${b64(new Uint8Array(await sign(enc.encode(body))))}`;
}

async function hkdf(salt: Uint8Array<ArrayBuffer>, secret: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, bytes: number) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** Locks [text] for one browser: the whole body of an aes128gcm push. */
export async function lockFor(p256dh: string, auth: string, text: string): Promise<Uint8Array<ArrayBuffer>> {
  const theirs = unb64(p256dh);
  const ours = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair;
  const oursRaw = new Uint8Array((await crypto.subtle.exportKey('raw', ours.publicKey)) as ArrayBuffer);
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  // Cloudflare's types call this $public; the standard's name works at run time.
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey } as never, ours.privateKey, 256));
  const secret = await hkdf(unb64(auth), shared, join(enc.encode('WebPush: info\0'), theirs, oursRaw), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, secret, enc.encode('Content-Encoding: nonce\0'), 12);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, oursRaw.length]), oursRaw, sealed);
}

/** True when the browser took it, false when that browser is gone for good. */
async function sendWeb(db: D1Database, d: Device, note: Note, now: number): Promise<boolean> {
  const keys = await vapid(db);
  const signer = await crypto.subtle.importKey('jwk', keys.jwk, EC, false, ['sign']);
  const token = await jwt(
    { typ: 'JWT', alg: 'ES256' },
    { aud: new URL(d.address).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'mailto:help@branded4life.net' },
    (data) => crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, data),
  );
  const { title, body, open, tag } = note;
  const r = await fetch(d.address, {
    method: 'POST',
    headers: { authorization: `vapid t=${token}, k=${keys.open}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high' },
    body: await lockFor(d.p256dh!, d.auth!, JSON.stringify({ title, body, open, tag })),
  });
  return r.status !== 404 && r.status !== 410;
}

interface Account {
  project_id: string;
  client_email: string;
  private_key: string;
}
let google: { token: string; until: number } | null = null;

/** The service account key, read the forgiving way: pasted on a phone it can
 * come with real line breaks inside the private key, with quotes around it,
 * or as base64. */
function readAccount(raw: string): { account: Account | null; why: string } {
  const text = raw.trim();
  if (!text) return { account: null, why: 'not set' };
  // Real line breaks are only allowed between the fields, not inside the key.
  const keyLines = text.replace(/("private_key"\s*:\s*")([^"]*)"/, (_, start: string, key: string) => `${start}${key.replace(/\r?\n/g, '\\n')}"`);
  const tries = [text, keyLines, text.replace(/^['"]|['"]$/g, '')];
  try {
    tries.push(atob(text.replace(/\s/g, '')));
  } catch {
    /* Not base64. */
  }
  for (const t of tries) {
    let got: unknown;
    try {
      got = JSON.parse(t);
      if (typeof got === 'string') got = JSON.parse(got);
    } catch {
      continue;
    }
    if (!got || typeof got !== 'object') continue;
    const a = got as Partial<Account> & { project_info?: unknown; type?: string };
    if (a.project_info) return { account: null, why: 'it is google-services.json, not the service account key' };
    if (a.project_id && a.client_email && a.private_key) return { account: a as Account, why: '' };
    return { account: null, why: `it is missing ${['project_id', 'client_email', 'private_key'].filter((k) => !a[k as keyof Account]).join(', ')}` };
  }
  return { account: null, why: 'it is not JSON' };
}

export const firebase = (env: PushEnv): Account | null => readAccount(env.FIREBASE_SERVICE_ACCOUNT ?? '').account;
export const firebaseProblem = (env: PushEnv): string => readAccount(env.FIREBASE_SERVICE_ACCOUNT ?? '').why;

async function googleToken(a: Account, now: number): Promise<string> {
  if (google && google.until > now) return google.token;
  const der = Uint8Array.from(atob(a.private_key.replace(/-----[A-Z ]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const at = Math.floor(now / 1000);
  const assertion = await jwt(
    { alg: 'RS256', typ: 'JWT' },
    { iss: a.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: at, exp: at + 3600 },
    (data) => crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, data),
  );
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }).toString(),
  });
  if (!r.ok) throw new Error(`Google sign-in answered ${r.status}`);
  const got = (await r.json()) as { access_token: string; expires_in: number };
  google = { token: got.access_token, until: now + (got.expires_in - 120) * 1000 };
  return google.token;
}

async function sendPhone(env: PushEnv, d: Device, note: Note, now: number): Promise<boolean> {
  const a = firebase(env);
  if (!a) return true;
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await googleToken(a, now)}`, 'content-type': 'application/json' },
    // Data only: the app shows it, so it can say nothing while it is open there.
    body: JSON.stringify({ message: { token: d.address, data: { title: note.title, body: note.plain ?? note.body, open: note.open, tag: note.tag, ...(note.stop ? { stop: '1' } : {}) }, android: { priority: 'HIGH', ttl: '86400s' } } }),
  });
  return r.status !== 404;
}

async function sendTo(db: D1Database, env: PushEnv, devices: Device[], note: (d: Device) => Note, now: number) {
  await Promise.all(
    devices.map(async (d) => {
      try {
        if (d.kind === 'web' && note(d).stop) return;
        const there = d.kind === 'web' ? await sendWeb(db, d, note(d), now) : await sendPhone(env, d, note(d), now);
        if (!there) await db.prepare('DELETE FROM push_devices WHERE id = ?').bind(d.id).run();
      } catch {
        /* A push service that cannot be reached: the message is in the app anyway. */
      }
    }),
  );
}

/** Tells [users] something, on every device of theirs that wants notes of this kind. */
export async function notify(db: D1Database, env: PushEnv, users: string[], topic: Topic, note: Note, now = Date.now()) {
  const on = topic === 'hour' ? 'coalesce(p.hour, 0)' : `coalesce(p.${topic}, 1)`;
  const devices: Device[] = [];
  const unique = [...new Set(users)];
  for (let i = 0; i < unique.length; i += 80) {
    const some = unique.slice(i, i + 80);
    const rows = await db
      .prepare(`SELECT d.id, d.kind, d.address, d.p256dh, d.auth FROM push_devices d LEFT JOIN push_prefs p ON p.user = d.user WHERE d.user IN (${some.map(() => '?').join(',')}) AND ${on} = 1`)
      .bind(...some)
      .all<Device>();
    devices.push(...rows.results);
  }
  const later = devices.slice(AT_ONCE);
  for (let i = 0; i < later.length; i += 50) {
    await db.batch(later.slice(i, i + 50).map((d) => db.prepare('INSERT INTO push_queue (device, note, at) VALUES (?, ?, ?)').bind(d.id, JSON.stringify(note), now)));
  }
  await sendTo(db, env, devices.slice(0, AT_ONCE), () => note, now);
}

/** Sends the next notes waiting in the queue. Called each minute. */
export async function sendQueued(db: D1Database, env: PushEnv, now = Date.now()) {
  const rows = await db
    .prepare(`SELECT q.id AS row, q.note, d.id, d.kind, d.address, d.p256dh, d.auth FROM push_queue q JOIN push_devices d ON d.id = q.device WHERE q.at > ? ORDER BY q.id LIMIT ${AT_ONCE}`)
    .bind(now - DAY)
    .all<Device & { row: number; note: string }>();
  if (!rows.results.length) return;
  // Taken off first, so nothing is ever sent twice.
  await db.prepare('DELETE FROM push_queue WHERE id <= ?').bind(rows.results.at(-1)!.row).run();
  const notes = new Map(rows.results.map((r) => [r, JSON.parse(r.note) as Note]));
  await sendTo(db, env, rows.results, (d) => notes.get(d as never)!, now);
}

export async function forgetPush(db: D1Database, user: string) {
  await db.batch([db.prepare('DELETE FROM push_devices WHERE user = ?').bind(user), db.prepare('DELETE FROM push_prefs WHERE user = ?').bind(user)]);
}

const PREFS = ['messages', 'groups', 'nudges', 'hour', 'admin'] as const;
async function prefs(db: D1Database, user: string) {
  const p = await db.prepare('SELECT messages, groups, nudges, hour, admin FROM push_prefs WHERE user = ?').bind(user).first<Record<Topic, number>>();
  return { messages: p ? !!p.messages : true, groups: p ? !!p.groups : true, nudges: p ? !!p.nudges : true, hour: p ? !!p.hour : false, admin: p ? !!p.admin : true };
}

/** Answers /StudyBible/api/push…; [rest] is the path after "push". */
export async function pushApi(request: Request, rest: string, env: PushEnv, now = Date.now()): Promise<Response> {
  const db = env.DB;
  if (!db) return fail('Notifications are not on yet.', 503);
  const method = request.method;
  if (method !== 'GET' && !request.headers.get('authorization') && request.headers.get('x-b4l') !== '1') return fail('Not allowed.', 403);
  const session = await currentSession(db, request, now);
  if (!session) return fail('Sign in to get notifications.', 401);
  const me = session.user;
  if (rest === '' && method === 'GET') return json({ key: (await vapid(db)).open, phone: !!firebase(env), prefs: await prefs(db, me), admin: await isAdmin(db, env as AccessEnv, me) });
  if (method !== 'GET' && (await overLimit(db, 'push', request, now, me))) return fail('Too many changes. Wait an hour and try again.', 429);
  const body = await readBody(request);
  if (!body) return fail('That did not work. Try again.', 400);

  if (rest === '' && method === 'PATCH') {
    const next = { ...(await prefs(db, me)) };
    for (const k of PREFS) if (typeof body[k] === 'boolean') next[k] = body[k];
    const zone = typeof body.zone === 'number' && Math.abs(body.zone) <= 840 ? Math.round(body.zone) : 0;
    await db.prepare('INSERT OR REPLACE INTO push_prefs (user, messages, groups, nudges, hour, admin, zone) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(me, ...PREFS.map((k) => (next[k] ? 1 : 0)), zone).run();
    return json({ prefs: next });
  }
  // A test note to each of your devices, saying what each push service answered.
  if (rest === '/test' && method === 'POST') {
    const devices = (await db.prepare('SELECT id, kind, address, p256dh, auth FROM push_devices WHERE user = ? ORDER BY made DESC').bind(me).all<Device>()).results;
    const note: Note = { title: 'Branded 4 Life', body: 'Notifications work on this device.', open: 'live/notify', tag: 'test' };
    const results = await Promise.all(
      devices.map(async (d) => {
        try {
          if (d.kind === 'web') return { kind: d.kind, answer: (await sendWeb(db, d, note, now)) ? 'sent' : 'gone' };
          const a = firebase(env);
          if (!a) return { kind: d.kind, answer: `the server's Firebase key cannot be used: ${firebaseProblem(env)}` };
          const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
            method: 'POST',
            headers: { authorization: `Bearer ${await googleToken(a, now)}`, 'content-type': 'application/json' },
            body: JSON.stringify({ message: { token: d.address, data: { title: note.title, body: note.body, open: note.open, tag: note.tag }, android: { priority: 'HIGH', ttl: '600s' } } }),
          });
          return { kind: d.kind, answer: r.ok ? 'sent' : `refused ${r.status} ${(await r.text()).slice(0, 200)}` };
        } catch (e) {
          return { kind: d.kind, answer: `error ${(e as Error).message}`.slice(0, 200) };
        }
      }),
    );
    return json({ phone: !!firebase(env), results });
  }
  if (rest === '/device' && (method === 'PUT' || method === 'DELETE')) {
    const address = typeof body.address === 'string' ? body.address : '';
    if (!address || address.length > 1000) return fail('That did not work. Try again.', 400);
    if (method === 'DELETE') {
      await db.prepare('DELETE FROM push_devices WHERE address = ? AND user = ?').bind(address, me).run();
      return json({ ok: true });
    }
    const web = body.kind === 'web';
    const p256dh = typeof body.p256dh === 'string' ? body.p256dh : '';
    const auth = typeof body.auth === 'string' ? body.auth : '';
    if (web ? !pushHost(address) || !/^[\w-]{86,88}=*$/.test(p256dh) || !/^[\w-]{20,26}=*$/.test(auth) : body.kind !== 'fcm' || !/^[\w:.-]{60,}$/.test(address)) return fail('This browser cannot get notifications.', 400);
    // The same browser with another account now belongs to that account.
    await db.batch([
      db.prepare('DELETE FROM push_devices WHERE address = ?').bind(address),
      db.prepare('INSERT INTO push_devices (id, user, kind, address, p256dh, auth, made) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(random(9), me, web ? 'web' : 'fcm', address, web ? p256dh : null, web ? auth : null, now),
      db.prepare('DELETE FROM push_devices WHERE user = ? AND id NOT IN (SELECT id FROM push_devices WHERE user = ? ORDER BY made DESC LIMIT ?)').bind(me, me, MOST_DEVICES),
    ]);
    return json({ ok: true }, 201);
  }
  return fail('Not found', 404);
}
