import { describe, expect, it } from 'vitest';
import { setHost, type Host } from '../src/rooms/host';
import { BUILDS, codeOf, fromCode, NIGHTS, pack, storyOn, TRUCK, unpack } from '../src/rooms/dads';
import { readChild } from '../worker/siege/daily';

const files: Record<string, Blob> = { a: new Blob(['first voice'], { type: 'audio/webm' }), b: new Blob(['second'], { type: 'audio/webm' }) };
await setHost({ state: null, save: () => {}, verses: async () => [], kept: async (n: string) => files[n] ?? null } as unknown as Host);

describe('Kids and dads', () => {
  it('has what it promises', () => {
    expect([NIGHTS.length, TRUCK.length, BUILDS.length]).toEqual([30, 24, 20]);
  });
  it('hands recordings on in one file, whole or not at all', async () => {
    const file = await pack({ kind: 'nights', by: 'Dad', child: 'Ella' }, [{ id: 'a', n: 0, secs: 3 }, { id: 'gone', n: 1, secs: 3 }, { id: 'b', n: 2, secs: 5 }]);
    const got = (await unpack(file))!;
    expect(got.head).toMatchObject({ kind: 'nights', by: 'Dad', child: 'Ella' });
    expect(got.head.items.map((x) => x.n)).toEqual([0, 2]);
    expect(await Promise.all(got.files.map((x) => x.text()))).toEqual(['first voice', 'second']);
    expect(await unpack(file.slice(0, file.size - 1))).toBeNull();
    expect(await unpack(new Blob(['a photo of the dog']))).toBeNull();
  });
  it('gives both homes the same story', () => {
    const h = { first: 48, day: '2026-12-26' };
    expect(codeOf(h)).toBe('S49-261226');
    expect(fromCode(' s49 261226')).toEqual(h);
    expect(fromCode('S51-261226')).toBeNull();
    expect(fromCode('S07-261332')).toBeNull();
    expect([0, 1, 2].map((n) => storyOn(h.first, h.day, `2026-12-${26 + n}`))).toEqual([48, 49, 0]);
    expect(storyOn(0, '2026-12-26', '2026-12-25')).toBe(49);
  });
  it('takes a child’s answer only with a verse', () => {
    const list = [{ id: 43, code: 'JHN', name: 'John', chapters: 21 }] as never;
    expect(readChild('ANSWER: I love you, and God does too, always. | John 3:16', list)?.a).toMatch(/^I love/);
    expect(readChild('ANSWER: I love you, and God does too, always.', list)).toBeNull();
    expect(readChild('ANSWER: I love you, and God does too, always. | Hezekiah 3:16', list)).toBeNull();
  });
});
