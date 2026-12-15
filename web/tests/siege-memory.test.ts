// Siege's memory: proposals kept only with Keep, used in later questions,
// conversations in the account, and everything gone with the account.
import { describe, it, expect, beforeAll } from 'vitest';
import { siegeDb } from './siegedb';
import { fakeD1 } from './d1';
import { bucket } from './bucket';
import type { Db } from '../worker/siege/tools';
import { siege } from '../worker/siege/index';
import { allowedFact, forgetUser, exportUser } from '../worker/siege/memory';
import { sha256 } from '../worker/account';
import type { AiBinding } from '../worker/siege/model';

let bible: Db;
beforeAll(() => {
  bible = siegeDb();
}, 120_000);

const TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789';
async function setup(turns: unknown[]) {
  const db = fakeD1() as any;
  await db.prepare("INSERT INTO users (id, name, colour, created, seen) VALUES ('u1', 'A', 0, 0, 0)").run();
  await db.prepare('INSERT INTO sessions (id, hash, user, label, created, seen) VALUES (?, ?, ?, ?, ?, ?)').bind('s1', await sha256(TOKEN), 'u1', 'test', Date.now(), Date.now()).run();
  const sent: any[] = [];
  const ai: AiBinding = {
    async run(_m, input) {
      sent.push(input);
      return turns.shift() ?? { choices: [{ message: { content: 'Amen.' } }] };
    },
  };
  const files = bucket();
  const env = { BIBLE: bible as never, DB: db, AI: ai, SIEGE_MODEL: 'free', FILES: files.files };
  const call = (path: string, method = 'GET', body?: unknown) =>
    siege(new Request(`https://x/StudyBible/api/siege${path}`, { method, headers: { cookie: `b4l_session=${TOKEN}`, 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), path, env);
  return { db, sent, env, call, files };
}
const remember = (fact: string) => ({
  choices: [{ message: { content: null, tool_calls: [{ id: 'r1', type: 'function', function: { name: 'remember', arguments: JSON.stringify({ fact, kind: 'context' }) } }] } }],
});
const say = (text: string) => ({ choices: [{ message: { content: text } }] });
const events = async (r: Response) => (await r.text()).split('\n\n').filter((x) => x.startsWith('data: ')).map((x) => JSON.parse(x.slice(6)));

describe('Siege memory', () => {
  it('filters private things', () => {
    expect(allowedFact('Leads a youth group of 15-year-olds')).toBe(true);
    expect(allowedFact('Was diagnosed with cancer')).toBe(false);
    expect(allowedFact('Is in debt')).toBe(false);
  });

  it('proposes, keeps only with Keep, and uses it next time', async () => {
    const s = await setup([remember('Leads a youth group'), say('That is a great calling.'), say('For your youth group, try Psalm 1.')]);
    const first = await events(await s.call('/ask', 'POST', { messages: [{ role: 'user', content: 'I lead a youth group. Where do I start?' }] }));
    const done = first.at(-1);
    expect(done.proposals).toHaveLength(1);
    expect(s.sent[0].tools.some((t: any) => t.function.name === 'remember')).toBe(true);
    expect((await (await s.call('/memory')).json()).memories).toHaveLength(0);
    await s.call(`/memory/${done.proposals[0].id}/keep`, 'POST');
    expect((await (await s.call('/memory')).json()).memories.map((m: any) => m.text)).toEqual(['Leads a youth group']);
    await events(await s.call('/ask', 'POST', { messages: [{ role: 'user', content: 'Any ideas?' }] }));
    expect(JSON.stringify(s.sent[2].messages)).toContain('Leads a youth group');
  });

  it('leaves memory out when it is turned off', async () => {
    const s = await setup([say('Hello.')]);
    await events(await s.call('/ask', 'POST', { messages: [{ role: 'user', content: 'Hi' }], settings: { memory: false } }));
    expect(s.sent[0].tools.some((t: any) => t.function.name === 'remember')).toBe(false);
  });

  it('keeps conversations in the account, exports and deletes them', async () => {
    const s = await setup([]);
    const conv = { title: 'Romans 8', at: 1000, said: [{ role: 'user', content: 'Hi', at: 1 }] };
    expect((await s.call('/convs/abc123', 'PUT', conv)).status).toBe(200);
    expect((await (await s.call('/convs')).json()).conversations).toEqual([{ id: 'abc123', title: 'Romans 8', at: 1000 }]);
    expect((await (await s.call('/convs/abc123')).json()).said[0].content).toBe('Hi');
    const out = await exportUser(s.db, s.files.files as never, 'u1');
    expect(out.conversations).toHaveLength(1);
    await forgetUser(s.db, s.files.files as never, 'u1');
    expect((await (await s.call('/convs')).json()).conversations).toEqual([]);
    expect([...s.files.m.keys()]).toEqual([]);
  });

  it('needs an account', async () => {
    const s = await setup([]);
    const r = await siege(new Request('https://x/StudyBible/api/siege/memory'), '/memory', s.env);
    expect(r.status).toBe(401);
  });
});
