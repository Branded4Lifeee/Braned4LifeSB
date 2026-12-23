// Siege without the long silent thinking, and answers shown as they are written.
import { beforeAll, describe, expect, it } from 'vitest';
import { siegeDb } from './siegedb';
import { fakeD1 } from './d1';
import type { Db } from '../worker/siege/tools';
import { siege } from '../worker/siege/index';
import { readStream, Resting, runLoop, STAND_IN } from '../worker/siege/model';

let bible: Db;
beforeAll(() => {
  bible = siegeDb();
}, 120_000);

const stream = (events: unknown[], cut = 23) => {
  const all = new TextEncoder().encode(events.map((e) => `data: ${typeof e === 'string' ? e : JSON.stringify(e)}\n\n`).join(''));
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < all.length; i += cut) c.enqueue(all.slice(i, i + cut));
      c.close();
    },
  });
};
const says = (content: string) => ({ choices: [{ delta: { content } }] });

describe('an answer as it is written', () => {
  it('reads text, tool calls and the count, however the bytes are cut', async () => {
    const heard: string[] = [];
    const t = await readStream(
      stream([
        says('Gnade ü'),
        says('ber'),
        { choices: [{ delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'read', arguments: '{"ref":' } }] } }] },
        { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '"JHN.3.16"}' } }] } }] },
        { choices: [], usage: { prompt_tokens: 7, completion_tokens: 5 } },
        '[DONE]',
      ]),
      (p) => heard.push(p),
    );
    expect(heard.join('')).toBe('Gnade über');
    expect(t).toEqual({ text: 'Gnade über', calls: [{ id: 'a', name: 'read', input: { ref: 'JHN.3.16' } }], tokensIn: 7, tokensOut: 5 });
  });

  it('asks without the silent thinking, and without the setting where it is refused', async () => {
    const inputs: Record<string, unknown>[] = [];
    const ai = {
      async run(_m: string, input: Record<string, unknown>) {
        inputs.push(input);
        if (input.chat_template_kwargs && inputs.length === 1) throw new Error('5006: bad input');
        return { choices: [{ message: { content: 'Yes.' } }] };
      },
    };
    const o = { ai, model: '@cf/google/gemma-4-26b-a4b-it', messages: [], tools: { db: bible, country: null }, books: [], rounds: 0, maxTokens: 10, events: { status() {}, thread() {}, looked() {} } } as never as Parameters<typeof runLoop>[0];
    expect((await runLoop(o)).text).toBe('Yes.');
    expect(inputs.map((i) => i.chat_template_kwargs)).toEqual([{ enable_thinking: false }, undefined]);
    await runLoop({ ...o, think: true });
    expect(inputs[2].chat_template_kwargs).toBeUndefined();
  });

  it('asks a stand-in when the service is full, and does not call that resting', async () => {
    const asked: string[] = [];
    const ai = (fail: string) => ({
      async run(m: string) {
        asked.push(m);
        if (m === 'quick') throw new Error(fail);
        return { choices: [{ message: { content: 'Yes.' } }] };
      },
    });
    const o = (fail: string) => ({ ai: ai(fail), model: 'quick', messages: [], tools: { db: bible, country: null }, books: [], rounds: 0, maxTokens: 10, events: { status() {}, thread() {}, looked() {} } }) as never as Parameters<typeof runLoop>[0];
    expect((await runLoop(o('3040: Capacity temporarily exceeded, please try again.'))).text).toBe('Yes.');
    expect(asked).toEqual(['quick', STAND_IN]);
    await expect(runLoop(o('3036: You have used up your daily free allocation of 10,000 neurons'))).rejects.toBeInstanceOf(Resting);
    const silent = new ReadableStream<Uint8Array>({});
    await expect(readStream(silent, () => {}, 20)).rejects.toThrow('no answer in time');
  });

  it('sends each checked paragraph before the end, and never the next questions', async () => {
    const e = { BIBLE: bible, DB: fakeD1(), AI: { run: async () => stream([says('God works [[ROM.8.28]] and [[ROM.8.99]].\n'), says('\nTrust Him.\n\nNEXT: What is'), says(' hope? | Who is called?')]) } } as never;
    const r = await siege(new Request('https://x/StudyBible/api/siege/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: 'ask', lang: 'en', messages: [{ role: 'user', content: 'What does Romans 8:28 mean?' }] }) }), '/ask', e);
    const events = (await r.text()).split('\n').filter((l) => l.startsWith('data:')).map((l) => JSON.parse(l.slice(5)));
    const deltas = events.filter((x) => x.type === 'delta').map((x) => x.text);
    expect(deltas.join('')).toBe('God works [[ROM.8.28]] and ROM 8 99.\n\nTrust Him.\n\n');
    const done = events.at(-1);
    expect(done.text).toBe('God works [[ROM.8.28]] and ROM 8 99.\n\nTrust Him.');
    expect(done.next).toEqual(['What is hope?', 'Who is called?']);
  });
});
