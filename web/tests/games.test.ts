// The games: the app's one-file copy is up to date, and what they ask has an answer.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error A plain script, without types.
import { OUT, stamp } from '../scripts/games.mjs';
import { GAME_LIST } from '../src/games/hub';
import { setHost, type Host } from '../src/games/host';
import { gather } from '../src/games/run/coins';
import { codeOf, LOOKS } from '../src/games/run/looks';
import { SHOP } from '../src/games/run/rules';
import { loadState } from '../src/games/state';
import { lookOf } from '../src/lib/page/look';

describe('the games', () => {
  it('the app has the newest build (else: npm run games)', () => {
    expect(/<!--([0-9a-f]{16})-->/.exec(readFileSync(OUT, 'utf8'))?.[1]).toBe(stamp());
  });
  it('the app copy asks the internet for nothing', () => {
    const page = readFileSync(OUT, 'utf8');
    expect(page).not.toMatch(/<(script|link|img)[^>]+(src|href)="https?:/);
  });
  it('each game has its own key', () => {
    expect(new Set(GAME_LIST.map((g) => g.key)).size).toBe(GAME_LIST.length);
    expect(GAME_LIST.length).toBe(13);
  });
  it('every look for sale has a price, and a code the reader understands', () => {
    for (const [key, l] of Object.entries(LOOKS)) {
      expect(SHOP[key]?.kind, key).toBe('look');
      expect(lookOf(codeOf(key))?.dark, key).toBe(l.recipe.dark);
    }
    expect(Object.values(SHOP).filter((x) => x.kind === 'look').length).toBe(Object.keys(LOOKS).length);
  });
  it('chapters read bring coins once', () => {
    const read = { '1.1': Date.now() - 1000, '1.2': Date.now() - 500, '40.1': Date.now() - 90 * 864e5 };
    setHost({ read, state: null, save: () => {}, api: async () => ({ status: 0, data: null }) } as unknown as Host);
    loadState();
    expect(gather()).toBeGreaterThanOrEqual(20);
    expect(gather()).toBe(0);
  });
});
