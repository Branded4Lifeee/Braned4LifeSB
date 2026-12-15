// Sign in with another site's account (Google, Facebook, Apple), as one more
// way into the same optional account
// (notes/ACCOUNTS_DESIGN.md). The standard OAuth code flow with PKCE, a state
// kept here and used once, and a nonce:
//
// 1. POST /oauth/<site>/start: the site, or the app, gets the address to send
//    the reader to. Signed in, the way in is added to that account.
// 2. GET /oauth/<site>/callback: the other site sends the reader back with a
//    code; this Worker trades it for the person's id there and email.
// 3. The website gets its session cookie straight away (or is asked for a name
//    and the age tick, for a new account). The app gets a one-time code
//    through its own link, and trades it (with the secret only it holds) at
//    POST /oauth/app for its token.
//
// An existing account is joined only by the same id at that site, or by an
// email that site says it has checked and that is already this account's.

import {
  type D1Database,
  type Env,
  type Session,
  json,
  fail,
  random,
  sha256,
  cleanName,
  cleanLabel,
  overLimit,
  signedIn,
  me,
  readBody,
  cookieHeader,
  COLOURS,
} from './account';

export interface OAuthEnv {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  FACEBOOK_APP_ID?: string;
  FACEBOOK_APP_SECRET?: string;
  /** Sign in with Apple: the Services ID, team, key id and the .p8 key's text. */
  APPLE_SERVICES_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
}

const GRAPH = 'https://graph.facebook.com/v26.0';

const STATE_MS = 10 * 60_000;
const APP = '/StudyBible/';
const ACCOUNT_PAGE = `${APP}settings/account`;
const PACKAGE = 'io.github.ghostkrampus.gecko_bible';

/** What came back from the other site about the person. */
interface Person {
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

interface Provider {
  ready(env: OAuthEnv): boolean;
  authorize(env: OAuthEnv, p: { redirect: string; state: string; challenge: string; nonce: string }): string;
  /** Trades the code for who the person is, or throws. [form] is what came back with it. */
  person(env: OAuthEnv, p: { code: string; redirect: string; verifier: string; nonce: string; now: number; form: URLSearchParams }): Promise<Person>;
}

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlText = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));

/**
 * The client secret Apple asks for: a short-lived JWT signed (ES256) with the
 * key from the Apple developer account, made fresh for each sign-in, so it
 * never runs out.
 */
