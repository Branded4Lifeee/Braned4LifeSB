// Sign in with Google: the code flow with PKCE, state and nonce, joining the
// right account, the app's hand-off, and keeping one way in.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash, createHmac } from 'node:crypto';
import { account, type Env } from '../worker/account';
import { fakeD1 } from './d1';

const ORIGIN = 'https://branded4life.net';
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

function setup(env: Partial<Env> = { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'secret' }) {
  const DB = fakeD1();
  const full = { DB, ...env } as unknown as Env;
  let now = Date.UTC(2026, 11, 15);
  let cookie = '';
  let google = { sub: 'g-1', email: 'ruth@example.com', email_verified: true, name: 'Ruth Moab' };
  let tokenAsked: URLSearchParams | null = null;
  let nonce = '';
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    expect(String(input)).toBe('https://oauth2.googleapis.com/token');
    tokenAsked = new URLSearchParams(String(init?.body));
    if (tokenAsked.get('code') !== 'good') return Response.json({ error: 'invalid_grant' }, { status: 400 });
    const claims = { iss: 'https://accounts.google.com', aud: 'cid', exp: Math.floor(now / 1000) + 600, nonce, ...google };
    return Response.json({ id_token: `${b64({ alg: 'RS256' })}.${b64(claims)}.sig` });
  });
  const raw = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    account(
      new Request(`${ORIGIN}/StudyBible/api/account${path}`, {
        method,
        headers: { 'x-b4l': '1', 'cf-connecting-ip': '1.2.3.4', ...(cookie ? { cookie } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      path.split('?')[0],
      full,
      now,
    );
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await raw(method, path, body, headers);
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: r.status, body: (await r.json()) as any, r };
  };
  /** Starts at the site, then comes back from Google with [code]. */
  async function viaGoogle(code = 'good', start: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
    const s = await call('POST', '/oauth/google/start', { label: 'Chrome on Android', ...start }, headers);
    expect(s.status).toBe(200);
    const to = new URL(s.body.url);
    nonce = to.searchParams.get('nonce')!;
    const back = await raw('GET', `/oauth/google/callback?state=${to.searchParams.get('state')}&code=${code}`);
    const set = back.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { to, back };
  }
  return {
    DB, call, raw, viaGoogle,
    setGoogle: (g: Partial<typeof google>) => (google = { ...google, ...g }),
    tokenAsked: () => tokenAsked!,
    signOutLocally: () => (cookie = ''),
    later: (ms: number) => (now += ms),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('sign in with Google', () => {
  it('says which sites are ready', async () => {
    expect((await setup().call('GET', '/oauth')).body.providers).toEqual(['google']);
    const off = setup({});
    expect((await off.call('GET', '/oauth')).body.providers).toEqual([]);
    expect((await off.call('POST', '/oauth/google/start', {})).status).toBe(503);
  });

  it('sends the reader to Google with PKCE, state and nonce', async () => {
    const s = setup();
    const { to } = await s.viaGoogle();
    expect(to.origin + to.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(to.searchParams.get('client_id')).toBe('cid');
    expect(to.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/StudyBible/api/account/oauth/google/callback`);
    expect(to.searchParams.get('code_challenge_method')).toBe('S256');
    const verifier = s.tokenAsked().get('code_verifier')!;
    expect(to.searchParams.get('code_challenge')).toBe(createHash('sha256').update(verifier).digest('base64url'));
    expect(s.tokenAsked().get('client_secret')).toBe('secret');
  });

  it('asks a new reader for a name and the age tick, then signs in', async () => {
    const s = setup();
    const { back } = await s.viaGoogle();
    const hash = new URL(back.headers.get('location')!).hash;
    expect(hash).toMatch(/^#finish=/);
    const id = hash.slice('#finish='.length);
    expect((await s.call('POST', '/oauth/finish', { code: id })).body).toEqual({ needName: true, name: 'Ruth Moab' });
    expect((await s.call('POST', '/oauth/finish', { code: id, name: 'Ruth' })).status).toBe(400);
    const made = await s.call('POST', '/oauth/finish', { code: id, name: 'Ruth', adult: true, label: 'Chrome on Android' });
    expect(made.status).toBe(200);
    expect(made.body.account.email).toBe('ruth@example.com');
    expect(made.body.identities).toMatchObject([{ provider: 'google', subject: 'g-1', email: 'ruth@example.com' }]);
    // Used once.
    expect((await s.call('POST', '/oauth/finish', { code: id, name: 'Ruth', adult: true })).status).toBe(400);
    // Next time Google signs straight in, with a cookie.
    s.signOutLocally();
    const again = await s.viaGoogle();
    expect(new URL(again.back.headers.get('location')!).hash).toBe('#signedin');
    expect(again.back.headers.get('set-cookie')).toContain('HttpOnly');
    expect((await s.call('GET', '')).body.account.name).toBe('Ruth');
  });

  it('joins an account only by an email Google has checked', async () => {
    const s = setup();
    s.DB.raw.prepare("INSERT INTO users (id, name, colour, created, seen, email) VALUES ('u1', 'Ruth', 0, 0, 0, 'ruth@example.com')").run();
    s.setGoogle({ email_verified: false });
    expect(new URL((await s.viaGoogle()).back.headers.get('location')!).hash).toMatch(/^#finish=/);
    s.setGoogle({ email_verified: true });
    expect(new URL((await s.viaGoogle()).back.headers.get('location')!).hash).toBe('#signedin');
    expect((await s.call('GET', '')).body.account.id).toBe('u1');
  });

  it('turns away a wrong code, a reused state, a wrong nonce and a cancel', async () => {
    const s = setup();
    expect(new URL((await s.viaGoogle('bad')).back.headers.get('location')!).hash).toBe('#signin=failed');
    const st = await s.call('POST', '/oauth/google/start', {});
    const state = new URL(st.body.url).searchParams.get('state');
    expect((await s.raw('GET', `/oauth/google/callback?state=${state}&error=access_denied`)).headers.get('location')).toContain('#signin=cancelled');
    expect((await s.raw('GET', `/oauth/google/callback?state=${state}&code=good`)).headers.get('location')).toContain('#signin=expired');
    const st2 = await s.call('POST', '/oauth/google/start', {});
    const state2 = new URL(st2.body.url).searchParams.get('state');
    // The nonce in the token is not this one.
    expect((await s.raw('GET', `/oauth/google/callback?state=${state2}&code=good`)).headers.get('location')).toContain('#signin=failed');
  });

  it('adds Google to a signed-in account, once, and keeps one way in', async () => {
    const s = setup();
    s.DB.raw.prepare("INSERT INTO users (id, name, colour, created, seen, email) VALUES ('u1', 'Ruth', 0, 0, 0, 'other@example.com')").run();
    s.DB.raw.prepare("INSERT INTO users (id, name, colour, created, seen) VALUES ('u2', 'Naomi', 0, 0, 0)").run();
    s.DB.raw.prepare("INSERT INTO sessions (id, hash, user, label, created, seen) VALUES ('s1', ?, 'u1', 'Phone', ?, ?)").run(createHash('sha256').update('t'.repeat(40)).digest('hex'), Date.UTC(2026, 11, 15), Date.UTC(2026, 11, 15));
    const signedIn = { cookie: `b4l_session=${'t'.repeat(40)}` };
    const { back } = await s.viaGoogle('good', { link: true }, signedIn);
    expect(new URL(back.headers.get('location')!).hash).toBe('#linked=google');
    let me = await s.call('GET', '', undefined, signedIn);
    expect(me.body.identities).toHaveLength(1);
    // Removing the email leaves Google; removing Google then is refused.
    expect((await s.call('DELETE', '/email', undefined, signedIn)).status).toBe(200);
    expect((await s.call('DELETE', '/identities/google/g-1', undefined, signedIn)).status).toBe(400);
    // The same Google account cannot be added to another account.
    s.DB.raw.prepare("INSERT INTO sessions (id, hash, user, label, created, seen) VALUES ('s2', ?, 'u2', 'Phone', ?, ?)").run(createHash('sha256').update('u'.repeat(40)).digest('hex'), Date.UTC(2026, 11, 15), Date.UTC(2026, 11, 15));
    const other = await s.viaGoogle('good', { link: true }, { cookie: `b4l_session=${'u'.repeat(40)}` });
    expect(new URL(other.back.headers.get('location')!).hash).toBe('#signin=taken');
    // Deleting the account removes it.
    await s.call('DELETE', '', { confirm: 'delete' }, signedIn);
    expect((s.DB.raw.prepare('SELECT COUNT(*) AS n FROM identities').get() as { n: number }).n).toBe(0);
  });

  it('hands the app a one-time code only its own secret can use', async () => {
    const s = setup();
    const secret = 'a'.repeat(43);
    const challenge = createHash('sha256').update(secret).digest('hex');
    const app = { 'x-b4l-client': 'app' };
    expect((await s.call('POST', '/oauth/google/start', {}, app)).status).toBe(400);
    const { back } = await s.viaGoogle('good', { challenge }, app);
    const page = await back.text();
    const code = page.match(/code=([A-Za-z0-9_-]+)/)![1];
    expect(page).toContain('intent://signin?code=');
    expect(page).toContain('scheme=b4l;package=io.github.ghostkrampus.gecko_bible');
    expect((await s.call('POST', '/oauth/app', { code, verifier: 'b'.repeat(43) }, app)).status).toBe(400);
    expect((await s.call('POST', '/oauth/app', { code, verifier: secret }, app)).body).toEqual({ needName: true, name: 'Ruth Moab' });
    const made = await s.call('POST', '/oauth/app', { code, verifier: secret, name: 'Ruth', adult: true, label: 'Android app' }, app);
    expect(made.body.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(made.r.headers.get('set-cookie')).toBeNull();
  });
});

describe('sign in with Facebook', () => {
  it('trades the code with PKCE and proof, and never joins an account by email alone', async () => {
    const DB = fakeD1();
    DB.raw.prepare("INSERT INTO users (id, name, colour, created, seen, email) VALUES ('u1', 'Ruth', 0, 0, 0, 'ruth@example.com')").run();
    const env = { DB, FACEBOOK_APP_ID: 'fid', FACEBOOK_APP_SECRET: 'fsecret' } as unknown as Env;
    const now = Date.UTC(2026, 11, 15);
    const asked: URL[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const u = new URL(String(input));
      asked.push(u);
      if (u.pathname === '/v26.0/oauth/access_token') {
        return u.searchParams.get('code') === 'good' ? Response.json({ access_token: 'tok' }) : Response.json({ error: {} }, { status: 400 });
      }
      if (u.pathname === '/v26.0/me') return Response.json({ id: 'fb-1', name: 'Ruth Moab', email: 'ruth@example.com' });
      throw new Error(`unexpected ${u}`);
    });
    const req = (method: string, path: string, body?: unknown) =>
      account(new Request(`${ORIGIN}/StudyBible/api/account${path}`, { method, headers: { 'x-b4l': '1' }, body: body === undefined ? undefined : JSON.stringify(body) }), path.split('?')[0], env, now);
    expect(((await (await req('GET', '/oauth')).json()) as any).providers).toEqual(['facebook']);
    const start = (await (await req('POST', '/oauth/facebook/start', {})).json()) as { url: string };
    const to = new URL(start.url);
    expect(to.origin + to.pathname).toBe('https://www.facebook.com/v26.0/dialog/oauth');
    expect(to.searchParams.get('scope')).toBe('public_profile,email');
    const back = await req('GET', `/oauth/facebook/callback?state=${to.searchParams.get('state')}&code=good`);
    // The same email as Ruth's account, but Facebook does not say it checked it: a new account is offered.
    expect(new URL(back.headers.get('location')!).hash).toMatch(/^#finish=/);
    const verifier = asked[0].searchParams.get('code_verifier')!;
    expect(to.searchParams.get('code_challenge')).toBe(createHash('sha256').update(verifier).digest('base64url'));
    expect(asked[1].searchParams.get('appsecret_proof')).toBe(createHmac('sha256', 'fsecret').update('tok').digest('hex'));
  });
});

describe('sign in with Apple', () => {
  it('signs its own secret, takes the form Apple posts back, and the name from the first time', async () => {
    const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const pkcs8 = Buffer.from(await crypto.subtle.exportKey('pkcs8', keys.privateKey)).toString('base64');
    const pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----`;
    const DB = fakeD1();
    const env = { DB, APPLE_SERVICES_ID: 'net.branded4life.signin', APPLE_TEAM_ID: 'TEAM123', APPLE_KEY_ID: 'KEY123', APPLE_PRIVATE_KEY: pem } as unknown as Env;
    const now = Date.UTC(2026, 11, 15);
    let nonce = '';
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('https://appleid.apple.com/auth/token');
      const form = new URLSearchParams(String(init?.body));
      const [h, c, sig] = form.get('client_secret')!.split('.');
      const head = JSON.parse(Buffer.from(h, 'base64url').toString());
      const claims = JSON.parse(Buffer.from(c, 'base64url').toString());
      expect(head).toEqual({ alg: 'ES256', kid: 'KEY123' });
      expect(claims).toMatchObject({ iss: 'TEAM123', aud: 'https://appleid.apple.com', sub: 'net.branded4life.signin' });
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, keys.publicKey, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${h}.${c}`));
      if (!ok) return Response.json({ error: 'invalid_client' }, { status: 400 });
      const id = { iss: 'https://appleid.apple.com', aud: 'net.branded4life.signin', exp: Math.floor(now / 1000) + 600, nonce, sub: 'apple-1', email: 'x1@privaterelay.appleid.com', email_verified: 'true' };
      return Response.json({ id_token: `${b64({ alg: 'RS256' })}.${b64(id)}.sig` });
    });
    const req = (method: string, path: string, body?: BodyInit, headers: Record<string, string> = { 'x-b4l': '1' }) =>
      account(new Request(`${ORIGIN}/StudyBible/api/account${path}`, { method, headers, body }), path, env, now);
    const start = (await (await req('POST', '/oauth/apple/start', '{}')).json()) as { url: string };
    const to = new URL(start.url);
    expect(to.searchParams.get('response_mode')).toBe('form_post');
    nonce = to.searchParams.get('nonce')!;
    // Apple posts the form back from its own site: no x-b4l header.
    const form = new URLSearchParams({ state: to.searchParams.get('state')!, code: 'c', user: JSON.stringify({ name: { firstName: 'Ruth', lastName: 'Moab' } }) });
    const back = await req('POST', '/oauth/apple/callback', form.toString(), { 'content-type': 'application/x-www-form-urlencoded' });
    const hash = new URL(back.headers.get('location')!).hash;
    expect(hash).toMatch(/^#finish=/);
    const finish = await req('POST', '/oauth/finish', JSON.stringify({ code: hash.slice(8) }));
    expect(await finish.json()).toEqual({ needName: true, name: 'Ruth Moab' });
  });
});
