import { expect, it } from 'vitest';
import { afterQuiet, binned, hashOf, locked, lost, NO_BIN, NO_LOCK, restore, watched, WAITS, type Bin } from '../src/rooms/care';
import { shut, newKey, unshut } from '../src/rooms/safe';
import { howTo } from '../src/lib/guide/howto';
import { vaultApi } from '../worker/vault';

it('finds what was deleted, and puts it back where it was', () => {
  const before = { all: [{ id: '1', text: 'Dear God' }, { id: '2', text: 'Thank you' }], draft: '' };
  const after = { all: [before.all[1]], draft: '' };
  const bin = binned(NO_BIN, 'letters', before, after)!;
  expect(bin.things).toMatchObject([{ key: 'letters', path: ['all', 0], value: { text: 'Dear God' } }]);
  const state = { letters: structuredClone(after) } as Record<string, unknown>;
  expect(restore(state, bin.things[0])).toBe(true);
  expect(state.letters).toEqual(before);
});
it('leaves alone what only moved, changed or says nothing', () => {
  const text = 'Dear God, today was long';
  expect(binned(NO_BIN, 'letters', { all: [], draft: text }, { all: [{ id: '1', text }], draft: '' })).toBeNull();
  expect(lost({ a: [{ id: '1', text: 'One word' }] }, { a: [{ id: '1', text: 'Two words' }] })).toEqual([]);
  expect(lost({ done: { 1: true } }, { done: {} })).toEqual([]);
  expect(lost({ free: ['2026-01-01'] }, { free: [] })).toEqual([]);
  expect(lost({ note: text }, { note: '' })).toHaveLength(1);
});
it('a recording waits thirty days before it is really deleted', async () => {
  const dropped: string[] = [];
  const state: Record<string, unknown> = { bin: { things: [], files: [{ name: 'old', at: Date.now() - WAITS - 1 }] } };
  const h = { drop: async (n: string) => void dropped.push(n), keep: async () => {}, remind: async () => true } as never as Parameters<typeof watched>[0];
  watched(h, { get: (k, first) => (state[k] ?? first) as never, put: (k, v) => (state[k] = v) });
  expect(dropped).toEqual(['old']);
  await h.drop('new');
  expect(dropped).toEqual(['old']);
  expect((state.bin as Bin).files.map((f) => f.name)).toEqual(['new']);
  await h.empty!();
  expect(dropped).toEqual(['old', 'new']);
  await h.remind('grief-1', Date.now() + 9e7, 'Today may be heavy', '');
  expect(state.bells).toMatchObject({ coming: { 'grief-1': { title: 'Today may be heavy' } } });
});
it('quiet hours move a reminder to the morning', () => {
  const quiet = { on: true, from: 22, to: 7 };
  expect(new Date(afterQuiet(+new Date(2027, 0, 1, 23, 30), quiet))).toEqual(new Date(2027, 0, 2, 7));
  expect(new Date(afterQuiet(+new Date(2027, 0, 1, 3), quiet))).toEqual(new Date(2027, 0, 1, 7));
  expect(new Date(afterQuiet(+new Date(2027, 0, 1, 12), quiet))).toEqual(new Date(2027, 0, 1, 12));
});
it('a locked room, and the pages that would show what is in it', async () => {
  const lock = { ...NO_LOCK, salt: 's', hash: await hashOf('1234', 's'), rooms: ['sober'] };
  expect(locked(lock, 'sober', 'ride')).toBe(true);
  expect(locked(lock, 'easy', 'gone')).toBe(true);
  expect(locked(lock, 'life', 'letters')).toBe(false);
  expect(locked({ ...lock, off: 1 }, 'sober', 'ride')).toBe(false);
  expect(await hashOf('1235', 's')).not.toBe(lock.hash);
});
it('the backup opens with its code and no other', async () => {
  const { key, salt } = await newKey('correct horse');
  const blob = await shut(key, salt, new TextEncoder().encode('my letters').buffer as ArrayBuffer);
  expect(await blob.text()).not.toContain('letters');
  expect(new TextDecoder().decode((await unshut('correct horse', blob)).bytes)).toBe('my letters');
  await expect(unshut('wrong horse', blob)).rejects.toThrow();
});
it('the server keeps a backup only for someone signed in', async () => {
  const DB = { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => {} }) }) };
  const r = await vaultApi(new Request('https://x/', { headers: { 'x-b4l': '1' } }), '', { DB, FILES: {} } as never);
  expect(r.status).toBe(401);
});
it('knows a question about the app from a question about God', () => {
  expect(howTo('How do I print a book?')).toBe('make/print');
  expect(howTo('how do i lock a room')).toBe('easy/lock');
  expect(howTo('How do I back up?')).toBe('easy/safe');
  for (const q of ['How do I pray?', 'How can I forgive my dad?', 'Where is Bethlehem?', 'How do I know God loves me?', 'Why did Jesus weep?']) expect(howTo(q), q).toBeNull();
});
