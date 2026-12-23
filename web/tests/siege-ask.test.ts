// Siege's answers: the model loop with a pretend model that calls the real
// lookups, the check on verse tokens and quotations, fair-use limits, and the
// stream the site reads.
import { describe, it, expect, beforeAll } from 'vitest';
import { siegeDb } from './siegedb';
import { fakeD1 } from './d1';
import { books, type Book, type Db } from '../worker/siege/tools';
import { check } from '../worker/siege/check';
import { readTurn, runLoop, neurons, Resting, type AiBinding } from '../worker/siege/model';
import { siege, inDanger } from '../worker/siege/index';
import { LIMITS } from '../worker/siege/guard';
import { systemPrompt, requestNote } from '../worker/siege/prompt';
import { sha256 } from '../worker/account';

let bible: Db;
let list: Book[];
beforeAll(async () => {
  bible = siegeDb();
  list = await books(bible);
}, 120_000);

/** A pretend model: each call returns the next of the given answers, and records what it was sent. */
function fakeAi(turns: unknown[]): AiBinding & { sent: any[] } {
  const sent: any[] = [];
  return {
    sent,
    async run(_model, input) {
      sent.push(input);
      const next = turns.shift();
      if (next instanceof Error) throw next;
      return next ?? { choices: [{ message: { content: 'No more answers.' } }] };
    },
  };
}
const call = (name: string, args: Record<string, unknown>, id = 'c1') => ({
  choices: [{ message: { content: null, tool_calls: [{ id, type: 'function', function: { name, arguments: JSON.stringify(args) } }] } }],
  usage: { prompt_tokens: 2000, completion_tokens: 50 },
});
const say = (text: string) => ({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 3000, completion_tokens: 300 } });

describe('reading the model', () => {
  it('reads chat-completion answers and the older shape', () => {
    expect(readTurn(call('get_passage', { ref: 'JHN.3.16' })).calls).toEqual([{ id: 'c1', name: 'get_passage', input: { ref: 'JHN.3.16' } }]);
    expect(readTurn({ response: 'Hello', tool_calls: [{ name: 'topic', arguments: { term: 'grace' } }] })).toMatchObject({
      text: 'Hello',
      calls: [{ name: 'topic', input: { term: 'grace' } }],
    });
  });

  it('counts neurons', () => {
    expect(neurons('@cf/google/gemma-4-26b-a4b-it', 1_000_000, 0)).toBe(9091);
  });
});

describe('the loop', () => {
  it('runs the lookups the model asks for, then answers', async () => {
    const ai = fakeAi([call('get_passage', { ref: 'JHN.3.16' }), say('God loved the world [[JHN.3.16]].')]);
    const lines: string[] = [];
    const looked: unknown[] = [];
    const r = await runLoop({
      ai,
      model: 'm',
      messages: [{ role: 'user', content: 'What does John 3:16 mean?' }],
      tools: { db: bible },
      books: list,
      rounds: 5,
      maxTokens: 500,
      events: { status: (l) => lines.push(l.values.ref ?? l.text), looked: (_n, x) => looked.push(x) },
    });
    expect(r.text).toMatch(/JHN\.3\.16/);
    // Thinking, then the lookup, then thinking again with what it found.
    expect(lines).toEqual(['Thinking…', 'John 3:16', 'Thinking…']);
    expect(JSON.stringify(looked)).toMatch(/For God so loved/);
    // The second request carries the tool's answer.
    expect(ai.sent[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'c1' });
  });

  it('makes the model answer after the last round, without tools', async () => {
    const ai = fakeAi([call('topic', { term: 'grace' }), call('topic', { term: 'mercy' }), say('Grace is a gift.')]);
    const r = await runLoop({ ai, model: 'm', messages: [{ role: 'user', content: 'grace?' }], tools: { db: bible }, books: list, rounds: 2, maxTokens: 500, events: { status() {}, looked() {} } });
    expect(r.text).toBe('Grace is a gift.');
    expect(ai.sent[2].tools).toBeUndefined();
  });

  it('rests when the daily allowance is used up', async () => {
    const ai = fakeAi([new Error('3036: You have used up your daily free allocation of 10,000 neurons')]);
    await expect(
      runLoop({ ai, model: 'm', messages: [{ role: 'user', content: 'x' }], tools: { db: bible }, books: list, rounds: 2, maxTokens: 100, events: { status() {}, looked() {} } }),
    ).rejects.toBeInstanceOf(Resting);
  });
});

