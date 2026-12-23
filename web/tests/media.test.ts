// Photos, GIFs, videos, link previews and calls in messages.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { messagesApi } from '../worker/messages';
import { sha256 } from '../worker/account';
import { firstLink, safeUrl, readPage, looksLike, linkPreview, tidyMedia } from '../worker/media';
import { callText, endCall, iceServers } from '../worker/calls';

const NOW = 1_800_000_000_000;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
const GIF = new Uint8Array([...'GIF89a'].map((c) => c.charCodeAt(0)).concat([1, 2, 3, 4]));

function files() {
  const m = new Map<string, { bytes: Uint8Array; type?: string; uploaded: Date }>();
  return {
    m,
    put: async (k: string, v: ArrayBuffer, o?: { httpMetadata?: { contentType?: string } }) => void m.set(k, { bytes: new Uint8Array(v), type: o?.httpMetadata?.contentType, uploaded: new Date(0) }),
    head: async (k: string) => (m.has(k) ? { size: m.get(k)!.bytes.length, httpMetadata: { contentType: m.get(k)!.type } } : null),
    get: async (k: string, o?: { range?: { offset: number; length?: number } }) => {
      const f = m.get(k);
      if (!f) return null;
      const bytes = o?.range ? f.bytes.slice(o.range.offset, o.range.offset + (o.range.length ?? f.bytes.length)) : f.bytes;
      return { body: new Response(bytes as BodyInit).body, size: f.bytes.length, httpMetadata: { contentType: f.type } };
    },
    delete: async (k: string | string[]) => void [k].flat().forEach((x) => m.delete(x)),
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, uploaded: m.get(key)!.uploaded })), truncated: false }),
  };
}

async function setup() {
  const db = fakeD1();
  const store = files();
  const tokens: Record<string, string> = {};
  for (const name of ['Ann', 'Ben', 'Cal']) {
    const id = `user${name.toLowerCase()}0000`;
    tokens[name] = `token-${name.toLowerCase()}-${'x'.repeat(24)}`;
    db.raw.prepare('INSERT INTO users (id, name, colour, created, seen) VALUES (?, ?, 1, ?, ?)').run(id, name, NOW, NOW);
    db.raw.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').run(`s${name}`, await sha256(tokens[name]), id, 'Phone', NOW, NOW);
  }
  const rang: unknown[] = [];
  const env = { DB: db as never, FILES: store as never };
  let clock = NOW;
  const call = async (who: string, method: string, path = '', body?: BodyInit | object, headers: Record<string, string> = {}) => {
    const h: Record<string, string> = { authorization: `Bearer ${tokens[who]}`, ...headers };
    const raw = body === undefined ? undefined : body instanceof Uint8Array || typeof body === 'string' ? (body as BodyInit) : JSON.stringify(body);
    const r = await messagesApi(new Request(`https://x/StudyBible/api/messages${path}`, { method, headers: h, body: raw }), path.split('?')[0], env, clock++, (p) => void p.catch(() => {}));
    return r;
  };
  const json = async (who: string, method: string, path = '', body?: BodyInit | object, headers: Record<string, string> = {}) => {
    const r = await call(who, method, path, body, headers);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: r.status, data: (await r.json().catch(() => null)) as any };
  };
  const made = await json('Ann', 'POST', '/groups', { title: 'Youth' });
  await json('Ben', 'POST', `/join/${made.data.invite}`);
  return { db, store, call, json, gid: made.data.convo.id as string, rang };
}

