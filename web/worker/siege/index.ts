// Siege, the Bible teacher built into the site and app (notes/SIEGE.md): its
// routes under /StudyBible/api/siege/.
//
//   GET  /status      whether Siege is on here, and what is left today
//   POST /ask         a question; answers as a stream of server-sent events:
//                     crisis, status, delta, done, error (see notes/SIEGE.md)
//   POST /sermon      a sermon plan, unlocked accounts only; the same stream
//   POST /hear        a spoken question, turned into words (hear.ts)
//   GET  /voice/<f>   the files of Siege's own voice (hear.ts)
//   POST /trial, /spar, /course, /lesson, /exam   Siege's studio (studio.ts)
//   POST /translate, /see, /outline   an answer in another language, a picture
//                     looked at, the notes of a sermon heard (extras.ts)
//   POST /check, /teach   a post weighed claim by claim, and a passage taught
//                     back; /meaning asks what each line of a verse means (daily.ts)
//   GET  /job/<id>    the rest of that stream, after a lost connection (job.ts)
//   /admin/...        the owner's list of unlocked accounts (access.ts)
//
// Everyone asks on the quick model. Accounts the owner has unlocked get the
// heavy model for every question, "go deeper" and sermon plans.
//
// Nothing a person asks is stored: the conversation is kept on their device
// and sent with each question. Only daily counts are kept, for fair use.
import { splitCard, splitNext } from './next';
import { checkAdmin, checkOpen, daily, DAILY } from './daily';
import { extras } from './extras';
import { libraryOf } from './library';
import { readPathBody, pathNote, parsePath } from './path';
import { devotionalNote, passageFor, splitTitle, type Devotional } from './devotional';
import { books, parseRef, token, ToolError, type Book, type Db } from './tools';
import { plan, researchNote, runThreads, swarm, working } from './threads';
import { differsOn, think, THINKERS, understand, type Area } from './mind';
import { runLoop, Resting, type AiBinding, type Message } from './model';
import { check, lastVerses } from './check';
import { systemPrompt, requestNote, sermonNote, groupNote, AUDIENCES, type Settings, type SermonAsk, type Audience } from './prompt';
import { paidReady, richReady, runPaidLoop, PaidFailed, centsThisMonth, monthlyCap, addCents, type PaidEnv } from './paid';
import { allowance, count, SPARS, sparsToday, whoIs, siteUsed, addSiteUse, siteOpen } from './guard';
import { currentSession, type D1Database } from '../account';
import { hear, voiceFile } from './hear';
import * as studio from './studio';
import { inDangerText } from './danger';
import { adminRoutes, isAdmin, tierOf, type AccessEnv } from './access';
import { memoryRoutes, propose, memoriesFor, recentTitles, REMEMBER_SPEC, type MemoryFiles } from './memory';

export interface SiegeEnv extends PaidEnv, AccessEnv {
  /** The owner's Ko-fi page (wrangler.jsonc vars), shown as Support in the apps. */
  KOFI_PAGE?: string;
  /** Siege's read-only Bible database (tool/build_siege_db.py); missing until the Website workflow has loaded it. */
  BIBLE?: D1Database;
  /** Accounts, and Siege's daily counts. */
  DB?: D1Database;
  /** Cloudflare Workers AI. */
  AI?: AiBinding;
  /** The model for questions, and the one for "go deeper" (wrangler.jsonc vars). */
  SIEGE_MODEL?: string;
  SIEGE_MODEL_DEEP?: string;
  /** "off" turns Siege off without a new version. */
  SIEGE?: string;
  /** Files: signed-in people's conversations, at siege/<user>/conv/. */
  FILES?: unknown;
  /** Runs questions and sermon plans to the end on their own (job.ts). */
  SIEGE_JOBS?: { idFromName(name: string): unknown; get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> } };
}

const MOST_CHARACTERS = 4000;
const MOST_HISTORY = 12;
const LANGS = new Set(['en', 'es', 'de', 'fr', 'it', 'vi']);

export const inDanger = inDangerText;

const ready = (env: SiegeEnv) => !!env.BIBLE && !!env.AI && !!env.DB && env.SIEGE !== 'off';

async function user(env: SiegeEnv, request: Request, now: number): Promise<string | null> {
  if (!env.DB) return null;
  try {
    return (await currentSession(env.DB, request, now))?.user ?? null;
  } catch {
    return null;
  }
}

/** The Ko-fi page to send supporters to, when the owner has set one. */
const supportPage = (env: SiegeEnv) => (/^https:\/\/ko-fi\.com\/[\w-]+\/?$/.test(env.KOFI_PAGE ?? '') ? env.KOFI_PAGE : '');