describe('the check', () => {
  it('keeps real references, turns wrong ones into words', () => {
    const c = check('See [[ROM.8.28]] and ⟦q:JHN.3.16⟧ and [[ROM.99.1]] and [[w:g0026]].', list, new Map());
    expect(c.text).toBe('See [[ROM.8.28]] and [[q:JHN.3.16]] and ROM 99 1 and [[w:G26]].');
    const only = check('Love is [[w:G26]], not [[w:G5230]].', list, new Map(), undefined, new Set(['G26']));
    expect(only.text).toBe('Love is [[w:G26]], not .');
    expect(c.refs).toEqual(['ROM.8.28', 'JHN.3.16']);
    expect(c.dropped).toBe(1);
  });

  it('swaps a typed quotation for the real verse', () => {
    const verses = new Map([['JHN.3.16', 'For God so loved the world that He gave His one and only Son, that everyone who believes in Him shall not perish but have eternal life.']]);
    const c = check('Jesus said, "For God so loved the world that He gave His one and only Son" and more.', list, verses);
    expect(c.text).toContain('[[q:JHN.3.16]]');
    expect(c.swapped).toBe(1);
  });

  it('does not quote long passages in full', () => {
    expect(check('[[q:PSA.119.1-40]]', list, new Map()).text).toBe('[[PSA.119.1-40]]');
  });

  it('takes out sentences that speak for God', () => {
    const c = check('God told me that you should move. Pray about it.', list, new Map());
    expect(c.text).toBe('Pray about it.');
    expect(c.removed).toBe(1);
  });
});

describe('the prompt', () => {
  it('lists the book codes and the rules', () => {
    const p = systemPrompt(list);
    expect(p).toContain('JHN=John');
    expect(p).toMatch(/Never quote Scripture from memory/);
    expect(requestNote({ lang: 'es', settings: { tradition: 'baptist' }, deeper: false, today: '2026-12-15' })).toMatch(/Spanish.*baptist/);
  });

  it('notices danger in several languages', () => {
    expect(inDanger("I don't want to live anymore")).toBe(true);
    expect(inDanger('ya no quiero vivir, quiero matarme')).toBe(true);
    expect(inDanger('What does Romans 8 mean?')).toBe(false);
  });
});

// The routes, with the accounts database and a pretend model.
function env(ai: AiBinding) {
  return { BIBLE: bible as never, DB: fakeD1() as never, AI: ai, SIEGE_MODEL: '@cf/google/gemma-4-26b-a4b-it' };
}
const ask = (e: ReturnType<typeof env>, content: string, ip = '1.2.3.4') =>
  siege(
    new Request('https://x/StudyBible/api/siege/ask', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
      body: JSON.stringify({ messages: [{ role: 'user', content }], lang: 'en' }),
    }),
    '/ask',
    e,
  );
async function events(r: Response) {
  const text = await r.text();
  return text
    .split('\n\n')
    .filter((x) => x.startsWith('data: '))
    .map((x) => JSON.parse(x.slice(6)));
}

