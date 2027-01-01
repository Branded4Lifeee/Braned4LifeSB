import { UK_COUNTRIES, isHeld, HELD_PATHS } from './region';
import { isAppPage } from './routes';
import { voice } from './voice';
import { groups } from './groups';
import { sync, type Env as SyncEnv } from './sync';
import { radio } from './radio';
import { stationApi } from './station';
import { heardApi, tallyIn } from './station/heard';
import { goLiveApi, theHost } from './golive';
import type { OnAir } from './onair';
import { appPage, chapterPage, entryPage, guidePage, namedBook, picture, sitemap, robots } from './seo';
import { embed, passage, today } from './verses';
import { account, assetLinks, overLimit, type D1Database as AccountDb } from './account';
import { ROOM_ID } from './together';
import { shares, sharePage } from './shares';
import { siege } from './siege/index';
import { kofi } from './siege/kofi';
import { groupChat } from './chat';
import { messagesApi, tidyVoices } from './messages';
import { tidyMedia } from './media';
import { pushApi, sendQueued } from './push';
import { liveApi, daily, noon } from './things';
import { roomsApi } from './rooms';
import { talesApi, tidyTales } from './tales';
import { saidApi } from './said';
import { pulpitApi } from './pulpit';
import { tidyKept } from './kept';
import { tap } from './tap';
import { publicStudies } from './public';
import { coinsApi } from './coins';
import { vaultApi } from './vault';
import { problemsApi, tidyProblems } from './problems';
import { giveApi, tidyGive } from './giveback';
import { filmsApi } from './films';
import { homeTick, sheetsApi, tidySheets } from './sheets';
import { churchesApi } from './churches';
import { wayApi } from './way';
import { placesApi } from './places';
import { routeApi } from './route';
import { circleApi } from './circle';
import { adminTick } from './admintell';
import { openApi } from './open';
import { pairsApi, pairsTick, tidyPairs } from './pairs';

export { Room } from './room';
export { LiveRoom } from './liveroom';
export { CallRoom } from './callroom';
export { SiegeJob } from './siege/job';
export { OnAir } from './onair';
export { OpenRoom } from './openroom';

interface Env {
  ASSETS: Fetcher;
  FILES: R2Bucket;
  /** Accounts; missing until the Website workflow has made the database. */
  DB?: D1Database;
  /** Reading rooms (worker/room.ts). Missing on a preview made before the first live publish with them. */
  ROOMS?: DurableObjectNamespace;
  /** Live rooms (worker/liveroom.ts). */
  LIVE?: DurableObjectNamespace;
  /** Calls in messages (worker/callroom.ts). */
  CALLS?: DurableObjectNamespace;
  /** The live hour of the radio (worker/onair.ts). */
  ONAIR?: DurableObjectNamespace<OnAir>;
  /** The open rooms (worker/openroom.ts). */
  OPEN?: DurableObjectNamespace;
  /** Sends notifications to the Android app (worker/push.ts). */
  FIREBASE_SERVICE_ACCOUNT?: string;
  /** Siege's Bible database (worker/siege). Missing until the Website workflow has loaded it. */
  BIBLE?: D1Database;
  /** Cloudflare Workers AI, for Siege. */
  AI?: Ai;
  SIEGE_MODEL?: string;
  SIEGE_MODEL_DEEP?: string;
  SIEGE?: string;
  /** Where Radio Branded's recordings are, when trying them out before they are published. */
  STATION_FILES?: string;
}

// The Android app in R2, kept current by .github/workflows/apk-to-r2.yml.
const APK_KEY = 'android/branded-4-life.apk';
// The smaller files, one for each kind of phone.
const APK_KINDS: Record<string, string> = { arm64: 'arm64-v8a', arm32: 'armeabi-v7a' };
const RELEASES = 'https://github.com/Branded4Lifeee/Braned4LifeSB/releases/latest/download/branded-4-life.apk';