describe('photos, GIFs and videos', () => {
  it('sends a photo with words, and gives it only to members', async () => {
    const { json, call, gid, store } = await setup();
    const sent = await json('Ann', 'POST', `/c/${gid}/media?w=800&h=600&text=${encodeURIComponent('Our study')}`, JPEG, { 'content-type': 'image/jpeg' });
    expect(sent.status).toBe(201);
    expect(sent.data.message.media).toEqual({ kind: 'image', w: 800, h: 600 });
    expect(sent.data.message.text).toBe('📷 Photo: Our study');
    expect([...store.m.keys()][0]).toMatch(new RegExp(`^media/${gid}/`));
    const n = sent.data.message.n;
    const got = await call('Ben', 'GET', `/c/${gid}/m/${n}/media`);
    expect(got.status).toBe(200);
    expect(got.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await got.arrayBuffer())).toEqual(JPEG);
    expect((await call('Cal', 'GET', `/c/${gid}/m/${n}/media`)).status).toBe(404);
    const opened = await json('Ben', 'GET', `/c/${gid}`);
    expect(opened.data.messages[0].media.kind).toBe('image');
    // The list shows what it is.
    expect((await json('Ben', 'GET')).data.convos[0].last.text).toBe('📷 Photo: Our study');
  });

  it('plays a video from any point', async () => {
    const { json, call, gid } = await setup();
    const mp4 = new Uint8Array(100).map((_, i) => i);
    mp4.set([0, 0, 0, 24, ...[...'ftyp'].map((c) => c.charCodeAt(0))]);
    const n = (await json('Ann', 'POST', `/c/${gid}/media`, mp4, { 'content-type': 'video/mp4' })).data.message.n;
    const part = await call('Ben', 'GET', `/c/${gid}/m/${n}/media`, undefined, { range: 'bytes=10-19' });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 10-19/100');
    expect([...new Uint8Array(await part.arrayBuffer())]).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);
  });

  it('refuses what is not a picture or video, or says it is something else', async () => {
    const { json, gid } = await setup();
    expect((await json('Ann', 'POST', `/c/${gid}/media`, JPEG, { 'content-type': 'text/html' })).status).toBe(400);
    expect((await json('Ann', 'POST', `/c/${gid}/media`, GIF, { 'content-type': 'image/jpeg' })).status).toBe(400);
    const gif = await json('Ann', 'POST', `/c/${gid}/media`, GIF, { 'content-type': 'image/gif' });
    expect(gif.data.message.media.kind).toBe('gif');
    expect(gif.data.message.text).toBe('GIF');
  });

  it('takes the file away with the message, and tidies what is left', async () => {
    const { json, gid, store, db } = await setup();
    const n = (await json('Ann', 'POST', `/c/${gid}/media`, JPEG, { 'content-type': 'image/jpeg' })).data.message.n;
    expect(store.m.size).toBe(1);
    await json('Ann', 'DELETE', `/c/${gid}/m/${n}`);
    expect(store.m.size).toBe(0);
    store.m.set('media/x/orphan', { bytes: JPEG, uploaded: new Date(0) });
    await tidyMedia(db as never, store as never, NOW);
    expect(store.m.size).toBe(0);
  });

  it('checks the first bytes', () => {
    expect(looksLike(JPEG, 'image/jpeg')).toBe(true);
    expect(looksLike(JPEG, 'image/png')).toBe(false);
    expect(looksLike(GIF, 'image/gif')).toBe(true);
  });
});

describe('links', () => {
  it('finds the first web address', () => {
    expect(firstLink('Read this https://example.com/a?b=1. Good')).toBe('https://example.com/a?b=1');
    expect(firstLink('see www.bible.com/john')).toBe('https://www.bible.com/john');
    expect(firstLink('no link here')).toBeNull();
  });

  it('never calls inside a network', () => {
    expect(safeUrl('http://localhost/x')).toBeNull();
    expect(safeUrl('http://127.0.0.1/x')).toBeNull();
    expect(safeUrl('http://[::1]/x')).toBeNull();
    expect(safeUrl('http://intranet/x')).toBeNull();
    expect(safeUrl('https://a.b:8443/x')).toBeNull();
    expect(safeUrl('ftp://example.com')).toBeNull();
    expect(safeUrl('https://example.com/x')).toBe('https://example.com/x');
  });

  it('reads a page’s title, words and picture', () => {
    const html = `<html><head><title>Fallback</title>
      <meta property="og:title" content="John 3 &amp; you">
      <meta name="description" content="Born again">
      <meta property="og:image" content="/pic.jpg">
      <meta property="og:site_name" content="Bible Hub"></head>`;
    expect(readPage(html, 'https://example.com/page')).toEqual({ title: 'John 3 & you', about: 'Born again', site: 'Bible Hub', image: 'https://example.com/pic.jpg' });
    expect(readPage('<title>Just a title</title>', 'https://www.x.org/')).toEqual({ title: 'Just a title', about: '', site: 'x.org', image: null });
    expect(readPage('<p>nothing</p>', 'https://x.org/')).toBeNull();
  });

  it('looks a link up, and gives nothing for what is not a page', async () => {
    const page = async () => new Response('<meta property="og:title" content="Hello"></head>', { headers: { 'content-type': 'text/html' } });
    expect(await linkPreview('https://example.com', page as never)).toMatchObject({ url: 'https://example.com', title: 'Hello' });
    const pdf = async () => new Response('%PDF', { headers: { 'content-type': 'application/pdf' } });
    expect(await linkPreview('https://example.com/a.pdf', pdf as never)).toBeNull();
    const down = async () => {
      throw new Error('offline');
    };
    expect(await linkPreview('https://example.com', down as never)).toBeNull();
  });
});

