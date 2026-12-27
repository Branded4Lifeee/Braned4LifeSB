// The rooms: the app's one-file copy is up to date, every page has a place in
// Explore, and a story recorded far away reaches only the family it is for.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
// @ts-expect-error A plain script, without types.
import { OUT, stamp } from '../scripts/rooms.mjs';
import { easter, season } from '../src/rooms/easter';
import { artPath } from '../src/rooms/host';
import { ROOM_PAGES, WINGS } from '../src/rooms/list';
import { talesApi, tidyTales, WAITS } from '../worker/tales';
import { fakeD1 } from './d1';

describe('the rooms', () => {
  it('the app has the newest build (else: npm run rooms)', () => {
    expect(/<!--([0-9a-f]{16})-->/.exec(readFileSync(OUT, 'utf8'))?.[1]).toBe(stamp());
  });
  it('the app copy asks the internet for nothing', () => {
    const page = readFileSync(OUT, 'utf8');
    expect(page).not.toMatch(/<(script|link|img)[^>]+(src|href)="https?:/);
    expect(page).not.toMatch(/\bfetch\(/);
  });
  it('every page is in its wing once, and has its own component', () => {
    expect(ROOM_PAGES.length).toBe(219);
    const placed = Object.entries(WINGS).flatMap(([wing, w]) => w.groups.flatMap(([, keys]) => keys.map((k) => `${wing}/${k}`)));
    expect(placed.sort()).toEqual(ROOM_PAGES.map((p) => `${p.wing}/${p.key}`).sort());
    const there = readdirSync('src/rooms/pages').map((n) => n.slice(0, -7).toLowerCase());
    for (const p of ROOM_PAGES) {
      expect(there).toContain(p.key);
      expect(existsSync(`../assets/rooms/page-${p.key}.js`), p.key).toBe(true);
    }
  });
  it('a large engraving is asked for only where there is one', () => {
    for (let n = 1; n <= 93; n++) if (artPath(n, true).includes('hero')) expect(existsSync(`../assets/${artPath(n, true)}`), String(n)).toBe(true);
  });
  it('knows Easter, and which door is open', () => {
    expect([2024, 2025, 2026, 2027].map((y) => easter(y).toDateString())).toEqual(['Sun Mar 31 2024', 'Sun Apr 20 2025', 'Sun Apr 05 2026', 'Sun Mar 28 2027']);
    expect(season(new Date(2026, 11, 3))).toEqual({ kind: 'advent', day: 3 });
    expect(season(new Date(2026, 11, 29))?.day).toBe(25);
    expect(season(new Date(2026, 2, 29, 9))).toEqual({ kind: 'easter', day: 1 });
    expect(season(new Date(2026, 3, 5, 9))?.day).toBe(8);
    expect(season(new Date(2026, 6, 1))).toBeNull();
  });
});

describe('Grandma reads tonight', () => {
  const files = () => {
    const m = new Map<string, { bytes: Uint8Array; type?: string }>();
    return {
      put: async (k: string, v: ArrayBuffer, o?: { httpMetadata?: { contentType?: string } }) => void m.set(k, { bytes: new Uint8Array(v), type: o?.httpMetadata?.contentType }),
      get: async (k: string) => (m.has(k) ? { body: new Response(m.get(k)!.bytes as BodyInit).body, size: m.get(k)!.bytes.length, httpMetadata: { contentType: m.get(k)!.type } } : null),
      delete: async (keys: string | string[]) => void [keys].flat().forEach((k) => m.delete(k)),
      list: async ({ prefix }: { prefix: string }) => ({ objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }),
    };
  };
  const env = () => ({ DB: fakeD1(), FILES: files() }) as any;
  const call = async (e: any, method: string, path: string, body?: unknown, now?: number) => {
    const raw = body instanceof Uint8Array;
    const r = await talesApi(new Request(`https://branded4life.net/StudyBible/api/tales${path}`, { method, headers: { 'x-b4l': '1' }, body: body === undefined ? undefined : raw ? (body as any) : JSON.stringify(body) }), path.split('?')[0], e, now);
    return { status: r.status, type: r.headers.get('content-type'), bytes: r.headers.get('content-type')?.startsWith('audio') ? new Uint8Array(await r.arrayBuffer()) : null, data: r.headers.get('content-type')?.includes('json') ? await r.json() as any : null };
  };
  const sound = Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4);

  it('goes from the relative to the parent, and is then gone', async () => {
    const e = env();
    const { data: link } = await call(e, 'POST', '', { child: 'Ada', story: '07' });
    expect((await call(e, 'GET', `/${link.id}`)).data).toMatchObject({ child: 'Ada', story: '07' });
    expect((await call(e, 'POST', `/${link.id}?by=Grandma&story=07`, sound)).status).toBe(200);
    // The one with only the link can neither see nor fetch what was recorded.
    expect((await call(e, 'GET', `/${link.id}/tapes`)).status).toBe(404);
    expect((await call(e, 'GET', `/${link.id}/tapes?own=${'a'.repeat(24)}`)).status).toBe(404);
    const { data } = await call(e, 'GET', `/${link.id}/tapes?own=${link.own}`);
    expect(data.tapes).toMatchObject([{ by: 'Grandma', story: '07' }]);
    const got = await call(e, 'GET', `/${link.id}/${data.tapes[0].n}?own=${link.own}`);
    expect(got.type).toBe('audio/webm');
    expect([...got.bytes!]).toEqual([...sound]);
    await call(e, 'DELETE', `/${link.id}/${data.tapes[0].n}?own=${link.own}`);
    expect((await call(e, 'GET', `/${link.id}/tapes?own=${link.own}`)).data.tapes).toEqual([]);
    expect((await e.FILES.list({ prefix: 'tales/' })).objects).toEqual([]);
  });
  it('takes only recordings, and forgets all of it after its time', async () => {
    const e = env();
    const { data: link } = await call(e, 'POST', '', { child: 'Ada' });
    expect((await call(e, 'POST', `/${link.id}?story=01`, new TextEncoder().encode('<html>no sound</html>'))).status).toBe(400);
    expect((await call(e, 'POST', `/${link.id}?story=01`, sound)).status).toBe(200);
    const later = Date.now() + WAITS + 1000;
    expect((await call(e, 'GET', `/${link.id}`, undefined, later)).status).toBe(404);
    await tidyTales(e.DB, e.FILES, later);
    expect((await e.FILES.list({ prefix: 'tales/' })).objects).toEqual([]);
    expect((await call(e, 'POST', '', {})).status).toBe(400);
  });
});
