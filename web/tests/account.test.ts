// Optional accounts: sign up and sign in with a passkey (a real P-256 key made
// here, signing as a phone would), sessions, names, export and delete.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { account, cleanName, cleanEmail, rpId, PRF_SALT, androidOrigin, assetLinks, type Env } from '../worker/account';
import { createHash } from 'node:crypto';
import { fakeD1 } from './d1';
import { bucket } from './bucket';

const ORIGIN = 'https://branded4life.net';
const b64url = (b: Uint8Array) => Buffer.from(b).toString('base64url');
const sha = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) (out.set(p, i), (i += p.length));
  return out;
};

// Just enough CBOR for an attestation object and a COSE key.
function cbor(v: unknown): Uint8Array {
  const head = (major: number, n: number) =>
    n < 24 ? Uint8Array.of((major << 5) | n) : n < 256 ? Uint8Array.of((major << 5) | 24, n) : Uint8Array.of((major << 5) | 25, n >> 8, n & 255);
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (typeof v === 'string') {
    const t = new TextEncoder().encode(v);
    return cat(head(3, t.length), t);
  }
  if (v instanceof Uint8Array) return cat(head(2, v.length), v);
  if (v instanceof Map) return cat(head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)]));
  throw new Error('cbor');
}

function der(raw: Uint8Array): Uint8Array {
  const int = (b: Uint8Array) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    b = b.slice(i);
    if (b[0] & 0x80) b = cat(Uint8Array.of(0), b);
    return cat(Uint8Array.of(2, b.length), b);
  };
  const body = cat(int(raw.slice(0, 32)), int(raw.slice(32)));
  return cat(Uint8Array.of(0x30, body.length), body);
}

/** A phone's passkey for one site. */
async function makePasskey(rp = 'branded4life.net') {
  const keys = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  const id = crypto.getRandomValues(new Uint8Array(16));
  const rpHash = await sha(new TextEncoder().encode(rp));
  let counter = 0;
  let userHandle = '';
  return {
    id: b64url(id),
    async create(options: { challenge: string; user: { id: string } }, origin = ORIGIN) {
      userHandle = options.user.id;
      const cose = cbor(new Map<number, unknown>([[1, 2], [3, -7], [-1, 1], [-2, new Uint8Array(Buffer.from(jwk.x!, 'base64url'))], [-3, new Uint8Array(Buffer.from(jwk.y!, 'base64url'))]]));
      const authData = cat(rpHash, Uint8Array.of(0x45), new Uint8Array(4), new Uint8Array(16), Uint8Array.of(0, id.length), id, cose);
      const clientData = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.create', challenge: options.challenge, origin }));
      const att = cbor(new Map<string, unknown>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]));
      return { id: b64url(id), rawId: b64url(id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64url(clientData), attestationObject: b64url(att), transports: ['internal'] } };
    },
    async get(options: { challenge: string }, origin = ORIGIN) {
      counter++;
      const authData = cat(rpHash, Uint8Array.of(0x05), Uint8Array.of(0, 0, 0, counter));
      const clientData = new TextEncoder().encode(JSON.stringify({ type: 'webauthn.get', challenge: options.challenge, origin }));
      const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, cat(authData, await sha(clientData))));
      return {
        id: b64url(id), rawId: b64url(id), type: 'public-key', clientExtensionResults: {},
        response: { clientDataJSON: b64url(clientData), authenticatorData: b64url(authData), signature: b64url(der(raw)), userHandle },
      };
    },
  };
}

const CERT = 'AB:'.repeat(31) + 'CD';