export async function siege(request: Request, path: string, env: SiegeEnv, ctx?: Waits, now = Date.now()): Promise<Response> {
  if (path === '/status' && request.method === 'GET') {
    if (!ready(env)) return Response.json({ on: false, bible: !!env.BIBLE, support: supportPage(env) });
    try {
      const list = await books(env.BIBLE as unknown as Db);
      const u = await user(env, request, now);
      const who = await whoIs(request, u);
      const tier = await tierOf(env.DB!, env, u);
      const unlocked = tier !== 'free';
      const left = await allowance(env.DB!, who, !!u, now, tier === 'full');
      const open = siteOpen(await siteUsed(env.DB!, now), !!u, tier === 'full');
      return Response.json({ on: list.length > 0, bible: true, signedIn: !!u, unlocked, left, resting: !open, rich: unlocked && richReady(env), check: (await checkOpen(env.FILES)) || (await isAdmin(env.DB!, env, u)), support: supportPage(env) }, { headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      console.error('siege status', e);
      return Response.json({ on: false, bible: false, support: supportPage(env) });
    }
  }
  if (path === '/devotional' && request.method === 'GET') return devotional(request, env, ctx, now);
  if (path === '/ask' && request.method === 'POST') return ask(request, env, ctx, now);
  if (path.startsWith('/voice/') && request.method === 'GET') return voiceFile(path.slice(7), env.FILES as never, ctx);
  if (path === '/hear' && request.method === 'POST') {
    if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
    const asked = new URL(request.url).searchParams;
    const lang = asked.get('lang') ?? 'en';
    return hear(request, { AI: env.AI!, DB: env.DB!, SIEGE_ADMINS: env.SIEGE_ADMINS }, await user(env, request, now), LANGS.has(lang) ? lang : 'en', now, ctx, asked.get('for') === 'verse');
  }
  if (STUDIO.has(path) && request.method === 'POST') return makeInStudio(request, path, env, ctx, now);
  if (EXTRAS.has(path) && request.method === 'POST') {
    if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
    return extras(request, path, { ...env, AI: env.AI!, DB: env.DB!, BIBLE: env.BIBLE as unknown as Db }, await user(env, request, now), now, ctx);
  }
  if (DAILY.has(path) && request.method === 'POST') {
    if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
    return daily(request, path, { ...env, AI: env.AI!, DB: env.DB!, BIBLE: env.BIBLE as unknown as Db }, await user(env, request, now), now, ctx);
  }
  if (path === '/path' && request.method === 'POST') return buildPath(request, env, ctx, now);
  if (path === '/sermon' && request.method === 'POST') return sermon(request, env, ctx, now);
  if (path.startsWith('/job/') && request.method === 'GET') return resume(env, jobId(path.slice(5)), Number(new URL(request.url).searchParams.get('from')));
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'admin') {
    if (!env.DB) return Response.json({ error: 'off' }, { status: 503 });
    if (parts[1] === 'check') return checkAdmin(request, { ...env, DB: env.DB }, await user(env, request, now));
    return adminRoutes(request, parts, env.DB, env, await user(env, request, now), now);
  }
  if (parts[0] === 'memory' || parts[0] === 'convs') {
    if (!env.DB) return Response.json({ error: 'off' }, { status: 503 });
    const u = await user(env, request, now);
    if (!u) return Response.json({ error: 'sign in' }, { status: 401 });
    return memoryRoutes(request, parts, env.DB, env.FILES as MemoryFiles | undefined, u, now);
  }
  return new Response('Not found', { status: 404 });
}

export interface AskBody {
  messages: { role: 'user' | 'assistant'; content: string }[];
  mode?: 'ask' | 'deeper';
  from?: string | null;
  lang?: string;
  settings?: Settings;
}

function readAsk(raw: unknown): AskBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (!Array.isArray(b.messages) || !b.messages.length) return null;
  const messages = b.messages
    .slice(-MOST_HISTORY)
    .filter((m): m is { role: 'user' | 'assistant'; content: string } => !!m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, MOST_CHARACTERS) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') return null;
  if (!messages[messages.length - 1].content.trim()) return null;
  const s = (b.settings ?? {}) as Record<string, unknown>;
  return {
    messages,
    mode: b.mode === 'deeper' ? 'deeper' : 'ask',
    from: typeof b.from === 'string' ? b.from.slice(0, 40) : null,
    lang: typeof b.lang === 'string' && LANGS.has(b.lang) ? b.lang : 'en',
    settings: {
      tradition: typeof s.tradition === 'string' ? s.tradition : null,
      length: s.length === 'short' || s.length === 'long' ? s.length : 'normal',
      memory: s.memory !== false,
      kids: s.kids === true,
      spoken: s.spoken === true,
      library: libraryOf(s.library),
      study: s.study === true,
    },
  };
}

/** The part of the Worker's context Siege uses. */
export interface Waits {
  waitUntil(p: Promise<unknown>): void;
}

export const sse = (type: string, data: Record<string, unknown> = {}) => `data: ${JSON.stringify({ type, ...data })}\n\n`;

/** Tells the page one event of a running question or plan. */
export type Send = (type: string, data?: Record<string, unknown>) => Promise<void>;

export type Job = AskJob | SermonJob;

