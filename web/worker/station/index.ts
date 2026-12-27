// Radio Branded: one endless MP3 at /StudyBible/api/station/live.mp3, for this
// site, the app, cars, speakers and, one day, a transmitter; and what is on, at
// /StudyBible/api/station. The recordings and their list are in the release
// "radio-1" (tool/station/build.py).
import { DAY, FRAME, RATE, aired, dayOf, dayStart, nextOf, onAir, secondsOf, type Piece, type Station } from './clock';
import type { Tally } from './heard';

const FILES = 'https://github.com/Branded4Lifeee/Braned4LifeSB/releases/download/radio-1';
/** Recordings are fetched and kept this much at a time: 3600 frames, 86 seconds. */
const BLOCK = FRAME * 3600;
/** How far a listener is kept ahead of the clock, so a bad moment isn't heard. */
const LEAD = 12;

type Fetch = typeof fetch;

/** The live hour (worker/onair.ts), when there is one. */
export interface Air { now(): Promise<{ name: string; since: number } | null>; fetch(url: string): Promise<Response> }
let known: { at: number; live: Promise<{ name: string; since: number } | null> } | null = null;
/** Asked at most every eight seconds, for all who listen here. */
const liveNow = (air: Air) => {
  if (!known || Date.now() - known.at > 8000) known = { at: Date.now(), live: air.now().catch(() => null) };
  return known.live;
};
/** Players knock a few times before they settle: only one that stays this long is a listener. */
const STAYED = 30;
const EVERY = 300;
/** Four seconds, in whole frames, so that a host can come in after any of them. */
const TAKE = FRAME * 166;

async function kept(key: string, make: () => Promise<Response>, ctx: ExecutionContext): Promise<Response | null> {
  const cache = caches.default;
  const request = new Request(`https://station.cache/${key}`);
  const hit = await cache.match(request);
  if (hit) return hit;
  const made = await make();
  if (made.status !== 200) return null;
  ctx.waitUntil(cache.put(request, made.clone()));
  return made;
}

export async function station(ctx: ExecutionContext, files = FILES, get: Fetch = fetch): Promise<Station | null> {
  const r = await kept('list.json', async () => {
    const got = await get(`${files}/station.json`);
    // Ten minutes: files that neither this list nor the one before it names are deleted.
    return new Response(got.body, { status: got.status, headers: { 'cache-control': 'public, max-age=600' } });
  }, ctx);
  if (!r) return null;
  const list = (await r.json()) as Station;
  return list.v === 1 ? list : null;
}

/** One block of a recording file, which holds many recordings end to end. */
async function block(made: string, file: string, n: number, ctx: ExecutionContext, files: string, get: Fetch): Promise<Uint8Array | null> {
  const r = await kept(`${made}/${file}/${n}`, async () => {
    const from = n * BLOCK;
    const ask = () => get(`${files}/${file}`, { headers: { range: `bytes=${from}-${from + BLOCK - 1}` } });
    let got = await ask();
    // Listeners are some seconds ahead, so there is time to ask again.
    for (let again = 0; got.status !== 206 && again < 3; again++) {
      await new Promise((done) => setTimeout(done, 1500));
      got = await ask();
    }
    if (got.status !== 206) return new Response(null, { status: 502 });
    return new Response(await got.arrayBuffer(), { headers: { 'cache-control': 'public, max-age=2592000' } });
  }, ctx);
  return r ? new Uint8Array(await r.arrayBuffer()) : null;
}

/** The bytes of the day from [now] on, never more than a block at a time. */
export async function* sound(list: Station, now: number, ctx: ExecutionContext, files = FILES, get: Fetch = fetch): AsyncGenerator<Uint8Array> {
  let day = dayStart(now);
  for (;; day += DAY) {
    for (const piece of dayOf(list, day)) {
      if (piece.start + piece.secs <= now) continue;
      const [, , file, first, size] = piece.recording;
      const frames = Math.floor(Math.min(size, piece.secs * RATE) / FRAME);
      let at = first + Math.max(0, Math.floor(((now - piece.start) * RATE) / FRAME)) * FRAME;
      const end = first + frames * FRAME;
      while (at < end) {
        const n = Math.floor(at / BLOCK);
        const bytes = await block(list.made, file, n, ctx, files, get);
        if (!bytes) return;
        const part = bytes.subarray(at - n * BLOCK, Math.min(BLOCK, end - n * BLOCK));
        // A file shorter than its list says.
        if (!part.length) return;
        yield part;
        at += part.length;
      }
    }
  }
}

