// Every address the app answers is sent to the Worker first, so a reload or a
// shared link opens the app instead of a missing file.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isAppPage } from '../worker/routes';

const config = readFileSync(join(__dirname, '..', 'wrangler.jsonc'), 'utf8');
const routes = JSON.parse(/"run_worker_first":\s*(\[[^\]]*\])/.exec(config)![1].replace(/^\s*\/\/.*$/gm, '')) as string[];
const reached = (path: string) => routes.some((r) => (r.endsWith('*') ? path.startsWith(r.slice(0, -1)) : path === r));

describe('app addresses', () => {
  const pages = ['mine', 'search', 'plans', 'guide', 'prayer', 'feasts', 'light', 'paths', 'memory', 'connections', 'glance', 'maps', 'timeline', 'charts', 'now', 'discover', 'listen', 'page', 'games', 'live', 'world', 'life', 'home', 'daily', 'sight', 'make', 'sober', 'heart', 'dads', 'easy', 'giveout', 'wear', 'parish', 'tongues', 'riders', 'giveback', 'onair', 'packs', 'church', 'gallery', 'devotional'];
  it('the Worker opens the app for each one, and reaches them all', () => {
    for (const p of pages) {
      expect(isAppPage(`/StudyBible/${p}`), p).toBe(true);
      expect(reached(`/StudyBible/${p}`), p).toBe(true);
    }
    for (const p of ['read/jhn/3', 'plans/own.1', 'paths/new/2', 'maps/atlas', 'charts/kings', 'mine/x', 'now/night', 'discover/word', 'games/quest', 'live/room-ABCDE', 'world/stand', 'daily/begin']) {
      expect(isAppPage(`/StudyBible/${p}`), p).toBe(true);
      expect(reached(`/StudyBible/${p}`), p).toBe(true);
    }
    // One more than this, and nothing is published at all.
    expect(routes.length).toBeLessThanOrEqual(100);
    expect(isAppPage('/StudyBible/data/books.json')).toBe(false);
    expect(isAppPage('/StudyBible/mapsx')).toBe(false);
  });
});