export const STREAM_HEADERS = { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' };

/** A job id from the page: random, so it is also the key to pick the answer up again. */
export function jobId(raw: string | null): string | null {
  return raw && /^[a-z0-9]{16,40}$/.test(raw) ? raw : null;
}

/**
 * Runs a job. With a job id and the SIEGE_JOBS Durable Object, the job runs
 * there on its own, so it finishes even if the phone drops the connection
 * (the app is closed, the screen locks); the page picks the rest up from
 * GET /job/<id>?from=<events seen>. Without them it runs here, as before.
 */
async function start(env: SiegeEnv, request: Request, job: Job, ctx?: Waits): Promise<Response> {
  const id = jobId(request.headers.get('x-siege-job'));
  if (env.SIEGE_JOBS && id) {
    const stub = env.SIEGE_JOBS.get(env.SIEGE_JOBS.idFromName(id));
    const r = await stub.fetch('https://siege-job/start', { method: 'POST', body: JSON.stringify(job) });
    if (r.ok) return stub.fetch('https://siege-job/events?from=0');
  }
  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send: Send = (type, data = {}) => writer.write(enc.encode(sse(type, data))).catch(() => {});
  const run = job.kind === 'ask' ? runAsk(env, job, send, ctx) : runSermon(env, job, send, ctx);
  const work = run.finally(() => writer.close().catch(() => {}));
  ctx?.waitUntil(work);
  return new Response(readable, { headers: STREAM_HEADERS });
}

/** The rest of a job's events, for a page that lost its connection. */
async function resume(env: SiegeEnv, id: string | null, from: number): Promise<Response> {
  if (!env.SIEGE_JOBS || !id) return Response.json({ error: 'gone' }, { status: 404 });
  return env.SIEGE_JOBS.get(env.SIEGE_JOBS.idFromName(id)).fetch(`https://siege-job/events?from=${Math.max(0, Math.floor(from) || 0)}`);
}

async function ask(request: Request, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const body = readAsk(await request.json().catch(() => null));
  if (!body) return Response.json({ error: 'bad request' }, { status: 400 });
  const db = env.DB!;
  const u = await user(env, request, now);
  const tier = await tierOf(db, env, u);
  const unlocked = tier !== 'free';
  const full = tier === 'full';
  if (body.mode === 'deeper' && !unlocked) return Response.json({ error: 'locked', signedIn: !!u }, { status: 403 });
  const who = await whoIs(request, u);
  const left = await allowance(db, who, !!u, now, full);
  if (left.asks <= 0) return Response.json({ error: 'limit', signedIn: !!u, left }, { status: 429 });
  if (!siteOpen(await siteUsed(db, now), !!u, full)) return Response.json({ error: 'resting', left }, { status: 429 });

  return start(env, request, { kind: 'ask', body, u, unlocked, full, owner: full && (await isAdmin(db, env, u)), who, now, country: ((request as { cf?: { country?: string } }).cf?.country) ?? null }, ctx);
}

/** A question, ready to run here or in a SiegeJob (job.ts): only plain data, so it can be stored. */
export interface AskJob { kind: 'ask'; body: AskBody; u: string | null; unlocked: boolean; full?: boolean; /** One of the owner's own accounts: the five thinkers work only for these. */ owner?: boolean; who: string; now: number; country: string | null }

/** Answers a question, telling `send` each event. */
export async function runAsk(env: SiegeEnv, job: AskJob, send: Send, ctx?: Waits): Promise<void> {
  const { body, u, unlocked, full, owner, who, now, country } = job;
  const db = env.DB!;
  const question = body.messages[body.messages.length - 1].content;
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const deeper = body.mode === 'deeper';
  // Unlocked accounts get the heavy model first, and the quick one if it
  // fails. Everyone else asks on the quick model only.
  const everyday = env.SIEGE_MODEL ?? '@cf/google/gemma-4-26b-a4b-it';
  const models = [...new Set((unlocked ? [env.SIEGE_MODEL_DEEP, everyday] : [everyday]).filter((m): m is string => !!m))];

  try {
    if (inDanger(question)) await send('crisis', { country });
    const messages: Message[] = [
      { role: 'system', content: systemPrompt(list) },
      ...body.messages.map((m) => ({ role: m.role, content: m.content }) as Message),
    ];
    const seen = new Map<string, string>();
    const credits = new Set<string>();
    const words = new Set<string>();
    await count(db, who, 'asks', now);
    const events = {
      status: (line: { text: string; values: Record<string, string> }) => void send('status', line),
      thread: (id: string, state: 'start' | 'end', line: { text: string; values: Record<string, string> }, mind: { from?: string[]; areas?: Area[] } = {}) => void send('thread', { id, state, ...line, ...(mind.from?.length ? { from: mind.from } : {}), ...(mind.areas ? { areas: mind.areas } : {}) }),
      looked: (_name: string, r: unknown) => collect(r, seen, credits, words),
    };
    // What is really asked, and how the person feels, from the question itself.
    const heardAs = await working(events, ['ask', 'feel'], [], () => understand(question));
    const differs = differsOn(question) ? await working(events, ['differ'], [heardAs.id], () => differsOn(question)) : null;
    // Memory: signed in, with memory on, and never while someone may be in danger.
    const remembering = !!u && body.settings!.memory !== false && !inDanger(question);
    const recalled = remembering ? await working(events, ['remember'], [heardAs.id], () => memoriesFor(db, u!, now)) : null;
    const memories = recalled?.result ?? [];
    const recent = remembering ? await recentTitles(db, u!) : [];
    const proposals: { id: string; text: string }[] = [];
    const extra = remembering
      ? {
          specs: [REMEMBER_SPEC],
          handlers: {
            remember: async (input: Record<string, unknown>) => {
              if (proposals.length) return { error: 'One proposal per answer.' };
              const p = await propose(db, u!, String(input.fact ?? ''), String(input.kind ?? ''), now);
              if (!p) return { not_proposed: 'Not something to keep. Carry on with the answer.' };
              proposals.push(p);
              return { proposed: true, note: 'The person will see a Keep button. Do not mention it.' };
            },
          },
        }
      : undefined;
    // The note for this request goes just before the newest question.
    // A question to come back to is only for study: never for a child, a talk or someone in danger.
    const study = body.settings!.study === true && !body.settings!.kids && !body.settings!.spoken && !inDanger(question);
    const note = requestNote({ books: list, lang: body.lang!, settings: { ...body.settings!, study }, from: body.from, deeper, today: new Date(now).toISOString().slice(0, 10), memories, recent, canRemember: remembering });
    const sense = [
      heardAs.result.asks,
      heardAs.result.feels ? `They sound ${heardAs.result.feels}: let that shape your first words, without naming a feeling they did not name.` : null,
      differs?.result ? `Faithful Christians differ on ${differs.result}: say what they share, then give the main views fairly.` : null,
    ].filter(Boolean);
    messages.splice(messages.length - 1, 0, { role: 'system', content: [note, ...sense].join(' ') });
    const tools = { db: sparing(bible, deeper ? 90 : 38), country, extra, library: body.settings!.kids ? ('bible' as const) : body.settings!.library };
    let thinkers = 0;
    // The swarm looks into the question from every area first. A follow-up
    // such as "go deeper" studies the passages already talked about.
    const before = body.messages.slice(0, -1).map((m) => m.content).join('\n');
    const found = await swarm(question, body.from, tools, list, events, deeper, before, [heardAs.id]);
    const research = researchNote(found);
    if (research) messages.splice(messages.length - 1, 0, { role: 'system', content: research });
    // The five thinkers, for the owner's own accounts only, all at once on the same research.
    if (owner && found.length && !inDanger(question)) {
      const ids = THINKERS.map((_, i) => `th${i}`);
      const line = { text: 'Thinking…', values: {} };
      const minds = await think({
        ai: env.AI!, model: everyday, question, before, research, tools: { db: bible, country }, books: list,
        started: (i) => events.thread(ids[i], 'start', line, { from: found.slice(-1).map((d) => d.id), areas: [THINKERS[i].area, ...THINKERS[i].with] }),
        ended: (i) => events.thread(ids[i], 'end', line),
      });
      ctx?.waitUntil(addSiteUse(db, minds.neurons, now));
      if (minds.note) messages.splice(messages.length - 1, 0, { role: 'system', content: minds.note });
      thinkers = minds.heard;
    }
    // Each paragraph is checked and sent as soon as it is written; `done` then
    // carries the whole answer, checked again as one.
    let written = '';
    let shown = false;
    let sending: Promise<unknown> = Promise.resolve();
    const heard = (piece: string) => {
      written += piece;
      const end = written.lastIndexOf('\n\n');
      if (end < 0) return;
      const ready = written.slice(0, end);
      written = written.slice(end + 2);
      if (!ready.trim() || /(^|\n)\W*(NEXT|KEEP)\s*:/i.test(ready)) return;
      sending = sending
        .then(async () => {
          const { text } = check(ready, list, seen, await lastVerses(ready, list, bible), words);
          if (!text) return;
          shown = true;
          await send('delta', { text: `${text}\n\n` });
        })
        .catch(() => {});
    };
    let result: { text: string; neurons: number; rounds?: number; wrote?: number } = { text: '', neurons: 0 };
    let failed: unknown = null;
    for (const model of models) {
      try {
        const r = await runLoop({
          ai: env.AI!,
          model,
          messages,
          tools,
          books: list,
          rounds: deeper ? 8 : 3,
          maxTokens: deeper ? 5000 : 3000,
          events,
          think: deeper,
          heard,
        });
        result = { ...r, neurons: result.neurons + r.neurons };
        if (r.text.trim()) break;
      } catch (e) {
        if (e instanceof Resting) throw e;
        failed = e;
        console.error('siege ask model failed', model, String((e as Error)?.message ?? e).slice(0, 500));
      }
    }
    if (!result.text.trim() && failed) throw failed;
    ctx?.waitUntil(addSiteUse(db, result.neurons, now));
    if (!result.text.trim()) {
      await send('error', { code: 'empty' });
      return;
    }
    await sending;
    if (!shown) await send('status', { text: 'Checking every verse…', values: {} });
    const { text: whole, card } = splitCard(result.text, (tok) => {
      const r = parseRef(tok, list);
      return r && token(r);
    });
    const { text: answer, next } = splitNext(whole);
    const checked = check(answer, list, seen, await lastVerses(answer, list, bible), words);
    // An answer that came all at once goes out in pieces, so it appears as it is read.
    if (!shown) for (const piece of checked.text.match(/[\s\S]{1,160}(?:\s|$)/g) ?? [checked.text]) await send('delta', { text: piece });
    await send('done', {
      text: checked.text,
      refs: checked.refs,
      credits: [...credits],
      left: await allowance(db, who, !!u, now, full),
      proposals,
      next,
      ...(card && study ? { card } : {}),
      took: { ms: Date.now() - now, rounds: result.rounds, wrote: result.wrote, lookups: found.length, thinkers },
    });
    if (checked.dropped || checked.swapped || checked.removed)
      console.log('siege check', { dropped: checked.dropped, swapped: checked.swapped, removed: checked.removed, models });
  } catch (e) {
    if (e instanceof Resting) await send('error', { code: 'resting' });
    else {
      console.error('siege ask', e);
      await send('error', { code: 'server' });
    }
  }
}

export interface SermonBody {
  ask: SermonAsk;
  rich: boolean;
  lang: string;
  settings: Settings;
}

export function readSermon(raw: unknown): SermonBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  const topic = typeof b.topic === 'string' ? b.topic.trim().slice(0, 300) : '';
  const passage = typeof b.passage === 'string' && b.passage.trim() ? b.passage.trim().slice(0, 60) : null;
  if (!topic && !passage) return null;
  const audience = (AUDIENCES as readonly string[]).includes(b.audience as string) ? (b.audience as Audience) : 'church';
  const minutes = Math.min(b.kind === 'group' ? 120 : 60, Math.max(5, Math.round(Number(b.minutes) || 25)));
  const s = (b.settings ?? {}) as Record<string, unknown>;
  return {
    ask: { topic, passage, audience, minutes, kind: b.kind === 'group' ? 'group' : 'sermon' },
    rich: b.rich === true,
    lang: typeof b.lang === 'string' && LANGS.has(b.lang) ? b.lang : 'en',
    settings: { tradition: typeof s.tradition === 'string' ? s.tradition : null },
  };
}

