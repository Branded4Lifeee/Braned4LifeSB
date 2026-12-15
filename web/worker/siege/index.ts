// Siege, the Bible teacher built into the site and app (notes/SIEGE.md): its
// routes under /StudyBible/api/siege/.
//
//   GET  /status      whether Siege is on here, and what is left today
//   POST /ask         a question; answers as a stream of server-sent events:
//                     crisis, status, delta, done, error (see notes/SIEGE.md)
//
// Nothing a person asks is stored: the conversation is kept on their device
// and sent with each question. Only daily counts are kept, for fair use.
import { books, type Book, type Db } from './tools';
import { runLoop, Resting, type AiBinding, type Message } from './model';
import { check, lastVerses } from './check';
import { systemPrompt, requestNote, type Settings } from './prompt';
import { allowance, count, whoIs, siteUsed, addSiteUse, siteOpen } from './guard';
import { currentSession, type D1Database } from '../account';
import { needsUrgentHelp } from '../../src/lib/feelings';

export interface SiegeEnv {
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
}

const MOST_CHARACTERS = 4000;
const MOST_HISTORY = 12;
const LANGS = new Set(['en', 'es', 'de', 'fr', 'it', 'vi']);

/** Other languages' words for danger, beside the English of needsUrgentHelp. */
const DANGER = /suicid|selbstmord|mich umbringen|nicht mehr leben|quitarme la vida|matarme|me tuer|en finir|uccidermi|farla finita|tự tử|muốn chết|không muốn sống/i;

export const inDanger = (text: string) => needsUrgentHelp(text) || DANGER.test(text);

const ready = (env: SiegeEnv) => !!env.BIBLE && !!env.AI && !!env.DB && env.SIEGE !== 'off';

async function user(env: SiegeEnv, request: Request, now: number): Promise<string | null> {
  if (!env.DB) return null;
  try {
    return (await currentSession(env.DB, request, now))?.user ?? null;
  } catch {
    return null;
  }
}

export async function siege(request: Request, path: string, env: SiegeEnv, ctx?: Waits, now = Date.now()): Promise<Response> {
  if (path === '/status' && request.method === 'GET') {
    if (!ready(env)) return Response.json({ on: false, bible: !!env.BIBLE });
    try {
      const list = await books(env.BIBLE as unknown as Db);
      const u = await user(env, request, now);
      const who = await whoIs(request, u);
      const left = await allowance(env.DB!, who, !!u, now);
      const open = siteOpen(await siteUsed(env.DB!, now), !!u);
      return Response.json({ on: list.length > 0, bible: true, signedIn: !!u, left, resting: !open }, { headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      console.error('siege status', e);
      return Response.json({ on: false, bible: false });
    }
  }
  if (path === '/ask' && request.method === 'POST') return ask(request, env, ctx, now);
  return new Response('Not found', { status: 404 });
}

interface AskBody {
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
    },
  };
}

/** The part of the Worker's context Siege uses. */
interface Waits {
  waitUntil(p: Promise<unknown>): void;
}

const sse = (type: string, data: Record<string, unknown> = {}) => `data: ${JSON.stringify({ type, ...data })}\n\n`;

async function ask(request: Request, env: SiegeEnv, ctx: Waits | undefined, now: number): Promise<Response> {
  if (!ready(env)) return Response.json({ error: 'off' }, { status: 503 });
  const body = readAsk(await request.json().catch(() => null));
  if (!body) return Response.json({ error: 'bad request' }, { status: 400 });
  const db = env.DB!;
  const u = await user(env, request, now);
  const who = await whoIs(request, u);
  const left = await allowance(db, who, !!u, now);
  if (left.asks <= 0) return Response.json({ error: 'limit', signedIn: !!u, left }, { status: 429 });
  if (!siteOpen(await siteUsed(db, now), !!u)) return Response.json({ error: 'resting', left }, { status: 429 });

  const question = body.messages[body.messages.length - 1].content;
  const country = ((request as { cf?: { country?: string } }).cf?.country) ?? null;
  const bible = env.BIBLE as unknown as Db;
  const list = await books(bible);
  const deeper = body.mode === 'deeper';
  const model = (deeper ? env.SIEGE_MODEL_DEEP : env.SIEGE_MODEL) ?? env.SIEGE_MODEL ?? '@cf/google/gemma-4-26b-a4b-it';

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const send = (type: string, data: Record<string, unknown> = {}) => writer.write(enc.encode(sse(type, data))).catch(() => {});

  const work = (async () => {
    try {
      if (inDanger(question)) await send('crisis', { country });
      const messages: Message[] = [
        { role: 'system', content: systemPrompt(list) },
        ...body.messages.map((m) => ({ role: m.role, content: m.content }) as Message),
      ];
      // The note for this request goes just before the newest question.
      const note = requestNote({ lang: body.lang!, settings: body.settings!, from: body.from, deeper, today: new Date(now).toISOString().slice(0, 10) });
      messages.splice(messages.length - 1, 0, { role: 'system', content: note });
      const seen = new Map<string, string>();
      const credits = new Set<string>();
      const words = new Set<string>();
      await count(db, who, 'asks', now);
      const result = await runLoop({
        ai: env.AI!,
        model,
        messages,
        tools: { db: bible, country },
        books: list,
        rounds: deeper ? 8 : 5,
        maxTokens: deeper ? 2500 : 1400,
        events: {
          status: (line) => void send('status', line),
          looked: (_name, r) => collect(r, seen, credits, words),
        },
      });
      ctx?.waitUntil(addSiteUse(db, result.neurons, now));
      if (!result.text.trim()) {
        await send('error', { code: 'empty' });
        return;
      }
      const checked = check(result.text, list, seen, await lastVerses(result.text, list, bible), words);
      // The answer goes out in pieces, so it appears as it is read.
      for (const piece of checked.text.match(/[\s\S]{1,160}(?:\s|$)/g) ?? [checked.text]) await send('delta', { text: piece });
      await send('done', {
        text: checked.text,
        refs: checked.refs,
        credits: [...credits],
        left: await allowance(db, who, !!u, now),
      });
      if (checked.dropped || checked.swapped || checked.removed)
        console.log('siege check', { dropped: checked.dropped, swapped: checked.swapped, removed: checked.removed, model });
    } catch (e) {
      if (e instanceof Resting) await send('error', { code: 'resting' });
      else {
        console.error('siege ask', e);
        await send('error', { code: 'server' });
      }
    } finally {
      await writer.close().catch(() => {});
    }
  })();
  ctx?.waitUntil(work);
  return new Response(readable, {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
  });
}

/** Keeps the text of every verse a lookup returned, and the credits to show. */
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