describe('the routes', () => {
  it('says whether Siege is on', async () => {
    const off = await siege(new Request('https://x/s'), '/status', {});
    expect(await off.json()).toMatchObject({ on: false });
    const e = env(fakeAi([]));
    const on = await (await siege(new Request('https://x/s'), '/status', e)).json();
    expect(on).toMatchObject({ on: true, signedIn: false, left: { asks: LIMITS.signedOut.asks } });
  });

  it('answers as a stream, with checked references', async () => {
    const e = env(fakeAi([call('get_passage', { ref: 'ROM.8.28' }), say('All things work together [[ROM.8.28]], see also [[ROM.8.99]].')]));
    const list = await events(await ask(e, 'What does Romans 8:28 mean?'));
    // The research threads run side by side first, each starting and ending.
    const threads = list.filter((x) => x.type === 'thread');
    expect(threads.filter((x) => x.state === 'start').length).toBe(threads.filter((x) => x.state === 'end').length);
    expect(threads.map((x) => x.text)).toContain('Checking cross-references for {ref}…');
    expect(list.filter((x) => x.type !== 'thread' && x.type !== 'status').map((x) => x.type)).toEqual(['delta', 'done']);
    const done = list.at(-1);
    expect(done.text).toBe('All things work together [[ROM.8.28]], see also ROM 8 99.');
    expect(done.refs).toEqual(['ROM.8.28']);
    expect(done.left.asks).toBe(LIMITS.signedOut.asks - 1);
  });

  it('answers with the everyday model when the heavy one fails, for an unlocked account', async () => {
    const models: string[] = [];
    const ai = {
      async run(model: string) {
        models.push(model);
        if (model.includes('gpt-oss')) throw new Error('InferenceUpstreamError: bad input');
        return { choices: [{ message: { content: 'Deeper: God works [[ROM.8.28]].' } }] };
      },
    };
    const e = { ...env(ai), SIEGE_MODEL_DEEP: '@cf/openai/gpt-oss-120b' };
    const db = e.DB as any;
    const token = 'abcdefghijklmnopqrstuvwxyz0123456789';
    await db.prepare("INSERT INTO users (id, name, colour, created, seen) VALUES ('u1', 'A', 0, 0, 0)").run();
    await db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').bind('s1', await sha256(token), 'u1', 'test', Date.now(), Date.now()).run();
    await db.prepare("INSERT INTO siege_access (user, note, granted) VALUES ('u1', '', 0)").run();
    const r = await siege(
      new Request('https://x/StudyBible/api/siege/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '9.9.9.9', cookie: `b4l_session=${token}` },
        body: JSON.stringify({ mode: 'deeper', lang: 'en', messages: [{ role: 'user', content: 'What does Romans 8:28 mean?' }, { role: 'assistant', content: 'God works for good [[ROM.8.28]].' }, { role: 'user', content: 'Please go deeper.' }] }),
      }),
      '/ask',
      e,
    );
    const list = await events(r);
    expect(models).toEqual(['@cf/openai/gpt-oss-120b', '@cf/google/gemma-4-26b-a4b-it']);
    expect(list.at(-1).type).toBe('done');
    // "Go deeper" studies the passage already talked about, not the words "go deeper".
    const threads = list.filter((x) => x.type === 'thread' && x.state === 'start').map((x) => x.text);
    expect(threads).toContain('Reading {ref}…');
    expect(threads).not.toContain('Searching the Bible for “{words}”…');
  });

  it('shows help first when someone may be in danger', async () => {
    const e = env(fakeAi([say('I am so glad you told me. [[PSA.34.18]]')]));
    const list = await events(await ask(e, 'I want to end my life'));
    expect(list[0].type).toBe('crisis');
  });

  it('stops at the daily limit', async () => {
    const e = env(fakeAi(Array.from({ length: 10 }, () => say('Yes.'))));
    for (let i = 0; i < LIMITS.signedOut.asks; i++) await events(await ask(e, 'Hi'));
    const r = await ask(e, 'Hi');
    expect(r.status).toBe(429);
    expect(await r.json()).toMatchObject({ error: 'limit' });
    // Someone else still can.
    expect((await ask(e, 'Hi', '5.6.7.8')).status).toBe(200);
  });

  it('tells the site when the free allowance is used up', async () => {
    const e = env(fakeAi([new Error('3036 daily free allocation')]));
    const list = await events(await ask(e, 'Hi'));
    expect(list.at(-1)).toMatchObject({ type: 'error', code: 'resting' });
  });

  it('turns down a request without a question', async () => {
    const e = env(fakeAi([]));
    const r = await siege(new Request('https://x', { method: 'POST', body: '{"messages":[]}' }), '/ask', e);
    expect(r.status).toBe(400);
  });
});

describe('the brain follows what Siege is doing', () => {
  it('maps every line the server sends to a part of the brain', async () => {
    const { stageOf } = await import('../src/lib/siege/brain');
    expect(stageOf('Thinking…')).toBe('deciding');
    expect(stageOf('Reading John 3:16…')).toBe('reading');
    expect(stageOf('Searching the Bible for “love”…')).toBe('searching');
    expect(stageOf('Looking at the Greek of John 3:16…')).toBe('words');
    expect(stageOf('Checking cross-references for John 3:16…')).toBe('checking');
    expect(stageOf('Checking every verse…')).toBe('checking');
    expect(stageOf('Writing the answer…')).toBe('writing');
  });
});

describe('the five thinkers', () => {
  it("work only for the owner's own accounts", async () => {
    const { runAsk } = await import('../worker/siege/index');
    const go = async (owner: boolean) => {
      const ai = fakeAi([...Array(8)].map(() => say('Forgive as you were forgiven [[EPH.4.32]].')));
      const events: any[] = [];
      const e = env(ai);
      await runAsk(e as never, { kind: 'ask', body: { messages: [{ role: 'user', content: 'How do I forgive someone?' }], mode: 'ask', from: null, lang: 'en', settings: { tradition: null, length: 'normal', memory: false, kids: false } } as never, u: null, unlocked: false, owner, who: 'ip:x', now: Date.now(), country: null }, async (type, data) => void events.push({ type, ...data }));
      return { asked: ai.sent.length, minds: events.filter((x) => x.type === 'thread' && x.state === 'start' && /^th/.test(x.id)).length, done: events.find((x) => x.type === 'done'), last: ai.sent.at(-1) };
    };
    const mine = await go(true);
    expect([mine.asked, mine.minds, mine.done.took.thinkers]).toEqual([6, 5, 5]);
    expect(JSON.stringify(mine.last.messages)).toContain('NOTES FROM 5 THINKERS');
    const theirs = await go(false);
    expect([theirs.asked, theirs.minds, theirs.done.took.thinkers]).toEqual([1, 0, 0]);
  }, 60_000);
});