async function sermon(request: Request, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const body = readSermon(await request.json().catch(() => null));
  if (!body) return Response.json({ error: 'bad request' }, { status: 400 });
  const db = env.DB!;
  const u = await user(env, request, now);
  if (!u) return Response.json({ error: 'sign in' }, { status: 401 });
  const tier = await tierOf(db, env, u);
  const full = tier === 'full';
  if (tier === 'free') return Response.json({ error: 'locked', signedIn: true }, { status: 403 });
  const who = await whoIs(request, u);
  const left = await allowance(db, who, true, now, full);
  if (left.sermons <= 0) return Response.json({ error: 'limit', signedIn: true, left }, { status: 429 });
  const paid = paidReady(env) && (await centsThisMonth(db, now)) < monthlyCap(env);
  if (!paid && !siteOpen(await siteUsed(db, now), true, full)) return Response.json({ error: 'resting', left }, { status: 429 });

  return start(env, request, { kind: 'sermon', body, u, who, full, paid, now, country: ((request as { cf?: { country?: string } }).cf?.country) ?? null }, ctx);
}

/** A sermon plan, ready to run here or in a SiegeJob (job.ts). */
export interface SermonJob { kind: 'sermon'; body: SermonBody; u: string; who: string; full?: boolean; paid: boolean; now: number; country: string | null }

