// A reading group's chat: members post under a first name, only the writer can
// take a message back, and "praying" counts once per device.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { groupChat } from '../worker/chat';

const GROUP = 'abcdefghij';
const A = 'aaaaaaaaaaaaaaaa';
const B = 'bbbbbbbbbbbbbbbb';

function setup() {
  const env = { DB: fakeD1() as never, FILES: { head: async (k: string) => (k === `groups/${GROUP}/plan.json` ? {} : null) } };
  let clock = 1000;
  const call = async (who: string, method: string, path = '', body?: unknown, group = GROUP) => {
    const r = await groupChat(
      new Request(`https://x/StudyBible/api/groups/${group}/chat${path}`, { method, headers: { 'x-b4l-who': who }, body: body ? JSON.stringify(body) : undefined }),
      group,
      path.split('?')[0],
      env,
      clock++,
    );
    return { status: r.status, data: (await r.json()) as Record<string, unknown> };
  };
  return { call };
}

describe('group chat', () => {
  it('posts and reads messages, newest last', async () => {
    const { call } = setup();
    expect((await call(A, 'POST', '', { name: 'Ann', text: 'Day 3 hit me hard.' })).status).toBe(201);
    const second = await call(B, 'POST', '', { name: ' Ben\n', text: '  Same here  ', prayer: true });
    expect(second.status).toBe(201);
    const { data } = await call(A, 'GET');
    const messages = data.messages as { n: number; name: string; text: string; mine: boolean; prayer: boolean }[];
    expect(messages.map((m) => [m.name, m.text, m.mine, m.prayer])).toEqual([
      ['Ann', 'Day 3 hit me hard.', true, false],
      ['Ben', 'Same here', false, true],
    ]);
    const after = await call(B, 'GET', `?after=${messages[0].n}`);
    expect((after.data.messages as unknown[]).length).toBe(1);
  });

  it('needs a name, some text, a token and a real group', async () => {
    const { call } = setup();
    expect((await call(A, 'POST', '', { name: '', text: 'hi' })).status).toBe(400);
    expect((await call(A, 'POST', '', { name: 'Ann', text: '   ' })).status).toBe(400);
    expect((await call('short', 'GET')).status).toBe(404);
    expect((await call(A, 'GET', '', undefined, 'zzzzzzzzzz')).status).toBe(404);
  });

  it('only the writer can take a message back', async () => {
    const { call } = setup();
    const n = ((await call(A, 'POST', '', { name: 'Ann', text: 'oops' })).data.message as { n: number }).n;
    expect((await call(B, 'DELETE', `/${n}`)).status).toBe(403);
    expect((await call(A, 'DELETE', `/${n}`)).status).toBe(200);
    expect(((await call(A, 'GET')).data.messages as unknown[]).length).toBe(0);
  });

  it('counts praying once per device, and a second tap undoes it', async () => {
    const { call } = setup();
    const n = ((await call(A, 'POST', '', { name: 'Ann', text: 'Pray for my mum', prayer: true })).data.message as { n: number }).n;
    expect((await call(B, 'POST', `/${n}/praying`)).data).toEqual({ praying: 1, iPray: true });
    expect((await call(A, 'POST', `/${n}/praying`)).data).toEqual({ praying: 2, iPray: true });
    expect((await call(B, 'POST', `/${n}/praying`)).data).toEqual({ praying: 1, iPray: false });
    const plain = ((await call(A, 'POST', '', { name: 'Ann', text: 'hello' })).data.message as { n: number }).n;
    expect((await call(B, 'POST', `/${plain}/praying`)).status).toBe(404);
    const mine = (await call(A, 'GET')).data.messages as { praying: number; iPray: boolean }[];
    expect([mine[0].praying, mine[0].iPray]).toEqual([1, true]);
  });
});