async function apk(request: Request, env: Env, kind?: string): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
  const fetchFile = (key: string) =>
    request.method === 'HEAD'
      ? env.FILES.head(key)
      : env.FILES.get(key, { range: request.headers, onlyIf: request.headers });
  let name = kind ? `branded-4-life-${kind}.apk` : 'branded-4-life.apk';
  let object = await fetchFile(`android/${name}`);
  // A release without the smaller files still has the one for every phone.
  if (!object && kind) {
    name = 'branded-4-life.apk';
    object = await fetchFile(APK_KEY);
  }
  // Not copied yet: send people to the release page instead.
  if (!object) return Response.redirect(RELEASES, 302);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('content-type', 'application/vnd.android.package-archive');
  headers.set('content-disposition', `attachment; filename="${name}"`);
  headers.set('etag', object.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('cache-control', 'public, max-age=600');
  const body = 'body' in object ? (object as R2ObjectBody).body : null;
  if (!body) {
    headers.set('content-length', String(object.size));
    return new Response(null, { status: request.method === 'HEAD' ? 200 : 304, headers });
  }
  const range = object.range as { offset?: number; length?: number } | undefined;
  if (range && request.headers.has('range')) {
    const start = range.offset ?? 0;
    const length = range.length ?? object.size - start;
    headers.set('content-range', `bytes ${start}-${start + length - 1}/${object.size}`);
    headers.set('content-length', String(length));
    return new Response(body, { status: 206, headers });
  }
  headers.set('content-length', String(object.size));
  return new Response(body, { headers });
}

// Sync copies, share links and group plans need no account, so each address
// may make only so many in an hour (LIMITS in account.ts). Without the
// accounts database, or if it cannot be reached, nothing is held back.
async function tooMany(env: Env, action: string, request: Request): Promise<boolean> {
  if (!env.DB) return false;
  try {
    return await overLimit(env.DB as unknown as AccountDb, action, request, Date.now());
  } catch {
    return false;
  }
}

const TOO_MANY = () =>
  Response.json({ error: 'Too many changes. Wait an hour and try again.' }, { status: 429, headers: { 'cache-control': 'private, no-store' } });

// The study Bible is at /StudyBible/; the landing page at /. Only the paths
// listed in wrangler.jsonc's run_worker_first come here; every other file is
// served straight from the static assets, which costs nothing.
const APP = '/StudyBible/';