/** Plans a sermon, telling `send` each event. */
export async function runSermon(env: SiegeEnv, job: SermonJob, send: Send, ctx?: Waits): Promise<void> {
  const { body, who, full, paid, now, country } = job;
  const db = env.DB!;
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const seen = new Map<string, string>();
  const credits = new Set<string>();
  const words = new Set<string>();
  const events = {
    status: (line: { text: string; values: Record<string, string> }) => void send('status', line),
    thread: (id: string, state: 'start' | 'end', line: { text: string; values: Record<string, string> }, mind: { from?: string[]; areas?: Area[] } = {}) => void send('thread', { id, state, ...line, ...(mind.from?.length ? { from: mind.from } : {}), ...(mind.areas ? { areas: mind.areas } : {}) }),
    looked: (_name: string, r: unknown) => collect(r, seen, credits, words),
  };
  const system = systemPrompt(list);
  const asked = { lang: body.lang, settings: body.settings, ask: body.ask, today: new Date(now).toISOString().slice(0, 10) };
  let note = body.ask.kind === 'group' ? groupNote(asked) : sermonNote(asked);
  const tools = { db: bible, country };
  try {
    await count(db, who, 'sermons', now);
    // A sermon always gets the deep swarm first.
    const research = researchNote(await swarm(`${body.ask.passage ?? ''} ${body.ask.topic}`, null, tools, list, events, true));
    if (research) note = `${note}\n\n${research}`;
    let text = '';
    if (paid) {
      try {
        const r = await runPaidLoop({ env, system, messages: [{ role: 'user', content: note }], tools, books: list, rounds: body.rich ? 10 : 8, maxTokens: body.rich ? 16000 : 12000, events, rich: body.rich });
        ctx?.waitUntil(addCents(db, r.cents, now));
        text = r.text;
      } catch (e) {
        const spent = (e as { spent?: number }).spent;
        if (spent) ctx?.waitUntil(addCents(db, spent, now));
        if (!(e instanceof PaidFailed)) throw e;
        console.error('siege sermon paid', String(e.message).slice(0, 300));
      }
    }
    // The free models: the deeper one first, then the everyday one.
    for (const model of text.trim() ? [] : [env.SIEGE_MODEL_DEEP, env.SIEGE_MODEL].filter((m): m is string => !!m)) {
      if (!siteOpen(await siteUsed(db, now), true, full)) throw new Resting('allowance');
      try {
        const r = await runLoop({
          ai: env.AI!,
          model,
          messages: [{ role: 'system', content: system }, { role: 'user', content: note }],
          tools,
          books: list,
          rounds: 8,
          maxTokens: 4000,
          events,
          think: true,
        });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        text = r.text;
        if (text.trim()) break;
      } catch (e) {
        if (e instanceof Resting) throw e;
        console.error('siege sermon free', model, String((e as Error)?.message ?? e).slice(0, 300));
      }
    }
    if (!text.trim()) {
      await send('error', { code: 'empty' });
      return;
    }
    await send('status', { text: 'Checking every verse…', values: {} });
    const checked = check(text, list, seen, await lastVerses(text, list, bible), words);
    for (const piece of checked.text.match(/[\s\S]{1,160}(?:\s|$)/g) ?? [checked.text]) await send('delta', { text: piece });
    await send('done', { text: checked.text, refs: checked.refs, credits: [...credits], left: await allowance(db, who, true, now, full) });
  } catch (e) {
    if (e instanceof Resting) await send('error', { code: 'resting' });
    else {
      console.error('siege sermon', e);
      await send('error', { code: 'server' });
    }
  }
}

/**
 * A study path on a topic: counts as one question. Not streamed; the page
 * shows Siege at work until it comes back.
 */