function setup() {
  const DB = fakeD1();
  const files = bucket();
  const env = { DB, FILES: files.files, ANDROID_CERT_SHA256: CERT } as unknown as Env;
  let now = Date.UTC(2026, 11, 12);
  let cookie = '';
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await account(
      new Request(`${ORIGIN}/StudyBible/api/account${path}`, {
        method,
        headers: { 'x-b4l': '1', 'cf-connecting-ip': '1.2.3.4', ...(cookie ? { cookie } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      path,
      env,
      now,
    );
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: r.status, body: (await r.json()) as any, set };
  };
  const raw = (method: string, path: string, body?: Uint8Array, headers: Record<string, string> = {}) =>
    account(new Request(`${ORIGIN}/StudyBible/api/account${path}`, { method, headers: { 'x-b4l': '1', 'cf-connecting-ip': '1.2.3.4', ...(cookie ? { cookie } : {}), ...headers }, body: body as BodyInit | undefined }), path, env, now);
  return { DB, env, call, raw, bucket: files.m, later: (ms: number) => (now += ms), signOutLocally: () => (cookie = ''), cookie: () => cookie };
}

async function signUp(s: ReturnType<typeof setup>, key: Awaited<ReturnType<typeof makePasskey>>, name = 'Ruth') {
  const o = await s.call('POST', '/register/options', { name, adult: true });
  expect(o.status).toBe(200);
  return s.call('POST', '/register/verify', { id: o.body.id, response: await key.create(o.body.options), label: 'Android phone' });
}

describe('names', () => {
  it('tidies names and refuses empty or long ones', () => {
    expect(cleanName('  Ruth   of  Moab ')).toBe('Ruth of Moab');
    expect(cleanName('A')).toBeNull();
    expect(cleanName('x'.repeat(41))).toBeNull();
    expect(cleanName('Na\u202eme')).toBe('Name');
    expect(cleanName(7)).toBeNull();
  });
  it('uses one passkey site for branded4life.net and www', () => {
    expect(rpId('www.branded4life.net')).toBe('branded4life.net');
    expect(rpId('branded-4-life.ghostkrampus70.workers.dev')).toBe('branded-4-life.ghostkrampus70.workers.dev');
  });
});

describe('accounts', () => {
  it('says it is not ready without a database', async () => {
    const r = await account(new Request(`${ORIGIN}/StudyBible/api/account`), '', {});
    expect(r.status).toBe(503);
  });

  it('signs up with a passkey, sets a cookie only for the API, and signs in again', async () => {
    const s = setup();
    const key = await makePasskey();
    const up = await signUp(s, key);
    expect(up.status).toBe(200);
    expect(up.body.account.name).toBe('Ruth');
    expect(up.body.token).toBeUndefined();
    expect(up.set).toMatch(/HttpOnly; Secure; SameSite=Lax/);
    expect(up.set).toContain('Path=/StudyBible/api/');
    expect((await s.call('GET', '')).body.account.name).toBe('Ruth');

    // Only the hash of the token is kept.
    const token = s.cookie().split('=')[1];
    const rows = s.DB.raw.prepare('SELECT hash FROM sessions').all() as { hash: string }[];
    expect(rows.map((r) => r.hash)).not.toContain(token);

    s.signOutLocally();
    expect((await s.call('GET', '')).status).toBe(401);
    const o = await s.call('POST', '/login/options', {});
    const back = await s.call('POST', '/login/verify', { id: o.body.id, response: await key.get(o.body.options), label: 'Chrome' });
    expect(back.status).toBe(200);
    expect(back.body.account.name).toBe('Ruth');
    expect(back.body.sessions).toHaveLength(2);
  });

  it('lets the Android app use passkeys for branded4life.net', async () => {
    const origin = androidOrigin(CERT)!;
    expect(origin).toBe(`android:apk-key-hash:${Buffer.from(CERT.replace(/:/g, ''), 'hex').toString('base64url')}`);
    expect(androidOrigin('nonsense')).toBeNull();
    const links = await assetLinks(CERT.toLowerCase()).json();
    expect(links).toEqual([{ relation: ['delegate_permission/common.handle_all_urls', 'delegate_permission/common.get_login_creds'], target: { namespace: 'android_app', package_name: 'io.github.ghostkrampus.gecko_bible', sha256_cert_fingerprints: [CERT] } }]);
    expect(await assetLinks('').json()).toEqual([]);

    const s = setup();
    const key = await makePasskey();
    const o = await s.call('POST', '/register/options', { name: 'Boaz', adult: true }, { 'x-b4l-client': 'app' });
    const r = await s.call('POST', '/register/verify', { id: o.body.id, response: await key.create(o.body.options, origin) }, { 'x-b4l-client': 'app' });
    expect(r.status).toBe(200);
    const l = await s.call('POST', '/login/options', {});
    expect((await s.call('POST', '/login/verify', { id: l.body.id, response: await key.get(l.body.options, origin) })).status).toBe(200);
    // Another app's signature is refused.
    const l2 = await s.call('POST', '/login/options', {});
    expect((await s.call('POST', '/login/verify', { id: l2.body.id, response: await key.get(l2.body.options, 'android:apk-key-hash:' + 'x'.repeat(43)) })).status).toBe(400);
  });

  it('gives the app its token in the answer instead of a cookie', async () => {
    const s = setup();
    const key = await makePasskey();
    const o = await s.call('POST', '/register/options', { name: 'Boaz', adult: true }, { 'x-b4l-client': 'app' });
    const r = await s.call('POST', '/register/verify', { id: o.body.id, response: await key.create(o.body.options) }, { 'x-b4l-client': 'app' });
    expect(r.set).toBeNull();
    expect(r.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    s.signOutLocally();
    expect((await s.call('GET', '', undefined, { authorization: `Bearer ${r.body.token}` })).body.account.name).toBe('Boaz');
  });

  it('refuses a wrong site, a reused challenge, a forged signature and a missing header', async () => {
    const s = setup();
    const key = await makePasskey();
    const o = await s.call('POST', '/register/options', { name: 'Ruth', adult: true });
    const wrong = await s.call('POST', '/register/verify', { id: o.body.id, response: await key.create(o.body.options, 'https://evil.example') });
    expect(wrong.status).toBe(400);
    // The challenge was used up by the failed try.
    expect((await s.call('POST', '/register/verify', { id: o.body.id, response: await key.create(o.body.options) })).status).toBe(400);

    await signUp(s, key);
    s.signOutLocally();
    const other = await makePasskey();
    const l = await s.call('POST', '/login/options', {});
    const forged = await other.get(l.body.options);
    forged.id = forged.rawId = key.id;
    expect((await s.call('POST', '/login/verify', { id: l.body.id, response: forged })).status).toBe(400);

    const r = await account(new Request(`${ORIGIN}/StudyBible/api/account/login/options`, { method: 'POST' }), '/login/options', s.env);
    expect(r.status).toBe(403);
  });

  it('needs a name and the age tick to sign up', async () => {
    const s = setup();
    expect((await s.call('POST', '/register/options', { name: 'R', adult: true })).status).toBe(400);
    expect((await s.call('POST', '/register/options', { name: 'Ruth' })).status).toBe(400);
  });

  it('limits sign-up tries from one address', async () => {
    const s = setup();
    for (let i = 0; i < 10; i++) expect((await s.call('POST', '/register/options', { name: 'Ruth', adult: true })).status).toBe(200);
    expect((await s.call('POST', '/register/options', { name: 'Ruth', adult: true })).status).toBe(429);
    s.later(3_600_001);
    expect((await s.call('POST', '/register/options', { name: 'Ruth', adult: true })).status).toBe(200);
  });

  it('changes the name, adds and removes passkeys, signs out other devices', async () => {
    const s = setup();
    const a = await makePasskey();
    await signUp(s, a);
    expect((await s.call('PATCH', '', { name: 'Naomi', colour: 3 })).body.account).toMatchObject({ name: 'Naomi', colour: 3 });
    expect((await s.call('PATCH', '', { colour: 9 })).status).toBe(400);
    // The only passkey cannot go.
    expect((await s.call('DELETE', `/passkeys/${a.id}`)).status).toBe(400);
    const b = await makePasskey();
    const o = await s.call('POST', '/register/options', {});
    const added = await s.call('POST', '/register/verify', { id: o.body.id, response: await b.create(o.body.options), label: 'Laptop' });
    expect(added.body.passkeys).toHaveLength(2);
    expect((await s.call('DELETE', `/passkeys/${a.id}`)).body.passkeys).toHaveLength(1);

    // Sign in on a second device, then sign it out from the first.
    const first = s.cookie();
    s.signOutLocally();
    const l = await s.call('POST', '/login/options', {});
    const second = await s.call('POST', '/login/verify', { id: l.body.id, response: await b.get(l.body.options), label: 'Tablet' });
    const tablet = second.body.sessions.find((x: any) => x.current).id;
    const secondCookie = s.cookie();
    s.signOutLocally();
    const firstCall = async (m: string, p: string) => {
      const r = await account(new Request(`${ORIGIN}/StudyBible/api/account${p}`, { method: m, headers: { 'x-b4l': '1', cookie: first } }), p, s.env);
      return r.status;
    };
    expect(await firstCall('DELETE', `/sessions/${tablet}`)).toBe(200);
    const r = await account(new Request(`${ORIGIN}/StudyBible/api/account`, { headers: { cookie: secondCookie } }), '', s.env);
    expect(r.status).toBe(401);
  });

  it('forgets sessions not used for 90 days', async () => {
    const s = setup();
    await signUp(s, await makePasskey());
    s.later(91 * 86_400_000);
    expect((await s.call('GET', '')).status).toBe(401);
  });

  it('deletes accounts not used for 2 years', async () => {
    const s = setup();
    await signUp(s, await makePasskey());
    s.signOutLocally();
    await signUp(s, await makePasskey(), 'Naomi');
    s.later(731 * 86_400_000);
    s.signOutLocally();
    await s.call('POST', '/login/options', {});
    expect((s.DB.raw.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }).n).toBe(0);
    expect((s.DB.raw.prepare('SELECT COUNT(*) AS n FROM passkeys').get() as { n: number }).n).toBe(0);
  });

  it('asks every passkey for the same sync secret', async () => {
    expect(PRF_SALT).toBe(createHash('sha256').update('branded4life account sync v1').digest('base64url'));
    const s = setup();
    expect((await s.call('POST', '/login/options', {})).body.options.extensions.prf.eval.first).toBe(PRF_SALT);
    expect((await s.call('POST', '/register/options', { name: 'Ruth', adult: true })).body.options.extensions.prf.eval.first).toBe(PRF_SALT);
  });

  it('keeps one locked sync code per passkey, for one code at a time', async () => {
    const s = setup();
    const a = await makePasskey();
    await signUp(s, a);
    expect((await s.call('GET', '')).body.syncLinked).toBe(false);
    const locked = 'L'.repeat(60);
    expect((await s.call('PUT', '/sync', { passkey: 'not-mine-at-all-xxxxx', locked, check: 'ab'.repeat(16) })).status).toBe(400);
    expect((await s.call('PUT', '/sync', { passkey: a.id, locked, check: 'ab'.repeat(16) })).status).toBe(200);
    expect((await s.call('GET', '')).body.syncLinked).toBe(true);
    // A second passkey with the same code is added beside it.
    const b = await makePasskey();
    const o = await s.call('POST', '/register/options', {});
    await s.call('POST', '/register/verify', { id: o.body.id, response: await b.create(o.body.options) });
    await s.call('PUT', '/sync', { passkey: b.id, locked: 'M'.repeat(60), check: 'ab'.repeat(16) });
    expect((await s.call('GET', '/sync')).body.wraps).toHaveLength(2);
    // A new code replaces the old one for every passkey.
    await s.call('PUT', '/sync', { passkey: b.id, locked: 'N'.repeat(60), check: 'cd'.repeat(16) });
    expect((await s.call('GET', '/sync')).body.wraps).toEqual([{ passkey: b.id, locked: 'N'.repeat(60), check: 'cd'.repeat(16) }]);
    // Removing the passkey removes its copy; turning sync off removes all.
    await s.call('PUT', '/sync', { passkey: a.id, locked, check: 'cd'.repeat(16) });
    await s.call('DELETE', `/passkeys/${b.id}`);
    expect((await s.call('GET', '/sync')).body.wraps.map((w: any) => w.passkey)).toEqual([a.id]);
    await s.call('DELETE', '/sync');
    expect((await s.call('GET', '/sync')).body.wraps).toEqual([]);
    await s.call('PUT', '/sync', { passkey: a.id, locked, check: 'cd'.repeat(16) });
    await s.call('DELETE', '', { confirm: 'delete' });
    expect((s.DB.raw.prepare('SELECT COUNT(*) AS n FROM sync_wraps').get() as { n: number }).n).toBe(0);
  });

  it('keeps notes in the account, guarded like sync, and only for that account', async () => {
    const s = setup();
    await signUp(s, await makePasskey());
    const gz = async (text: string) => new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    const one = await gz(JSON.stringify({ app: 'gecko-bible', notes: ['first'] }));
    expect((await s.raw('GET', '/notes')).status).toBe(404);
    expect((await s.raw('PUT', '/notes', new TextEncoder().encode('not gzip at all, plain'), { 'if-none-match': '*' })).status).toBe(400);
    expect((await s.raw('PUT', '/notes', one)).status).toBe(412);
    const made = await s.raw('PUT', '/notes', one, { 'if-none-match': '*' });
    expect(made.status).toBe(201);
    const etag = made.headers.get('etag')!;
    const got = await s.raw('GET', '/notes');
    expect(got.headers.get('etag')).toBe(etag);
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(one);
    // A device that joined an older copy is told to fetch again.
    expect((await s.raw('PUT', '/notes', one, { 'if-match': '"old"' })).status).toBe(412);
    expect((await s.raw('PUT', '/notes', await gz('{"notes":["second"]}'), { 'if-match': etag })).status).toBe(200);
    // Download my data has them; without the header nothing changes.
    expect((await s.call('GET', '/export')).body.notes).toEqual({ notes: ['second'] });
    expect((await s.raw('DELETE', '/notes', undefined, { 'x-b4l': '' })).status).toBe(403);
    // Another account sees none of it.
    s.signOutLocally();
    expect((await s.raw('GET', '/notes')).status).toBe(401);
    await signUp(s, await makePasskey(), 'Naomi');
    expect((await s.raw('GET', '/notes')).status).toBe(404);
    expect([...s.bucket.keys()].every((k) => !k.includes('undefined'))).toBe(true);
  });

  it('deletes the notes with the account', async () => {
    const s = setup();
    await signUp(s, await makePasskey());
    const gz = new Uint8Array(await new Response(new Blob(['{}']).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    await s.raw('PUT', '/notes', gz, { 'if-none-match': '*' });
    expect(s.bucket.size).toBe(1);
    await s.call('DELETE', '', { confirm: 'delete' });
    expect(s.bucket.size).toBe(0);
  });

  it('exports the account and deletes everything about it', async () => {
    const s = setup();
    const key = await makePasskey();
    await signUp(s, key);
    const ex = await s.call('GET', '/export');
    expect(ex.body.account.name).toBe('Ruth');
    expect(JSON.stringify(ex.body)).not.toContain('public_key');
    expect((await s.call('DELETE', '', {})).status).toBe(400);
    const del = await s.call('DELETE', '', { confirm: 'delete' });
    expect(del.status).toBe(200);
    for (const table of ['users', 'passkeys', 'sessions']) {
      expect((s.DB.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n).toBe(0);
    }
    const l = await s.call('POST', '/login/options', {});
    expect((await s.call('POST', '/login/verify', { id: l.body.id, response: await key.get(l.body.options) })).status).toBe(404);
  });
});

describe('email codes', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Catches what would go to Resend, and answers as it would. */
  function mailbox(ok = true) {
    const sent: { to: string[]; subject: string; text: string; from: string; auth: string }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      expect(url).toBe('https://api.resend.com/emails');
      sent.push({ ...JSON.parse(init.body as string), auth: (init.headers as Record<string, string>).authorization });
      return new Response('{}', { status: ok ? 200 : 422 });
    });
    const code = () => sent.at(-1)!.text.match(/(\d{3}) (\d{3})/)!.slice(1).join('');
    return { sent, code };
  }
  const withMail = (s: ReturnType<typeof setup>) => Object.assign(s.env, { EMAIL_API_KEY: 're_test' });

  it('tidies addresses and refuses what is not one', () => {
    expect(cleanEmail('  Ruth@Example.COM ')).toBe('ruth@example.com');
    expect(cleanEmail('ruth')).toBeNull();
    expect(cleanEmail('ruth@example')).toBeNull();
    expect(cleanEmail('a b@example.com')).toBeNull();
    expect(cleanEmail('<x>@example.com')).toBeNull();
    expect(cleanEmail(7)).toBeNull();
  });

  it('says it is not ready without the email key', async () => {
    const s = setup();
    expect((await s.call('GET', '/email')).body).toEqual({ ready: false });
    expect((await s.call('POST', '/email/start', { email: 'ruth@example.com' })).status).toBe(503);
    withMail(s);
    expect((await s.call('GET', '/email')).body).toEqual({ ready: true });
  });

  it('makes an account with a code, then signs in with a new one', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    const start = await s.call('POST', '/email/start', { email: 'Ruth@Example.com', lang: 'es' });
    expect(start.status).toBe(200);
    expect(mail.sent[0].to).toEqual(['ruth@example.com']);
    expect(mail.sent[0].from).toBe('Branded 4 Life <no-reply@branded4life.net>');
    expect(mail.sent[0].auth).toBe('Bearer re_test');
    expect(mail.sent[0].subject).toContain('Tu código');
    // Only a hash of the code is kept.
    const row = s.DB.prepare('SELECT hash FROM email_codes').first<{ hash: string }>();
    expect(JSON.stringify(await row)).not.toContain(mail.code());

    const first = await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code() });
    expect(first.body).toEqual({ needName: true });
    expect(s.cookie()).toBe('');
    const made = await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code(), name: 'Ruth', adult: true, label: 'Firefox' });
    expect(made.status).toBe(200);
    expect(made.body.account.name).toBe('Ruth');
    expect(made.body.account.email).toBe('ruth@example.com');
    expect(made.body.passkeys).toEqual([]);
    expect(s.cookie()).toMatch(/^b4l_session=/);
    // The code is used up.
    expect((await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code() })).status).toBe(400);

    s.signOutLocally();
    const again = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    const back = await s.call('POST', '/email/verify', { id: again.body.id, code: ` ${mail.code().slice(0, 3)} ${mail.code().slice(3)} `, label: 'Phone' });
    expect(back.status).toBe(200);
    expect(back.body.account.id).toBe(made.body.account.id);
  });

  it('gives the app its token', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    const start = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    const made = await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code(), name: 'Ruth', adult: true }, { 'x-b4l-client': 'app' });
    expect(made.body.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(made.set).toBeNull();
  });

  it('ends a code after 5 wrong tries or 10 minutes', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    const start = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    const wrong = mail.code() === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) expect((await s.call('POST', '/email/verify', { id: start.body.id, code: wrong })).body.error).toMatch(/not right/);
    expect((await s.call('POST', '/email/verify', { id: start.body.id, code: wrong })).body.error).toMatch(/Too many/);
    expect((await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code() })).body.error).toMatch(/run out/);

    const late = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    s.later(11 * 60_000);
    expect((await s.call('POST', '/email/verify', { id: late.body.id, code: mail.code(), name: 'Ruth', adult: true })).body.error).toMatch(/run out/);
  });

  it('sends at most 5 codes an hour to one address', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    for (let i = 0; i < 5; i++) expect((await s.call('POST', '/email/start', { email: 'ruth@example.com' })).status).toBe(200);
    expect((await s.call('POST', '/email/start', { email: 'ruth@example.com' })).status).toBe(429);
    expect(mail.sent).toHaveLength(5);
    s.later(61 * 60_000);
    expect((await s.call('POST', '/email/start', { email: 'ruth@example.com' })).status).toBe(200);
  });

  it('says so when the email cannot be sent', async () => {
    const s = setup();
    withMail(s);
    mailbox(false);
    const r = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    expect(r.status).toBe(502);
    expect(await s.DB.prepare('SELECT COUNT(*) AS n FROM email_codes').first()).toEqual({ n: 0 });
  });

  it('adds an address to a passkey account, and keeps one way in', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    const key = await makePasskey();
    await signUp(s, key);
    const start = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    const added = await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code() });
    expect(added.body.account.email).toBe('ruth@example.com');
    // With an address, the only passkey can go; then the address cannot.
    const removed = await s.call('DELETE', `/passkeys/${key.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.passkeys).toEqual([]);
    expect((await s.call('DELETE', '/email')).status).toBe(400);

    // Another account cannot take the same address.
    s.signOutLocally();
    await signUp(s, await makePasskey(), 'Naomi');
    const other = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    expect((await s.call('POST', '/email/verify', { id: other.body.id, code: mail.code() })).status).toBe(409);
  });

  it('forgets the address when the account is deleted', async () => {
    const s = setup();
    withMail(s);
    const mail = mailbox();
    const start = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    await s.call('POST', '/email/verify', { id: start.body.id, code: mail.code(), name: 'Ruth', adult: true });
    expect((await s.call('GET', '/export')).body.account.email).toBe('ruth@example.com');
    expect((await s.call('DELETE', '', { confirm: 'delete' })).status).toBe(200);
    expect(await s.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE email = 'ruth@example.com'").first()).toEqual({ n: 0 });
    // The address can make a new account.
    const again = await s.call('POST', '/email/start', { email: 'ruth@example.com' });
    expect((await s.call('POST', '/email/verify', { id: again.body.id, code: mail.code() })).body).toEqual({ needName: true });
  });
});
