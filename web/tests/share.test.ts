import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readStudy, studyCode, studyBody, StudyError } from '../src/lib/user/share';
import { shareIdFrom } from '../src/lib/shares';
import * as store from '../src/lib/user/store';
import type { Book } from '../src/lib/data';

const root = join(__dirname, '..', '..');
const books: Book[] = JSON.parse(readFileSync(join(__dirname, '..', 'public', 'data', 'books.json'), 'utf8'));
const codes = readFileSync(join(root, 'archive', 'website', 'studies.html'), 'utf8').match(/gecko-study:[A-Za-z0-9_=-]+/g) ?? [];

beforeEach(async () => {
  await store.closeForTests();
  await new Promise<void>((r) => {
    const q = indexedDB.deleteDatabase(store.DB_NAME);
    q.onsuccess = q.onerror = q.onblocked = () => r();
  });
});

describe('shared studies', () => {
  it('opens every ready-made study on the website, skipping nothing', async () => {
    expect(codes.length).toBeGreaterThanOrEqual(10);
    for (const code of codes) {
      const { study, skipped } = await readStudy(books, `Have a look: ${code} thanks`);
      expect(skipped, study.title).toBe(0);
      expect(study.entries.length, study.title).toBeGreaterThan(0);
    }
  });

  it('makes a code that reads back the same', async () => {
    const study = {
      kind: 'notes' as const,
      title: 'Light',
      entries: [{ book: 1, chapter: 1, verse: 3, note: 'First words', highlight: 0 }, { book: 58, chapter: 8, verse: 12, note: '', highlight: null }],
      days: 0,
      planKey: null,
    };
    const code = await studyCode(books, study);
    expect(code.startsWith('gecko-study:')).toBe(true);
    expect((await readStudy(books, code)).study).toEqual(study);
  });

  it('shares as the body of a /s/ link, read back the same', async () => {
    const study = { kind: 'plan' as const, title: 'Luke', entries: [{ book: 42, chapter: 1, verse: 0, note: '', highlight: null }, { book: 42, chapter: 2, verse: 0, note: '', highlight: null }], days: 2, planKey: 'luke' };
    const body = studyBody(books, study);
    expect(JSON.stringify(body)).not.toContain('gecko-study:');
    expect((await readStudy(books, JSON.stringify(body))).study).toEqual(study);
  });

  it('finds the id in a pasted link', () => {
    expect(shareIdFrom('Luke\nOpen it: https://branded4life.net/s/abc123xyz9 thanks')).toBe('abc123xyz9');
    expect(shareIdFrom('http://localhost:8787/s/abc123xyz9')).toBe('abc123xyz9');
    expect(shareIdFrom('gecko-study:H4sI')).toBeNull();
  });

  it('refuses what is not a study', async () => {
    await expect(readStudy(books, 'hello')).rejects.toThrow(StudyError);
    await expect(readStudy(books, 'gecko-study:AAAA')).rejects.toThrow(StudyError);
  });

  it('adds a list once, and keeps notes the reader wrote', async () => {
    const list = { kind: 'list' as const, title: 'Comfort', entries: [{ book: 19, chapter: 23, verse: 0, note: '', highlight: null }], days: 0, planKey: null };
    expect(await store.addStudy(list)).toEqual({ added: 1, kept: 0, where: 'Comfort' });
    expect(await store.addStudy(list)).toEqual({ added: 0, kept: 1, where: 'Comfort' });
    await store.saveMark(1, 1, 1, { highlight: null, bookmarked: false, note: 'mine', folder: '' });
    const notes = { kind: 'notes' as const, title: 'Shared', entries: [{ book: 1, chapter: 1, verse: 1, note: 'theirs', highlight: 2 }, { book: 1, chapter: 1, verse: 2, note: 'new', highlight: null }], days: 0, planKey: null };
    expect(await store.addStudy(notes)).toEqual({ added: 1, kept: 1, where: 'Shared' });
    expect((await store.getMark(1, 1, 1)).note).toBe('mine');
    expect(await store.getMark(1, 1, 2)).toEqual({ highlight: null, bookmarked: false, note: 'new', folder: 'Shared' });
  });

  it('follows a shared plan, and does not copy one twice', async () => {
    const plan = { kind: 'plan' as const, title: 'Two psalms', entries: [{ book: 19, chapter: 1, verse: 0, note: '', highlight: null }, { book: 19, chapter: 2, verse: 0, note: '', highlight: null }], days: 2, planKey: null };
    expect((await store.addStudy(plan)).added).toBe(1);
    expect((await store.addStudy(plan)).kept).toBe(1);
    const backup = JSON.parse(await store.makeBackup());
    expect(backup.ownPlans).toHaveLength(1);
    expect(backup.following).toEqual([backup.ownPlans[0].key]);
  });
});