async function buildPath(request: Request, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const body = readPathBody(await request.json().catch(() => null));
  if (!body) return Response.json({ error: 'bad request' }, { status: 400 });
  const db = env.DB!;
  const u = await user(env, request, now);
  const tier = await tierOf(db, env, u);
  const full = tier === 'full';
  const who = await whoIs(request, u);
  const left = await allowance(db, who, !!u, now, full);
  if (left.asks <= 0) return Response.json({ error: 'limit', signedIn: !!u, left }, { status: 429 });
  if (!siteOpen(await siteUsed(db, now), !!u, full)) return Response.json({ error: 'resting', left }, { status: 429 });
  if (inDangerText(body.topic)) return Response.json({ error: 'empty' }, { status: 422 });
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const seen = new Map<string, string>();
  const credits = new Set<string>();
  const words = new Set<string>();
  const events = { status: () => {}, thread: () => {}, looked: (_name: string, r: unknown) => collect(r, seen, credits, words) };
  const tools = { db: bible, country: null };
  let note = pathNote(body);
  try {
    await count(db, who, 'asks', now);
    const research = researchNote(await runThreads(plan(body.topic, null, list, false), tools, list, events));
    if (research) note = `${note}\n\n${research}`;
    const unlocked = tier !== 'free';
    const everyday = env.SIEGE_MODEL ?? '@cf/google/gemma-4-26b-a4b-it';
    for (const model of [...new Set((unlocked ? [env.SIEGE_MODEL_DEEP, everyday] : [everyday]).filter((m): m is string => !!m))]) {
      try {
        const r = await runLoop({ ai: env.AI!, model, messages: [{ role: 'system', content: systemPrompt(list) }, { role: 'system', content: APP_TASK }, { role: 'user', content: note }], tools, books: list, rounds: 2, maxTokens: 3000, events });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        const built = parsePath(check(r.text, list, seen, await lastVerses(r.text, list, bible), words).text, list);
        if (built.steps.length >= 2) {
          return Response.json({ ...built, credits: [...credits], left: await allowance(db, who, !!u, now, full) }, { headers: { 'cache-control': 'no-store' } });
        }
      } catch (e) {
        if (e instanceof Resting) throw e;
        console.error('siege path', model, String((e as Error)?.message ?? e).slice(0, 300));
      }
    }
    return Response.json({ error: 'empty' }, { status: 503 });
  } catch (e) {
    if (e instanceof Resting) return Response.json({ error: 'resting' }, { status: 429 });
    console.error('siege path', e);
    return Response.json({ error: 'server' }, { status: 500 });
  }
}

const EXTRAS = new Set(['/translate', '/see', '/outline']);
const STUDIO = new Set(['/trial', '/spar', '/course', '/lesson', '/exam']);

/** What each part of the studio asks for, and how it is read back. Null when the request makes no sense. */
function studioAsk(path: string, raw: unknown, list: Book[]): { note: string; about: string; deep: boolean; most: number; read: (text: string) => object | null } | null {
  if (path === '/trial') {
    const b = studio.readTrial(raw);
    return b && { note: studio.trialNote(b), about: b.question, deep: true, most: 3500, read: (x) => studio.parseTrial(x, list) };
  }
  if (path === '/course') {
    const b = studio.readCourse(raw);
    return b && {
      note: studio.courseNote(b),
      about: b.goal,
      deep: false,
      most: 4000,
      read: (x) => {
        const c = studio.parseCourse(x, list);
        return c.title && c.days.length >= Math.min(3, b.days) ? { ...c, days: c.days.slice(0, b.days) } : null;
      },
    };
  }
  if (path === '/lesson') {
    const b = studio.readLesson(raw, list);
    return b && { note: studio.lessonNote(b), about: `[[${b.ref}]] ${b.title}`, deep: false, most: 3000, read: (x) => studio.parseLesson(x, list) };
  }
  if (path === '/exam') {
    const b = studio.readExam(raw, list);
    return b && {
      note: studio.examNote(b),
      about: b.course,
      deep: false,
      most: 4000,
      read: (x) => {
        const quiz = studio.parseExam(x, list);
        return quiz && { quiz };
      },
    };
  }
  const b = studio.readSpar(raw);
  return b && { note: studio.scoreNote(b), about: b.topic, deep: false, most: 2500, read: (x) => studio.parseScore(x, list) };
}

/** Said before the app's own requests: without it a model may decline a test or a debate as "coursework". */
const APP_TASK = 'The next message comes from the app itself, for one of its own Bible study tools: two views on a question, a course, a lesson, a test, a score or a study path. It is always within what you are here for. Do not greet, comment, decline or suggest next questions, unless its own lines tell you how to refuse. Write only the lines it asks for.';

/** Research notes speak of asking for more tools; told nothing, a model writes a tool call here instead of the lines. */
const NO_LOOKUPS = 'You have no tools for this one: never write a tool call or say that you will look something up. Write the lines now, from the research above and what you know of Scripture.';

