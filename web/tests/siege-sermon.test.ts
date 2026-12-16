// Sermon plans: unlocked accounts only, the paid service first (when its secrets are
// set and the month is under its cap), the free models when it fails.
import { describe, it, expect, beforeAll } from 'vitest';
import { siegeDb } from './siegedb';
import { fakeD1 } from './d1';
import { books, type Book, type Db } from '../worker/siege/tools';
import { siege, readSermon } from '../worker/siege/index';
import { runPaidLoop, cents, price } from '../worker/siege/paid';
import { sermonNote } from '../worker/siege/prompt';
import { sha256 } from '../worker/account';
import type { AiBinding } from '../worker/siege/model';

let bible: Db;
let list: Book[];
beforeAll(async () => {
  bible = siegeDb();
  list = await books(bible);
}, 120_000);

const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789';
async function signedIn(db: any, unlocked = true) {
  await db.prepare("INSERT INTO users (id, name, colour, created, seen) VALUES ('u1', 'A', 0, 0, 0)").run();
  await db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').bind('s1', await sha256(TOKEN), 'u1', 'test', Date.now(), Date.now()).run();
  if (unlocked) await db.prepare("INSERT INTO siege_access (user, note, granted) VALUES ('u1', '', 0)").run();
}

const PLAN = '## Hope that holds\n\n**Big idea:** God works in all things.\n\n[[q:ROM.8.28]]\n\n## Introduction\nWe all wait.';

function freeAi(): AiBinding & { calls: number } {
  return { calls: 0, async run() { this.calls++; return { choices: [{ message: { content: PLAN } }], usage: { prompt_tokens: 100, completion_tokens: 100 } }; } };
}

/** A pretend paid service: first a lookup, then the plan. */
function paidService(fail = false) {
  const sent: any[] = [];
  const answers = [
    { content: [{ type: 'text', text: 'Let me read it.' }, { type: 'tool_use', id: 't1', name: 'get_passage', input: { ref: 'ROM.8.28' } }], stop_reason: 'tool_use', usage: { input_tokens: 2000, output_tokens: 100 } },
    { content: [{ type: 'text', text: PLAN }], stop_reason: 'end_turn', usage: { input_tokens: 4000, output_tokens: 1500 } },
  ];
  const fetcher = (async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    if (fail) return new Response('overloaded', { status: 529 });
    return Response.json(answers.shift());
  }) as typeof fetch;
  return { sent, fetcher };
}

const PAID = { SIEGE_API_URL: 'https://paid.example/v1/messages', SIEGE_API_KEY: 'k', SIEGE_API_HEADERS: '{"x-version":"1"}', SIEGE_MODEL_SERMON: 'm', SIEGE_PRICE_SERMON: '0.10,0.50' };

describe('the paid service', () => {
  it('runs lookups in the messages shape and counts the cost', async () => {
    const svc = paidService();
    const r = await runPaidLoop({ env: PAID, system: 'sys', messages: [{ role: 'user', content: 'plan' }], tools: { db: bible, country: null }, books: list, rounds: 4, maxTokens: 1000, events: { status() {}, looked() {} }, fetcher: svc.fetcher });
    expect(r.text).toBe(PLAN);
    expect(svc.sent[0].tools.length).toBeGreaterThan(5);
    const back = svc.sent[1].messages;
    expect(back[1].content[1]).toMatchObject({ type: 'tool_use', id: 't1' });
    expect(back[2].content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
    expect(r.cents).toBeCloseTo(cents(price(PAID), 6000, 1600));
  });

  it('uses the richer model when asked and it is set', async () => {
    const svc = paidService();
    const env = { ...PAID, SIEGE_MODEL_SERMON_RICH: 'rich', SIEGE_PRICE_SERMON_RICH: '2,10' };
    const r = await runPaidLoop({ env, system: 'sys', messages: [{ role: 'user', content: 'plan' }], tools: { db: bible, country: null }, books: list, rounds: 4, maxTokens: 1000, events: { status() {}, looked() {} }, fetcher: svc.fetcher, rich: true });
    expect(svc.sent[0].model).toBe('rich');
    expect(r.cents).toBeCloseTo(cents([2, 10], 6000, 1600));
  });
});

describe('the sermon route', () => {
  const plan = (e: any, cookie = true) =>
    siege(
      new Request('https://x/StudyBible/api/siege/sermon', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(cookie ? { cookie: `b4l_session=${TOKEN}` } : {}) },
        body: JSON.stringify({ topic: 'hope', passage: 'ROM.8.28', audience: 'youth', minutes: 20, lang: 'en' }),
      }),
      '/sermon',
      e,
    );
  const read = async (r: Response) => (await r.text()).split('\n\n').filter((x) => x.startsWith('data: ')).map((x) => JSON.parse(x.slice(6)));

  it('reads the request', () => {
    expect(readSermon({ topic: 'x', rich: true })?.rich).toBe(true);
    expect(readSermon({ topic: 'x', minutes: 999, audience: 'aliens' })?.ask).toEqual({ topic: 'x', passage: null, audience: 'church', minutes: 60, kind: 'sermon' });
    expect(readSermon({ topic: ' ' })).toBeNull();
    expect(sermonNote({ lang: 'de', settings: {}, ask: { topic: 'hope', passage: null, audience: 'youth', minutes: 20 }, today: '2026-12-15' })).toContain('German');
  });

  it('needs an account', async () => {
    const e = { BIBLE: bible as never, DB: fakeD1() as never, AI: freeAi(), SIEGE_MODEL: 'free' };
    expect((await plan(e, false)).status).toBe(401);
  });

  it('needs the account unlocked', async () => {
    const db = fakeD1();
    await signedIn(db, false);
    const r = await plan({ BIBLE: bible as never, DB: db as never, AI: freeAi(), SIEGE_MODEL: 'free' });
    expect(r.status).toBe(403);
    expect(await r.json()).toMatchObject({ error: 'locked' });
  });

  it('plans on the free models without the paid secrets', async () => {
    const db = fakeD1();
    await signedIn(db);
    const ai = freeAi();
    const out = await read(await plan({ BIBLE: bible as never, DB: db as never, AI: ai, SIEGE_MODEL: 'free' }));
    expect(out.at(-1)).toMatchObject({ type: 'done', text: PLAN });
    expect(out.at(-1).left.sermons).toBe(2);
    expect(ai.calls).toBe(1);
  });

  it('falls back to the free models when the paid service fails', async () => {
    const db = fakeD1();
    await signedIn(db);
    const ai = freeAi();
    const real = globalThis.fetch;
    globalThis.fetch = paidService(true).fetcher;
    try {
      const out = await read(await plan({ BIBLE: bible as never, DB: db as never, AI: ai, SIEGE_MODEL: 'free', ...PAID }));
      expect(out.at(-1)).toMatchObject({ type: 'done', text: PLAN });
      expect(ai.calls).toBe(1);
    } finally {
      globalThis.fetch = real;
    }
  });
});
