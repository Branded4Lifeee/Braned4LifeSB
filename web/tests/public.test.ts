// The public gallery: only the maker of a study can list it or take it off;
// follows and reports count once per address; three reports hide it.
import { describe, expect, it } from 'vitest';
import { fakeD1 } from './d1';
import { shares, type Env } from '../worker/shares';
import { publicStudies, summary } from '../worker/public';

function bucket() {
  const m = new Map<string, { v: string; meta?: Record<string, string> }>();
  return {
    put: async (k: string, v: string, o?: { customMetadata?: Record<string, string> }) => void m.set(k, { v, meta: o?.customMetadata }),
    get: async (k: string) => (m.has(k) ? { customMetadata: m.get(k)!.meta, text: async () => m.get(k)!.v } : null),
    delete: async (k: string) => void m.delete(k),
  } as Env['FILES'];
}

const body = { v: 1, intro: 'Grace from start to end.', steps: [['ROM', 3, 24, 3, 24, 'Freely'], ['EPH', 2, 8, 2, 9, 'By faith'], ['ROM', 5, 1, 5, 1, 'Peace']] };

async function setup() {
  const FILES = bucket();
  const DB = fakeD1();
  const made = await (
    await shares(new Request('https://x/StudyBible/api/shares', { method: 'POST', body: JSON.stringify({ kind: 'study', title: 'Grace', body }) }), '', { FILES })
  ).json();
  const env = { FILES, DB: DB as never };
  const call = (method: string, path: string, opts: { key?: string; ip?: string } = {}) =>
    publicStudies(
      new Request(`https://x/StudyBible/api/public${path}`, {
        method,
        headers: { ...(opts.key ? { authorization: `Bearer ${opts.key}` } : {}), 'cf-connecting-ip': opts.ip ?? '1.1.1.1' },
      }),
      path.split('?')[0],
      env,
    );
  const list = async (q = '') => (await (await call('GET', q ? `?q=${q}` : '')).json()).studies as { id: string; steps: number; books: string; follows: number }[];
  return { made, call, list };
}

describe('public gallery', () => {
  it('sums up a study', () => {
    expect(summary(body)).toEqual({ intro: 'Grace from start to end.', steps: 3, books: 'ROM EPH' });
    expect(summary({ v: 1, steps: [] })).toBeNull();
  });

  it('lists a study only for the person who shared it', async () => {
    const { made, call, list } = await setup();
    expect((await call('POST', `/${made.id}`)).status).toBe(403);
    expect((await call('POST', `/${made.id}`, { key: 'x'.repeat(32) })).status).toBe(403);
    expect((await call('POST', `/${made.id}`, { key: made.editKey })).status).toBe(200);
    const [one] = await list();
    expect(one).toMatchObject({ id: made.id, steps: 3, books: 'ROM EPH' });
    expect(await list('eph')).toHaveLength(1);
    expect(await list('psalm')).toHaveLength(0);
    expect((await call('DELETE', `/${made.id}`)).status).toBe(403);
    expect((await call('DELETE', `/${made.id}`, { key: made.editKey })).status).toBe(200);
    expect(await list()).toHaveLength(0);
  });

  it('counts a follow once per address, and hides a study after three reports', async () => {
    const { made, call, list } = await setup();
    await call('POST', `/${made.id}`, { key: made.editKey });
    await call('POST', `/${made.id}/follow`, { ip: '2.2.2.2' });
    await call('POST', `/${made.id}/follow`, { ip: '2.2.2.2' });
    await call('POST', `/${made.id}/follow`, { ip: '3.3.3.3' });
    expect((await list())[0].follows).toBe(2);
    for (const ip of ['4.4.4.4', '4.4.4.4', '5.5.5.5']) await call('POST', `/${made.id}/report`, { ip });
    expect(await list()).toHaveLength(1);
    await call('POST', `/${made.id}/report`, { ip: '6.6.6.6' });
    expect(await list()).toHaveLength(0);
  });
});