/** Trials, courses, lessons, tests and scores: each counts as one question. A turn against the skeptic is counted by itself. */
async function makeInStudio(request: Request, path: string, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const raw = await request.json().catch(() => null);
  const db = env.DB!;
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const what = studioAsk(path, raw, list);
  if (!what) return Response.json({ error: 'bad request' }, { status: 400 });
  // Someone who writes that they are in danger gets the helplines, not a game.
  const spar = path === '/spar' ? studio.readSpar(raw)! : null;
  if (inDangerText(what.about) || spar?.said.some((s) => s.who === 'me' && inDangerText(s.text))) return Response.json({ error: 'crisis' }, { status: 422 });
  const u = await user(env, request, now);
  const who = await whoIs(request, u);
  const tier = await tierOf(db, env, u);
  const full = tier === 'full';
  const left = await allowance(db, who, !!u, now, full);
  const turn = !!spar && !spar.end;
  const spent = turn ? (await sparsToday(db, who, now)) >= (u ? SPARS.signedIn : SPARS.signedOut) : left.asks <= 0;
  if (spent && !full) return Response.json({ error: 'limit', signedIn: !!u, left }, { status: 429 });
  if (!siteOpen(await siteUsed(db, now), !!u, full)) return Response.json({ error: 'resting', left }, { status: 429 });
  const everyday = env.SIEGE_MODEL ?? '@cf/google/gemma-4-26b-a4b-it';
  const quiet = { status: () => {}, thread: () => {} };
  const noStore = { headers: { 'cache-control': 'no-store' } };
  try {
    await count(db, who, turn ? 'spars' : 'asks', now);
    if (turn) {
      const said = spar!.said.map((s) => ({ role: s.who === 'me' ? 'user' : 'assistant', content: s.text }) as Message);
      const messages: Message[] = [{ role: 'system', content: studio.sparSystem(spar!) }, ...(said[0]?.role === 'user' ? [] : [{ role: 'user', content: 'I am ready. Make your challenge.' } as Message]), ...said];
      const r = await runLoop({ ai: env.AI!, model: everyday, messages, tools: { db: bible, country: null }, books: list, rounds: 0, maxTokens: 1200, events: { ...quiet, looked: () => {} } });
      ctx?.waitUntil(addSiteUse(db, r.neurons, now));
      const text = check(r.text, list, new Map(), await lastVerses(r.text, list, bible), new Set()).text.replace(/^\s*(SKEPTIC|SIEGE)\s*:\s*/i, '').trim();
      return text ? Response.json({ text }, noStore) : Response.json({ error: 'empty' }, { status: 503 });
    }
    const seen = new Map<string, string>();
    const credits = new Set<string>();
    const known = new Set<string>();
    const events = { ...quiet, looked: (_name: string, r: unknown) => collect(r, seen, credits, known) };
    const tools = { db: bible, country: null };
    const weighed = path === '/trial' ? studio.readTrial(raw) : null;
    const sort = async () => {
      if (!weighed) return;
      if (studio.plainlyCore(weighed.question)) {
        what.note = studio.confessedNote(weighed);
        return;
      }
      try {
        const r = await runLoop({ ai: env.AI!, model: everyday, messages: [{ role: 'user', content: studio.sortNote(weighed) }], tools, books: list, rounds: 0, maxTokens: 12, events: { ...quiet, looked: () => {} } });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        if (studio.isCore(r.text)) what.note = studio.confessedNote(weighed);
      } catch (e) {
        if (e instanceof Resting) throw e;
      }
    };
    const [looked] = await Promise.all([runThreads(plan(what.about, null, list, what.deep), tools, list, events), sort()]);
    const research = researchNote(looked);
    const unlocked = tier !== 'free';
    // The passages a view rests on are read, and each line about them written again with their words in view.
    const proveTrial = async (made: object) => {
      const m = made as Partial<studio.Trial & studio.Confessed>;
      const views = m.sides ? m.sides.map((s) => ({ view: `${s.name}. ${s.opening}`, of: s })) : m.evidence ? [{ view: m.core ?? '', of: m as studio.Confessed }] : [];
      if (!views.length) return;
      try {
        const items = views.flatMap((v) => v.of.evidence.map((e) => ({ ...e, view: v.view })));
        const read = await runThreads(items.map((e) => ({ name: 'get_passage', input: { ref: e.ref } })), tools, list, quiet as never);
        const words = read.map((x) => ((x.result as { verses?: { text: string }[] }).verses ?? []).map((v) => v.text).join(' '));
        const r = await runLoop({ ai: env.AI!, model: everyday, messages: [{ role: 'system', content: APP_TASK }, { role: 'user', content: studio.proofNote(items.map((e, i) => ({ ...e, words: words[i] })), (raw as { lang?: string })?.lang ?? 'en') }], tools, books: list, rounds: 0, maxTokens: 900, events });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        const lists = studio.readProof(r.text, views.map((v) => v.of.evidence), list);
        views.forEach((v, i) => (v.of.evidence = lists[i]));
      } catch (e) {
        console.error('siege proof', String((e as Error)?.message ?? e).slice(0, 200));
      }
    };
    // Now and then a model strays from the shape asked for: it gets a second try.
    let saw = '';
    for (const model of [unlocked ? (env.SIEGE_MODEL_DEEP ?? everyday) : everyday, everyday]) {
      try {
        const r = await runLoop({ ai: env.AI!, model, messages: [{ role: 'system', content: systemPrompt(list) }, { role: 'system', content: APP_TASK }, ...(research ? [{ role: 'system', content: research } as Message] : []), { role: 'system', content: NO_LOOKUPS }, { role: 'user', content: what.note }], tools, books: list, rounds: 0, maxTokens: what.most, events });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        const made = what.read(check(r.text, list, seen, await lastVerses(r.text, list, bible), known).text);
        if (!made) saw = r.text.slice(0, 160);
        if (!made) console.error('siege studio unread', path, model, r.wrote, studio.keysIn(r.text), r.text.slice(0, 400));
        if (made && path === '/trial') await proveTrial(made);
        if (made) return Response.json({ ...made, took: { ms: Date.now() - now, rounds: r.rounds, wrote: r.wrote }, credits: [...credits], left: await allowance(db, who, !!u, now, full) }, noStore);
      } catch (e) {
        if (e instanceof Resting) throw e;
        console.error('siege studio', path, model, String((e as Error)?.message ?? e).slice(0, 300));
      }
    }
    return Response.json({ error: 'empty', saw }, { status: 503 });
  } catch (e) {
    if (e instanceof Resting) return Response.json({ error: 'resting' }, { status: 429 });
    console.error('siege studio', e);
    return Response.json({ error: 'server' }, { status: 500 });
  }
}

