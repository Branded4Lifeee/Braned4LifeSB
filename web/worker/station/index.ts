// Radio Branded: one endless MP3 at /StudyBible/api/station/live.mp3, for this
// site, the app, cars, speakers and, one day, a transmitter; and what is on, at
// /StudyBible/api/station. The recordings and their list are in the release
// "radio-1" (tool/station/build.py).
import { DAY, FRAME, RATE, dayOf, dayStart, onAir, type Piece, type Station } from './clock';

const FILES = 'https://github.com/Branded4Lifeee/Braned4LifeSB/releases/download/radio-1';
/** Recordings are fetched and kept this much at a time: 3600 frames, 86 seconds. */
const BLOCK = FRAME * 3600;
/** How far a listener is kept ahead of the clock, so a bad moment isn't heard. */
const LEAD = 12;

type Fetch = typeof fetch;
/** Told once when someone has stayed, and again for each few minutes they do (heard.ts). */
export type Tally = (starts: number, minutes: number) => Promise<unknown>;
/** Players knock a few times before they settle: only one that stays this long is a listener. */
const STAYED = 30;
const EVERY = 300;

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

function live(list: Station, ctx: ExecutionContext, files: string, tally?: Tally): Response {
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const began = Date.now() / 1000;
  const send = async () => {
    let sent = 0;
    let told = 0;
    try {
      for await (const part of sound(list, began, ctx, files)) {
        // Four seconds at a time, no faster than it is heard.
        for (let at = 0; at < part.length; at += RATE * 4) {
          const early = sent / RATE - LEAD - (Date.now() / 1000 - began);
          if (early > 0) await new Promise((done) => setTimeout(done, early * 1000));
          const bytes = part.subarray(at, at + RATE * 4);
          await writer.write(bytes);
          sent += bytes.length;
          const heard = Date.now() / 1000 - began;
          if (tally && heard >= (told ? told + EVERY : STAYED)) {
            ctx.waitUntil(tally(told ? 0 : 1, Math.round((heard - told) / 60 * 10) / 10).catch(() => {}));
            told = heard;
          }
        }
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

/** /StudyBible/api/station and /StudyBible/api/station/live.mp3 */
export async function stationApi(request: Request, rest: string, ctx: ExecutionContext, files = FILES, tally?: Tally): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  if (rest !== '' && rest !== '/live.mp3') return new Response('Not found', { status: 404 });
  const list = await station(ctx, files);
  if (!list) return Response.json({ error: 'Radio Branded is not on the air right now.' }, { status: 503, headers: { 'retry-after': '60' } });
  if (rest === '/live.mp3') {
    if (request.method === 'HEAD') return new Response(null, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
    return live(list, ctx, files, tally);
  }
  const now = Date.now() / 1000;
  return Response.json(
    {
      time: now,
      on: onAir(list, now, 3 * 3600).filter((p) => p.what !== 'name' && p.what !== 'hush').map(told),
      shows: list.shows.map(({ id, from, name, under }) => ({ id, from, name, under })),
      weekly: { name: list.weekly.name, under: list.weekly.under, on: list.weekly.on, latest: list.weekly.episodes.at(-1)?.[0] ?? null },
    },
    { headers: { 'cache-control': 'public, max-age=15', 'access-control-allow-origin': '*' } },
  );
}
