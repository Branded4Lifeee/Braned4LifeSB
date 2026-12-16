// What else follows an account: orders of service, reading days, the edit keys
// of shared links, gallery listings and reading groups. Written the same way
// the app writes them, and joined key by key.
import { describe, expect, it } from 'vitest';
import { readBackup, writeBackup, NO_KEPT, type Kept, type KeptService } from '../src/lib/user/backup';
import { mergeSync, EMPTY } from '../src/lib/user/merge';

const service = (id: string, title: string, at: number): KeptService => ({ id, title, date: '2026-12-20', items: [{ id: 'a', kind: 'song', title: 'O Come', text: '' }], at });
const withKept = (kept: Partial<Kept>) => ({ ...EMPTY, kept: { ...NO_KEPT, ...kept } });

describe('kept', () => {
  it('is written sorted and read back', () => {
    const text = writeBackup(withKept({ days: ['2026-12-16', '2026-12-01', '2026-12-16'], links: [['zz', 'k2'], ['aa', 'k1']], listed: ['b', 'a'], services: [service('s2', 'B', 2), service('s1', 'A', 1)] }));
    const back = readBackup(text).kept!;
    expect(back.days).toEqual(['2026-12-01', '2026-12-16']);
    expect(back.links).toEqual([['aa', 'k1'], ['zz', 'k2']]);
    expect(back.listed).toEqual(['a', 'b']);
    expect(back.services.map((s) => s.id)).toEqual(['s1', 's2']);
    expect(writeBackup(readBackup(text))).toBe(text);
  });

  it('a copy without it changes nothing', () => {
    const base = withKept({ links: [['aa', 'k1']] });
    const local = withKept({ links: [['aa', 'k1'], ['bb', 'k2']] });
    const remote = readBackup(JSON.stringify({ ...JSON.parse(writeBackup(EMPTY)), kept: undefined }));
    expect(remote.kept).toBeUndefined();
    expect(mergeSync(base, local, remote).data.kept!.links).toEqual([['aa', 'k1'], ['bb', 'k2']]);
  });

  it('joins both sides', () => {
    const base = withKept({ days: ['2026-12-01'], links: [['aa', 'k1']], listed: ['aa'], groups: [['own.1', 'g1']], names: [['g1', 'Ann']], services: [service('s1', 'Advent', 1)] });
    const local = withKept({ days: ['2026-12-01', '2026-12-02'], links: [['aa', 'k1'], ['bb', 'k2']], listed: [], groups: [['own.1', 'g1']], names: [['g1', 'Annie']], services: [service('s1', 'Advent I', 5)] });
    const remote = withKept({ days: ['2026-12-03'], links: [['aa', 'k1']], listed: ['aa'], groups: [['own.1', 'g1'], ['own.2', 'g2']], names: [['g1', 'Ann']], services: [service('s1', 'Advent', 1), service('s2', 'Christmas', 3)] });
    const k = readBackup(writeBackup(mergeSync(base, local, remote).data)).kept!;
    expect(k.days).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);
    expect(k.links).toEqual([['aa', 'k1'], ['bb', 'k2']]);
    expect(k.listed).toEqual([]);
    expect(k.groups).toEqual([['own.1', 'g1'], ['own.2', 'g2']]);
    expect(k.names).toEqual([['g1', 'Annie']]);
    expect(k.services.map((s) => s.title)).toEqual(['Advent I', 'Christmas']);
  });
});