interface DevotionalFiles {
  get(key: string): Promise<{ text(): Promise<string> } | null>;
  put(key: string, value: string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
}

/**
 * The devotional for a day (?day=YYYY-MM-DD&lang=en): written by Siege the
 * first time anyone asks, then kept. Only days near today can be written, so
 * nobody can ask for a year of them at once.
 */
async function devotional(request: Request, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  const url = new URL(request.url);
  const day = url.searchParams.get('day') ?? '';
  const lang = LANGS.has(url.searchParams.get('lang') ?? '') ? url.searchParams.get('lang')! : 'en';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return Response.json({ error: 'bad request' }, { status: 400 });
  const files = env.FILES as DevotionalFiles | undefined;
  if (!files) return Response.json({ error: 'off' }, { status: 503 });
  const key = `devotionals/${lang}/${day}.json`;
  const kept = await files.get(key);
  const headers = { 'cache-control': 'public, max-age=3600' };
  if (kept) return new Response(await kept.text(), { headers: { ...headers, 'content-type': 'application/json' } });
  const away = Math.abs(Date.parse(`${day}T12:00:00Z`) - now) / 86400000;
  if (!(away <= 1.6)) return Response.json({ error: 'not yet' }, { status: 404 });
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const db = env.DB!;
  if (!siteOpen(await siteUsed(db, now), true)) return Response.json({ error: 'resting' }, { status: 429 });
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const seen = new Map<string, string>();
  const credits = new Set<string>();
  const words = new Set<string>();
  const events = { status: () => {}, thread: () => {}, looked: (_name: string, r: unknown) => collect(r, seen, credits, words) };
  const tools = { db: bible, country: null };
  const note = devotionalNote(day, lang);
  let text = '';
  try {
    const research = researchNote(await runThreads(plan(passageFor(day), null, list, false), tools, list, events));
    const ask = research ? `${note}\n\n${research}` : note;
    for (const model of [env.SIEGE_MODEL_DEEP, env.SIEGE_MODEL].filter((m): m is string => !!m)) {
      try {
        const r = await runLoop({ ai: env.AI!, model, messages: [{ role: 'system', content: systemPrompt(list) }, { role: 'user', content: ask }], tools, books: list, rounds: 5, maxTokens: 2500, events, think: true });
        ctx?.waitUntil(addSiteUse(db, r.neurons, now));
        text = splitNext(r.text).text;
        if (text.trim()) break;
      } catch (e) {
        if (e instanceof Resting) throw e;
        console.error('devotional model', model, String((e as Error)?.message ?? e).slice(0, 300));
      }
    }
  } catch (e) {
    console.error('devotional', e);
    return Response.json({ error: 'resting' }, { status: 429 });
  }
  if (!text.trim()) return Response.json({ error: 'empty' }, { status: 503 });
  const checked = check(text, list, seen, await lastVerses(text, list, bible), words);
  const { title, body } = splitTitle(checked.text);
  const out: Devotional = { day, lang, passage: passageFor(day), title, text: body, credits: [...credits], made: now };
  const json = JSON.stringify(out);
  ctx?.waitUntil(files.put(key, json, { httpMetadata: { contentType: 'application/json' } }));
  return new Response(json, { headers: { ...headers, 'content-type': 'application/json' } });
}

/** Keeps the text of every verse a lookup returned, and the credits to show. */
/** The Bible for one question's lookups: past `most` reads a lookup fails on its own, so there is always room to finish the answer. */
function sparing(db: Db, most: number): Db {
  let used = 0;
  return {
    prepare: (sql) => {
      if (++used > most) throw new ToolError('Enough has been looked up. Answer with what you have.');
      return db.prepare(sql);
    },
  };
}

function collect(result: unknown, seen: Map<string, string>, credits: Set<string>, words?: Set<string>) {
  if (!result || typeof result !== 'object') return;
  const r = result as Record<string, unknown>;
  const other = typeof r.translation === 'string' && r.translation.length <= 3;
  for (const key of ['verses', 'found', 'related', 'sample_verses']) {
    const list = r[key];
    if (!Array.isArray(list) || other) continue;
    for (const v of list) if (v && typeof v.ref === 'string' && typeof v.text === 'string') seen.set(v.ref, v.text);
  }
  if (Array.isArray(r.notes)) for (const n of r.notes) if (n && typeof n.source === 'string' && n.source !== 'Tyndale') credits.add(n.source);
  if (words) {
    if (typeof r.strong === 'string') words.add(r.strong);
    if (Array.isArray(r.words)) for (const w of r.words) if (w && typeof w.strong === 'string') words.add(w.strong);
  }
  if (typeof r.credit === 'string') credits.add(r.credit);
  if (typeof r.source === 'string') credits.add(r.source);
}

export type { Book };