function live(list: Station, ctx: ExecutionContext, files: string, tally?: Tally, air?: Air): Response {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const joined = Date.now() / 1000;
  let told = 0;
  const count = () => {
    const heard = Date.now() / 1000 - joined;
    if (tally && heard >= (told ? told + EVERY : STAYED)) {
      ctx.waitUntil(tally(told ? 0 : 1, Math.round((heard - told) / 60 * 10) / 10).catch(() => {}));
      told = heard;
    }
  };
  /** The programme from now on, until it ends or a host goes live. */
  const programme = async (): Promise<boolean> => {
    const began = Date.now() / 1000;
    let sent = 0;
    for await (const part of sound(list, began, ctx, files)) {
      // Four seconds at a time, no faster than it is heard.
      for (let at = 0; at < part.length; at += TAKE) {
        const early = sent / RATE - LEAD - (Date.now() / 1000 - began);
        if (early > 0) await new Promise((done) => setTimeout(done, early * 1000));
        if (air && (await liveNow(air))) return true;
        const bytes = part.subarray(at, at + TAKE);
        await writer.write(bytes);
        sent += bytes.length;
        count();
      }
    }
    return false;
  };
  const send = async () => {
    try {
      while (await programme()) {
        const r = await air!.fetch('https://onair/listen');
        if (r.status === 200 && r.body) for await (const bytes of r.body as unknown as AsyncIterable<Uint8Array>) { await writer.write(bytes); count(); }
        // The host is gone: back to the programme, and nobody is asked again too soon.
        known = { at: Date.now(), live: Promise.resolve(null) };
      }
      await writer.close();
    } catch {
      // The listener has gone.
      await writer.abort().catch(() => {});
    }
  };
  ctx.waitUntil(send());
  return new Response(readable, {
    headers: {
      'content-type': 'audio/mpeg',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'icy-name': 'Radio Branded',
      'icy-genre': 'Christian',
      'icy-url': 'https://branded4life.net/radio',
      'icy-br': '96',
    },
  });
}

const told = (p: Piece) => ({ start: Math.round(p.start), secs: Math.round(p.secs), show: p.show, what: p.what, title: p.recording[0], ref: p.recording[1] });