export async function appleSecret(env: OAuthEnv, now: number): Promise<string> {
  const pem = (env.APPLE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const body = `${b64urlText({ alg: 'ES256', kid: env.APPLE_KEY_ID })}.${b64urlText({ iss: env.APPLE_TEAM_ID, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: env.APPLE_SERVICES_ID })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)));
  return `${body}.${b64url(sig)}`;
}

const b64urlJson = (part: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

/** S256 PKCE challenge of [verifier]. */
async function s256(verifier: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  return btoa(String.fromCharCode(...d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

class SignInFailed extends Error {}

export const PROVIDERS: Record<string, Provider> = {
  google: {
    ready: (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    authorize: (env, p) =>
      'https://accounts.google.com/o/oauth2/v2/auth?' +
      new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID!,
        redirect_uri: p.redirect,
        response_type: 'code',
        scope: 'openid email profile',
        state: p.state,
        nonce: p.nonce,
        code_challenge: p.challenge,
        code_challenge_method: 'S256',
        prompt: 'select_account',
      }),
    async person(env, p) {
      const r = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: p.code,
          client_id: env.GOOGLE_CLIENT_ID!,
          client_secret: env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: p.redirect,
          grant_type: 'authorization_code',
          code_verifier: p.verifier,
        }),
      });
      const body = (await r.json().catch(() => ({}))) as { id_token?: string };
      if (!r.ok || typeof body.id_token !== 'string') throw new SignInFailed();
      // The ID token came straight from Google over TLS, for our own client
      // secret, so its claims are checked rather than its signature (OpenID
      // Connect Core 3.1.3.7).
      let c: Record<string, unknown>;
      try {
        c = b64urlJson(body.id_token.split('.')[1]);
      } catch {
        throw new SignInFailed();
      }
      if (c.iss !== 'https://accounts.google.com' && c.iss !== 'accounts.google.com') throw new SignInFailed();
      if (c.aud !== env.GOOGLE_CLIENT_ID || c.nonce !== p.nonce) throw new SignInFailed();
      if (typeof c.exp !== 'number' || c.exp * 1000 < p.now) throw new SignInFailed();
      if (typeof c.sub !== 'string' || !c.sub) throw new SignInFailed();
      const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : null;
      return { subject: c.sub, email, emailVerified: !!email && c.email_verified === true, name: typeof c.name === 'string' ? c.name : null };
    },
  },
  facebook: {
    ready: (env) => !!(env.FACEBOOK_APP_ID && env.FACEBOOK_APP_SECRET),
    authorize: (env, p) =>
      'https://www.facebook.com/v26.0/dialog/oauth?' +
      new URLSearchParams({
        client_id: env.FACEBOOK_APP_ID!,
        redirect_uri: p.redirect,
        response_type: 'code',
        scope: 'public_profile,email',
        state: p.state,
        code_challenge: p.challenge,
        code_challenge_method: 'S256',
      }),
    async person(env, p) {
      const r = await fetch(
        `${GRAPH}/oauth/access_token?` +
          new URLSearchParams({ client_id: env.FACEBOOK_APP_ID!, client_secret: env.FACEBOOK_APP_SECRET!, redirect_uri: p.redirect, code: p.code, code_verifier: p.verifier }),
      );
      const token = (await r.json().catch(() => ({}))) as { access_token?: string };
      if (!r.ok || typeof token.access_token !== 'string') throw new SignInFailed();
      // Proves the request comes from this app's server, as Facebook asks.
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.FACEBOOK_APP_SECRET!), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const proof = Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(token.access_token))), (b) => b.toString(16).padStart(2, '0')).join('');
      const m = await fetch(`${GRAPH}/me?` + new URLSearchParams({ fields: 'id,name,email', access_token: token.access_token, appsecret_proof: proof }));
      const me = (await m.json().catch(() => ({}))) as { id?: string; name?: string; email?: string };
      if (!m.ok || typeof me.id !== 'string' || !me.id) throw new SignInFailed();
      // Facebook does not say whether it checked the email, so it never joins an account by itself.
      return { subject: me.id, email: typeof me.email === 'string' ? me.email.trim().toLowerCase() : null, emailVerified: false, name: typeof me.name === 'string' ? me.name : null };
    },
  },
  apple: {
    ready: (env) => !!(env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    // Apple sends the reader back with a form POST (and the name, the first time only).
    authorize: (env, p) =>
      'https://appleid.apple.com/auth/authorize?' +
      new URLSearchParams({
        client_id: env.APPLE_SERVICES_ID!,
        redirect_uri: p.redirect,
        response_type: 'code',
        response_mode: 'form_post',
        scope: 'name email',
        state: p.state,
        nonce: p.nonce,
      }),
    async person(env, p) {
      const r = await fetch('https://appleid.apple.com/auth/token', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: env.APPLE_SERVICES_ID!,
          client_secret: await appleSecret(env, p.now),
          code: p.code,
          grant_type: 'authorization_code',
          redirect_uri: p.redirect,
        }),
      });
      const body = (await r.json().catch(() => ({}))) as { id_token?: string };
      if (!r.ok || typeof body.id_token !== 'string') throw new SignInFailed();
      // Straight from Apple over TLS, for our own signed secret: claims are checked.
      let c: Record<string, unknown>;
      try {
        c = b64urlJson(body.id_token.split('.')[1]);
      } catch {
        throw new SignInFailed();
      }
      if (c.iss !== 'https://appleid.apple.com' || c.aud !== env.APPLE_SERVICES_ID || c.nonce !== p.nonce) throw new SignInFailed();
      if (typeof c.exp !== 'number' || c.exp * 1000 < p.now) throw new SignInFailed();
      if (typeof c.sub !== 'string' || !c.sub) throw new SignInFailed();
      const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : null;
      let name: string | null = null;
      try {
        const user = JSON.parse(p.form.get('user') ?? 'null') as { name?: { firstName?: string; lastName?: string } } | null;
        name = [user?.name?.firstName, user?.name?.lastName].filter(Boolean).join(' ') || null;
      } catch {
        name = null;
      }
      return { subject: c.sub, email, emailVerified: !!email && (c.email_verified === true || c.email_verified === 'true'), name };
    },
  },
};

/** The sites sign-in works with now. */
export const readyProviders = (env: OAuthEnv) => Object.keys(PROVIDERS).filter((k) => PROVIDERS[k].ready(env));

const redirectFor = (url: URL, provider: string) => `${url.origin}${APP}api/account/oauth/${provider}/callback`;

/** How many ways into [user] there are: passkeys, an email and other sites. */
export async function waysIn(db: D1Database, user: string): Promise<number> {
  const r = await db
    .prepare('SELECT (SELECT COUNT(*) FROM passkeys WHERE user = ?1) + (SELECT COUNT(*) FROM identities WHERE user = ?1) + (SELECT COUNT(*) FROM users WHERE id = ?1 AND email IS NOT NULL) AS n')
    .bind(user)
    .first<{ n: number }>();
  return r?.n ?? 0;
}

/** Goes back to the website's Account page, with what happened after the #. */
const back = (url: URL, hash: string, headers: Record<string, string> = {}) =>
  new Response(null, { status: 302, headers: { location: `${url.origin}${ACCOUNT_PAGE}#${hash}`, 'cache-control': 'no-store', ...headers } });

/** Hands a one-time code to the app, through its own b4l:// link. */
function toApp(query: Record<string, string>): Response {
  const q = new URLSearchParams(query).toString();
  const intent = `intent://signin?${q}#Intent;scheme=b4l;package=${PACKAGE};end`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Branded 4 Life</title>
<style>body{font:18px system-ui,sans-serif;background:#120d0a;color:#f3e9dc;display:grid;place-items:center;min-height:90vh;margin:0;text-align:center}a{display:inline-block;margin-top:16px;padding:14px 24px;border-radius:999px;background:#c8a24a;color:#120d0a;text-decoration:none;font-weight:600}</style></head>
<body><main><p>Back to the app…</p><a href="${intent.replace(/&/g, '&amp;')}">Open Branded 4 Life</a></main><script>location.href=${JSON.stringify(intent)}</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
}

/** Answers /StudyBible/api/account/oauth…; [parts] are the path parts after "account". */
export async function oauth(request: Request, parts: string[], env: Env & OAuthEnv, db: D1Database, session: Session | null, now: number): Promise<Response> {
  const url = new URL(request.url);
  const method = request.method;

  if (parts.length === 1 && method === 'GET') return json({ providers: readyProviders(env) });

  // The app collects what came back (and finishes a new account the same way).
  if ((parts[1] === 'app' || parts[1] === 'finish') && parts.length === 2 && method === 'POST') {
    const body = await readBody(request);
    if (!body || typeof body.code !== 'string' || body.code.length > 40) return fail('That did not work. Try again.', 400);
    const p = await db.prepare('SELECT * FROM oauth_pending WHERE id = ?').bind(body.code).first<Pending>();
    if (!p || p.expires < now) return fail('That took too long. Try again.', 400);
    if (p.app_challenge) {
      if (typeof body.verifier !== 'string' || (await sha256(body.verifier)) !== p.app_challenge) return fail('That did not work. Try again.', 400);
    }
    const label = cleanLabel(body.label);
    if (p.user) {
      await db.prepare('DELETE FROM oauth_pending WHERE id = ?').bind(p.id).run();
      if (p.linked) return json(await me(db, p.user, session?.user === p.user ? session.id : ''));
      return signedIn(db, request, p.user, label, now);
    }
    // A new account: it needs a name and the age tick.
    if (body.name === undefined) return json({ needName: true, name: p.name ?? '' });
    const name = cleanName(body.name);
    if (!name) return fail('Choose a name of 2 to 40 letters.', 400);
    if (body.adult !== true) return fail('Accounts are for people aged 13 and over.', 400);
    // Someone else took this way in meanwhile: sign in to that account instead.
    const taken = await db.prepare('SELECT user FROM identities WHERE provider = ? AND subject = ?').bind(p.provider, p.subject).first<{ user: string }>();
    await db.prepare('DELETE FROM oauth_pending WHERE id = ?').bind(p.id).run();
    if (taken) return signedIn(db, request, taken.user, label, now);
    const user = random(12);
    const emailFree = p.email && p.email_verified ? !(await db.prepare('SELECT 1 FROM users WHERE email = ?').bind(p.email).first()) : false;
    await db.batch([
      db.prepare('INSERT INTO users (id, name, colour, created, seen, email) VALUES (?, ?, ?, ?, ?, ?)').bind(user, name, crypto.getRandomValues(new Uint8Array(1))[0] % COLOURS, now, now, emailFree ? p.email : null),
      db.prepare('INSERT INTO identities (provider, subject, user, email, created, used) VALUES (?, ?, ?, ?, ?, ?)').bind(p.provider, p.subject, user, p.email, now, now),
    ]);
    return signedIn(db, request, user, label, now);
  }

  const provider = PROVIDERS[parts[1] ?? ''];
  if (!provider || parts.length !== 3) return fail('Not found', 404);
  const key = parts[1];

  if (parts[2] === 'start' && method === 'POST') {
    if (!provider.ready(env)) return fail('That way of signing in is not ready yet.', 503);
    if (await overLimit(db, 'oauth', request, now)) return fail('Too many tries. Wait an hour and try again.', 429);
    const body = (await readBody(request)) ?? {};
    const appChallenge = typeof body.challenge === 'string' && /^[0-9a-f]{64}$/.test(body.challenge) ? body.challenge : null;
    if (request.headers.get('x-b4l-client') === 'app' && !appChallenge) return fail('That did not work. Try again.', 400);
    const state = random(24);
    const verifier = random(48);
    const nonce = random(18);
    await db
      .prepare('INSERT INTO oauth_states (id, provider, verifier, nonce, user, app_challenge, label, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(state, key, verifier, nonce, session && body.link === true ? session.user : null, appChallenge, cleanLabel(body.label), now + STATE_MS)
      .run();
    return json({ url: provider.authorize(env, { redirect: redirectFor(url, key), state, challenge: await s256(verifier), nonce }) });
  }

  if (parts[2] === 'callback' && (method === 'GET' || method === 'POST')) {
    const q = method === 'POST' ? new URLSearchParams(await request.text()) : url.searchParams;
    const stateId = q.get('state') ?? '';
    const s = stateId.length <= 64 ? await db.prepare('SELECT * FROM oauth_states WHERE id = ?').bind(stateId).first<State>() : null;
    await db.prepare('DELETE FROM oauth_states WHERE id = ? OR expires < ?').bind(stateId, now).run();
    const app = !!s?.app_challenge;
    const failed = (why: string) => (app ? toApp({ error: why }) : back(url, `signin=${why}`));
    if (!s || s.provider !== key || s.expires < now) return failed('expired');
    const code = q.get('code');
    if (!code) return failed('cancelled');
    let who: Person;
    try {
      who = await provider.person(env, { code, redirect: redirectFor(url, key), verifier: s.verifier, nonce: s.nonce, now, form: q });
    } catch {
      return failed('failed');
    }
    const owner = await db.prepare('SELECT user FROM identities WHERE provider = ? AND subject = ?').bind(key, who.subject).first<{ user: string }>();

    let user: string | null = null;
    let linked = false;
    if (s.user) {
      // Adding this way in to the account that asked.
      if (owner && owner.user !== s.user) return failed('taken');
      if (!owner) {
        await db.prepare('INSERT INTO identities (provider, subject, user, email, created, used) VALUES (?, ?, ?, ?, ?, ?)').bind(key, who.subject, s.user, who.email, now, now).run();
      }
      user = s.user;
      linked = true;
    } else if (owner) {
      user = owner.user;
      await db.prepare('UPDATE identities SET used = ?, email = ? WHERE provider = ? AND subject = ?').bind(now, who.email, key, who.subject).run();
    } else if (who.email && who.emailVerified) {
      // The same email, checked by that site, as an account here: one account.
      const same = await db.prepare('SELECT id FROM users WHERE email = ?').bind(who.email).first<{ id: string }>();
      if (same) {
        await db.prepare('INSERT INTO identities (provider, subject, user, email, created, used) VALUES (?, ?, ?, ?, ?, ?)').bind(key, who.subject, same.id, who.email, now, now).run();
        user = same.id;
      }
    }

    if (!app && user && !linked) {
      // The website: signed in now, by the cookie on this answer.
      const r = await signedIn(db, request, user, s.label ?? 'A browser', now);
      return back(url, 'signedin', { 'set-cookie': r.headers.get('set-cookie') ?? '' });
    }
    if (!app && linked) return back(url, `linked=${key}`);

    const id = random(18);
    await db
      .prepare('INSERT INTO oauth_pending (id, provider, subject, email, email_verified, name, user, linked, app_challenge, expires) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, key, who.subject, who.email, who.emailVerified ? 1 : 0, cleanName(who.name) ?? null, user, linked ? 1 : 0, s.app_challenge, now + STATE_MS)
      .run();
    if (app) return toApp({ code: id });
    return back(url, `finish=${id}`);
  }

  return fail('Not found', 404);
}

interface State {
  id: string;
  provider: string;
  verifier: string;
  nonce: string;
  user: string | null;
  app_challenge: string | null;
  label: string | null;
  expires: number;
}

interface Pending {
  id: string;
  provider: string;
  subject: string;
  email: string | null;
  email_verified: number;
  name: string | null;
  user: string | null;
  linked: number;
  app_challenge: string | null;
  expires: number;
}