const HELD_MESSAGE =
  'This translation is not offered in the United Kingdom. The rest of the app works as usual.';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const country = (request.cf?.country as string | undefined) ?? null;
    const path = url.pathname;

    if (path === '/.well-known/assetlinks.json') return assetLinks();
    if (path === '/download/android' || path === '/download/branded-4-life.apk') return apk(request, env);
    if (path === '/download/android/check') {
      // The SHA-256 of each file, written by apk-to-r2.yml when it copies a release.
      const latest = await env.FILES.get('android/latest.json');
      const { tag, sha256 } = latest ? ((await latest.json().catch(() => ({}))) as { tag?: string; sha256?: Record<string, string> }) : {};
      return sha256 ? Response.json({ version: tag, sha256 }, { headers: { 'cache-control': 'public, max-age=600' } }) : new Response('Not found', { status: 404 });
    }
    if (path.startsWith('/download/android/') && Object.hasOwn(APK_KINDS, path.slice(18))) return apk(request, env, APK_KINDS[path.slice(18)]);
    if (path.startsWith('/download/')) return new Response('Not found', { status: 404 });

    if (path === `${APP}api/region`) {
      const uk = !!country && UK_COUNTRIES.has(country.toUpperCase());
      return Response.json(
        { held: uk ? ['kjv'] : [], radio: !uk, country: country?.toUpperCase() ?? null },
        { headers: { 'cache-control': 'private, no-store' } },
      );
    }

    if (isHeld(path, country)) {
      return new Response(HELD_MESSAGE, {
        status: 451,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'private, no-store' },
      });
    }

    if (path.startsWith(`${APP}api/voice/`)) return voice(request, path.slice(`${APP}api/voice/`.length), ctx);
    if (path === `${APP}api/station` || path.startsWith(`${APP}api/station/`)) {
      if (country && UK_COUNTRIES.has(country.toUpperCase())) return Response.json({ error: 'Radio is not offered in the United Kingdom.' }, { status: 451 });
      if (path === `${APP}api/station/heard`) return heardApi(request, env as never);
      if (path.startsWith(`${APP}api/station/golive`)) return goLiveApi(request, path.slice(`${APP}api/station/golive`.length), env as never);
      return stationApi(request, path.slice(`${APP}api/station`.length), ctx, env.STATION_FILES, env.DB ? tallyIn(env.DB as never) : undefined, theHost(env as never) as never);
    }
    if (path === `${APP}api/radio`) {
      if (country && UK_COUNTRIES.has(country.toUpperCase())) return Response.json({ error: 'Christian radio is not offered in the United Kingdom.' }, { status: 451 });
      return radio(request, url.searchParams.get('tag') ?? 'christian', ctx);
    }
    if (path === `${APP}api/today`) return today(request, env);
    if (path === `${APP}api/verse`) return passage(request, env);
    if (path === '/embed/verse' || path === '/embed/verse/') return embed(request, env);
    const chatAt = new RegExp(`^${APP}api/groups/([a-z0-9]{10,16})/chat(/.*)?$`).exec(path);
    if (chatAt && request.method === 'POST' && !chatAt[2] && (await tooMany(env, 'chat', request))) return TOO_MANY();
    if (chatAt) return groupChat(request, chatAt[1], chatAt[2] ?? '', env as never);
    if (path === `${APP}api/groups` && request.method === 'POST' && (await tooMany(env, 'group', request))) return TOO_MANY();
    if (path.startsWith(`${APP}api/groups`)) return groups(request, path.slice(`${APP}api/groups`.length), env);
    if (path === `${APP}api/messages` || path.startsWith(`${APP}api/messages/`)) return messagesApi(request, path.slice(`${APP}api/messages`.length), env as never, Date.now(), (p) => ctx.waitUntil(p));
    if (path === `${APP}api/push` || path.startsWith(`${APP}api/push/`)) return pushApi(request, path.slice(`${APP}api/push`.length), env as never);
    if (path === `${APP}api/rooms` || path.startsWith(`${APP}api/rooms/`)) return roomsApi(request, path.slice(`${APP}api/rooms`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/tales` || path.startsWith(`${APP}api/tales/`)) return talesApi(request, path.slice(`${APP}api/tales`.length), env as never);
    if (path === `${APP}api/said` || path.startsWith(`${APP}api/said/`)) return saidApi(request, path.slice(`${APP}api/said`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/pulpit` || path.startsWith(`${APP}api/pulpit/`)) return pulpitApi(request, path.slice(`${APP}api/pulpit`.length), env as never);
    if (path.startsWith(`${APP}api/live/`)) return liveApi(request, path.slice(`${APP}api/live`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/open` || path.startsWith(`${APP}api/open/`)) return openApi(request, path.slice(`${APP}api/open`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/problems` || path.startsWith(`${APP}api/problems/`)) return problemsApi(request, path.slice(`${APP}api/problems`.length), env as never);
    if (path === `${APP}api/vault` || path.startsWith(`${APP}api/vault/`)) return vaultApi(request, path.slice(`${APP}api/vault`.length), env as never);
    if (path === `${APP}api/sheets` || path.startsWith(`${APP}api/sheets/`)) return sheetsApi(request, path.slice(`${APP}api/sheets`.length), env as never, Date.now(), (p) => ctx.waitUntil(p));
    if (path === `${APP}api/way/places`) return request.method !== 'GET' ? new Response(null, { status: 404 }) : (await tooMany(env, 'places', request)) ? TOO_MANY() : placesApi(request, () => tooMany(env, 'placesAll', new Request(request.url, { headers: { 'cf-connecting-ip': 'all' } })), (p) => ctx.waitUntil(p));
    if (path === `${APP}api/way/route`) return request.method !== 'GET' ? new Response(null, { status: 404 }) : (await tooMany(env, 'route', request)) ? TOO_MANY() : routeApi(request);
    if (path.startsWith(`${APP}api/way/churches/`)) return (await tooMany(env, request.method === 'GET' ? 'churches' : 'way', request)) ? TOO_MANY() : churchesApi(request, path.slice(`${APP}api/way/churches`.length), env as never);
    if (path.startsWith(`${APP}api/way/`)) return (await tooMany(env, 'way', request)) ? TOO_MANY() : wayApi(request, path.slice(`${APP}api/way`.length), env.ASSETS, ctx);
    if (path === `${APP}api/give` || path.startsWith(`${APP}api/give/`)) return giveApi(request, path.slice(`${APP}api/give`.length), env as never);
    if (path === `${APP}api/films` || path.startsWith(`${APP}api/films/`)) return filmsApi(request, path.slice(`${APP}api/films`.length), env as never);
    if (path === `${APP}api/circle` || path.startsWith(`${APP}api/circle/`)) return circleApi(request, path.slice(`${APP}api/circle`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/pairs` || path.startsWith(`${APP}api/pairs/`)) return pairsApi(request, path.slice(`${APP}api/pairs`.length), env as never, (p) => ctx.waitUntil(p));
    if (path === `${APP}api/coins` || path.startsWith(`${APP}api/coins/`)) return coinsApi(request, path.slice(`${APP}api/coins`.length), env as never);
    if (path === `${APP}api/account` || path.startsWith(`${APP}api/account/`)) return account(request, path.slice(`${APP}api/account`.length), env);
    if (path === `${APP}api/shares` && request.method === 'POST' && (await tooMany(env, 'share', request))) return TOO_MANY();
    if (path === `${APP}api/shares` || path.startsWith(`${APP}api/shares/`)) return shares(request, path.slice(`${APP}api/shares`.length), env as never);
    // The short address people type from a big screen.
    if (path === '/live' || path === '/live/') return Response.redirect(`${url.origin}${APP}live`, 302);
    if (path === '/tv' || path === '/tv/') return Response.redirect(`${url.origin}${APP}tv`, 302);
    if (path === '/radio' || path === '/radio/') return Response.redirect(`${url.origin}${APP}radio`, 302);
    if (path.startsWith('/t/')) return tap(request, path.slice(3));
    if (path.startsWith('/s/')) return sharePage(request, path.slice(3).replace(/\/$/, ''), env as never, (book, chapter) => picture(env, url.origin, book, chapter));
    if (path.startsWith(`${APP}api/together/`)) {
      const id = path.slice(`${APP}api/together/`.length);
      if (!ROOM_ID.test(id)) return new Response('Not found', { status: 404 });
      if (!env.ROOMS) return new Response('Reading together is not on this copy of the site yet.', { status: 503 });
      return env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(request);
    }
    if (path === `${APP}api/kofi`) return kofi(request, env as never);
    if (path.startsWith(`${APP}api/public`) && request.method === 'POST' && (await tooMany(env, 'share', request))) return TOO_MANY();
    if (path === `${APP}api/public` || path.startsWith(`${APP}api/public/`)) return publicStudies(request, path.slice(`${APP}api/public`.length), env as never);
    if (path.startsWith(`${APP}api/siege/`)) return siege(request, path.slice(`${APP}api/siege`.length), env as never, ctx);
    if (path.startsWith(`${APP}api/sync/`) && request.method === 'PUT' && (await tooMany(env, 'syncPut', request))) return TOO_MANY();
    if (path.startsWith(`${APP}api/sync/`)) return sync(request, path.slice(`${APP}api/sync`.length), env as unknown as SyncEnv);
    if (path.startsWith(`${APP}api/`)) return new Response('Not found', { status: 404 });

    if (/^\/StudyBible\/sitemap(-[a-z]+)?\.xml$/.test(path)) return sitemap(request, env);
    if (path === '/robots.txt') return robots();
    if (path.startsWith(`${APP}read/`)) {
      const page = (await chapterPage(request, env)) ?? (await namedBook(request, env));
      if (page) return page;
    }
    if (path.startsWith(`${APP}guides/`) || path.startsWith(`${APP}dictionary/`)) {
      const page = (await guidePage(request, env)) ?? (await entryPage(request, env));
      if (page) return page;
    }

    // The app's own addresses (a chapter, Yours) all open the app's page.
    if (isAppPage(path)) {
      return appPage(request, env);
    }

    const response = await env.ASSETS.fetch(request);
    if (HELD_PATHS.some((p) => path.startsWith(p))) {
      // These answers depend on the reader's country, so shared caches must not keep them.
      const r = new Response(response.body, response);
      r.headers.set('cache-control', 'private, max-age=3600');
      r.headers.set('vary', 'cf-ipcountry');
      return r;
    }
    return response;
  },

  // Every minute (wrangler.jsonc): notifications still waiting; each half hour
  // the prayer hour; once a day friends gone quiet, and tidying.
  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    if (!env.DB) return;
    const db = env.DB as unknown as AccountDb;
    const at = new Date(event.scheduledTime);
    await sendQueued(db, env as never, event.scheduledTime);
    await pairsTick(db, env as never, event.scheduledTime).catch(() => {});
    await adminTick(db, env as never, event.scheduledTime).catch(() => {});
    await homeTick(db, env as never, event.scheduledTime).catch(() => {});
    if (at.getUTCMinutes() % 30 === 0) await noon(db, env as never, event.scheduledTime);
    if (at.getUTCHours() === 16 && at.getUTCMinutes() === 7) {
      if (env.FILES) await tidyTales(db, env.FILES as never, event.scheduledTime);
      await daily(db, env as never, event.scheduledTime);
      await tidyPairs(db, event.scheduledTime);
      await tidySheets(db, event.scheduledTime, env.FILES as never).catch(() => {});
      if (env.FILES) await tidyGive(db, env.FILES as never, event.scheduledTime).catch(() => {});
      await tidyProblems(db, env.FILES as never, event.scheduledTime);
      if (env.FILES) await tidyKept(db, env.FILES as never, 'said', event.scheduledTime);
      if (env.FILES) await tidyKept(db, env.FILES as never, 'talks', event.scheduledTime);
      if (env.FILES) await tidyVoices(db, env.FILES as never, event.scheduledTime);
      if (env.FILES) await tidyMedia(db as never, env.FILES as never, event.scheduledTime);
    }
  },
} satisfies ExportedHandler<Env>;