const xml = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
const SITE = 'https://branded4life.net/StudyBible';
/** The weekly show as a podcast. */
export function podcast(list: Station, now: number): string {
  const { name, under } = list.weekly;
  const about = `${under}. Every week: one story from the Bible about somebody God was not done with. From Radio Branded.`;
  const items = aired(list, now).map(({ slug, at, recording: [title, ref, , , size] }) => {
    const secs = Math.round(size / RATE);
    return `<item><title>${xml(title)}</title><description>${xml(ref)}</description><guid isPermaLink="false">rough-road-${xml(slug)}</guid><pubDate>${new Date(at * 1000).toUTCString()}</pubDate><link>${SITE}/onair/missed#${xml(slug)}</link><enclosure url="${SITE}/api/station/show/${xml(slug)}.mp3" length="${size}" type="audio/mpeg"/><itunes:duration>${secs}</itunes:duration></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(name)}</title><link>${SITE}/onair/missed</link><atom:link href="${SITE}/api/station/podcast.xml" rel="self" type="application/rss+xml"/><language>en</language><description>${xml(about)}</description><itunes:author>Radio Branded</itunes:author><itunes:explicit>false</itunes:explicit><itunes:category text="Religion &amp; Spirituality"><itunes:category text="Christianity"/></itunes:category><itunes:image href="${SITE}/podcast.jpg"/>${items.join('')}</channel></rss>`;
}

/** One finished show out of the file it is in, or the part of it a player asks for. */
async function episode(request: Request, list: Station, slug: string, files: string, get: Fetch): Promise<Response> {
  const found = aired(list, Date.now() / 1000).find((e) => e.slug === slug);
  if (!found) return new Response('Not found', { status: 404 });
  const [, , file, first, size] = found.recording;
  const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  let from = 0, to = size - 1;
  if (asked && asked[1]) { from = Number(asked[1]); if (asked[2]) to = Math.min(to, Number(asked[2])); }
  else if (asked?.[2]) from = Math.max(0, size - Number(asked[2]));
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  const headers: Record<string, string> = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-length': String(to - from + 1), 'cache-control': 'public, max-age=86400', 'access-control-allow-origin': '*', ...(asked ? { 'content-range': `bytes ${from}-${to}/${size}` } : {}) };
  if (request.method === 'HEAD') return new Response(null, { status: asked ? 206 : 200, headers });
  const got = await get(`${files}/${file}`, { headers: { range: `bytes=${first + from}-${first + to}` } });
  if (got.status !== 206) return new Response(null, { status: 502 });
  return new Response(got.body, { status: asked ? 206 : 200, headers });
}

/** /StudyBible/api/station and what is under it: live.mp3, shows, show/<name>.mp3, podcast.xml, next?ref=PSA 23 */
export async function stationApi(request: Request, rest: string, ctx: ExecutionContext, files = FILES, tally?: Tally, air?: Air): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  const show = /^\/show\/([a-z0-9-]{4,60})\.mp3$/.exec(rest)?.[1];
  if (!show && !['', '/live.mp3', '/shows', '/podcast.xml', '/next'].includes(rest)) return new Response('Not found', { status: 404 });
  const list = await station(ctx, files);
  if (!list) return Response.json({ error: 'Radio Branded is not on the air right now.' }, { status: 503, headers: { 'retry-after': '60' } });
  if (rest === '/live.mp3') {
    if (request.method === 'HEAD') return new Response(null, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
    return live(list, ctx, files, tally, air);
  }
  const now = Date.now() / 1000;
  if (show) return episode(request, list, show, files, fetch);
  const open = { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' };
  if (rest === '/podcast.xml') return new Response(podcast(list, now), { headers: { ...open, 'content-type': 'application/rss+xml; charset=utf-8' } });
  if (rest === '/shows') return Response.json({ name: list.weekly.name, shows: aired(list, now).map(({ slug, at, recording: r }) => ({ slug, at, title: r[0], ref: r[1], secs: Math.round(secondsOf(r)) })) }, { headers: open });
  const url = new URL(request.url);
  if (rest === '/next') {
    const ref = url.searchParams.get('ref') ?? '';
    if (!/^[A-Z0-9]{3} \d{1,3}$/.test(ref)) return new Response('Not found', { status: 404 });
    return Response.json({ time: now, next: nextOf(list, ref, now).map(told) }, { headers: { ...open, 'cache-control': 'public, max-age=60' } });
  }
  const host = air ? await liveNow(air) : null;
  const back = Math.min(6, Math.max(0, Number(url.searchParams.get('back')) || 0)) * 3600;
  const was = back ? [...(now - back < dayStart(now) ? dayOf(list, dayStart(now) - DAY) : []), ...dayOf(list, dayStart(now))].filter((p) => p.start + p.secs > now - back && p.start <= now && p.what !== 'name' && p.what !== 'hush').map(told) : undefined;
  return Response.json(
    {
      time: now,
      ...(was ? { was } : {}),
      ...(list.blocks?.length ? { blocks: list.blocks.map(({ id, name, under, hour, days }) => ({ id, name, under, hour, days })) } : {}),
      // Known for as long as nobody has heard otherwise: players ask again in a minute.
      on: host ? [{ start: Math.round(host.since), secs: Math.round(now - host.since) + 45, show: 'Live hour', what: 'live', title: host.name, ref: '' }] : onAir(list, now, 3 * 3600).filter((p) => p.what !== 'name' && p.what !== 'hush').map(told),
      shows: list.shows.map(({ id, from, name, under }) => ({ id, from, name, under })),
      weekly: { name: list.weekly.name, under: list.weekly.under, on: list.weekly.on, latest: list.weekly.episodes.at(-1)?.[0] ?? null },
    },
    { headers: { 'cache-control': 'public, max-age=15', 'access-control-allow-origin': '*' } },
  );
}