describe('calls', () => {
  it('rings the others, not the caller, and only while it goes on', async () => {
    const { json, gid } = await setup();
    const started = await json('Ann', 'POST', `/c/${gid}/call`, { video: true });
    expect(started.status).toBe(201);
    expect(started.data.call).toMatchObject({ video: true, mine: true });
    const ben = await json('Ben', 'GET', '/unread');
    expect(ben.data.calls).toEqual([expect.objectContaining({ convo: gid, title: 'Youth', group: true, video: true, from: expect.objectContaining({ name: 'Ann' }) })]);
    expect((await json('Ann', 'GET', '/unread')).data.calls).toEqual([]);
    expect((await json('Cal', 'GET', '/unread')).data.calls).toEqual([]);
    // Joining finds the same call.
    expect((await json('Ben', 'POST', `/c/${gid}/call`, { video: false })).data.call).toMatchObject({ video: true, mine: false });
  });

  it('writes the call into the conversation when it ends', async () => {
    const { json, db, gid } = await setup();
    await json('Ann', 'POST', `/c/${gid}/call`, { video: false });
    await endCall(db as never, gid, NOW + 60_000);
    const msgs = (await json('Ben', 'GET', `/c/${gid}`)).data.messages;
    expect(msgs.at(-1)).toMatchObject({ text: '📞 Missed voice call', call: { video: false, seconds: null, missed: true } });
    expect((await json('Ben', 'GET', '/unread')).data.calls).toEqual([]);
    await json('Ann', 'POST', `/c/${gid}/call`, { video: true });
    db.raw.prepare('UPDATE calls SET answered = ?').run(NOW + 100_000);
    await endCall(db as never, gid, NOW + 100_000 + 192_000);
    expect((await json('Ben', 'GET', `/c/${gid}`)).data.messages.at(-1).text).toBe('📞 Video call · 3:12');
  });

  it('blocks calls as it blocks messages', async () => {
    const { json, db } = await setup();
    const code = (await json('Ben', 'GET', '/me')).data.code;
    const dm = (await json('Ann', 'POST', '/direct', { code })).data.convo.id;
    await json('Ben', 'PUT', '/blocked/useranna0000'.replace('useranna', 'userann'));
    expect((await json('Ann', 'POST', `/c/${dm}/call`, {})).status).toBe(403);
    expect(db.raw.prepare('SELECT count(*) AS n FROM calls').get()).toEqual({ n: 0 });
  });

  it('says calls in words, and gives STUN without TURN keys', async () => {
    expect(callText(false, null)).toBe('📞 Missed voice call');
    expect(callText(true, 65)).toBe('📞 Video call · 1:05');
    expect((await iceServers({}))[0].urls).toContain('stun:stun.cloudflare.com:3478');
    const turn = async () => Response.json({ iceServers: { urls: ['turn:turn.cloudflare.com:3478'], username: 'u', credential: 'c' } });
    expect(await iceServers({ CALLS_TURN_KEY_ID: 'k', CALLS_TURN_TOKEN: 't' }, turn as never)).toEqual([{ urls: ['turn:turn.cloudflare.com:3478'], username: 'u', credential: 'c' }]);
  });
});
