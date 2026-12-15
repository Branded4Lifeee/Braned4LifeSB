// A Siege job runs to the end on its own, and a page that lost its connection
// picks up the rest from the last event it saw (worker/siege/job.ts).
import { describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

vi.mock('../worker/siege/index', () => ({
  sse: (type: string, data: Record<string, unknown> = {}) => `data: ${JSON.stringify({ ...data, type })}\n\n`,
  STREAM_HEADERS: { 'content-type': 'text/event-stream' },
  runAsk: async (_env: unknown, _job: unknown, send: (t: string, d?: Record<string, unknown>) => Promise<void>) => {
    await send('status', { text: 'Thinking…', values: {} });
    await send('delta', { text: 'God loved ' });
    await send('delta', { text: 'the world.' });
    await send('done', { text: 'God loved the world.' });
  },
  runSermon: async () => {},
}));

const { SiegeJob } = await import('../worker/siege/job');

function fakeState() {
  const data = new Map<string, unknown>();
  let alarm: number | null = null;
  const storage = {
    get: async (k: string) => data.get(k),
    put: async (k: string | Record<string, unknown>, v?: unknown) => {
      if (typeof k === 'string') data.set(k, v);
      else for (const [key, val] of Object.entries(k)) data.set(key, val);
    },
    setAlarm: async (t: number) => void (alarm = t),
    deleteAll: async () => data.clear(),
  };
  return { state: { storage, waitUntil: () => {} }, data, alarm: () => alarm };
}

async function read(r: Response) {
  const text = await r.text();
  return text
    .split('\n\n')
    .filter((x) => x.startsWith('data: '))
    .map((x) => JSON.parse(x.slice(6)).type as string);
}

describe('a Siege job', () => {
  it('runs on its own and gives the rest to a page that comes back', async () => {
    const f = fakeState();
    const job = new SiegeJob(f.state as never, {} as never);
    const started = await job.fetch(new Request('https://siege-job/start', { method: 'POST', body: JSON.stringify({ kind: 'ask' }) }));
    expect(started.status).toBe(202);
    expect(f.alarm()).not.toBeNull();
    // Asking twice with the same id does not run it twice.
    expect((await job.fetch(new Request('https://siege-job/start', { method: 'POST', body: '{}' }))).status).toBe(409);
    // Nobody is connected while it runs.
    await job.alarm();
    expect(f.data.get('state')).toBe('done');
    expect(await read(await job.fetch(new Request('https://siege-job/events?from=0')))).toEqual(['status', 'delta', 'delta', 'done']);
    // A page that saw two events gets the other two.
    expect(await read(await job.fetch(new Request('https://siege-job/events?from=2')))).toEqual(['delta', 'done']);
    // An hour later it is gone.
    await job.alarm();
    expect((await job.fetch(new Request('https://siege-job/events?from=0'))).status).toBe(404);
  });

  it('says so rather than run twice when it was cut off part way', async () => {
    const f = fakeState();
    const job = new SiegeJob(f.state as never, {} as never);
    await job.fetch(new Request('https://siege-job/start', { method: 'POST', body: JSON.stringify({ kind: 'ask' }) }));
    f.data.set('state', 'running');
    await job.alarm();
    expect(await read(await job.fetch(new Request('https://siege-job/events?from=0')))).toEqual(['error']);
  });
});
