// The games: the app's one-file copy is up to date, and what they ask has an answer.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
// @ts-expect-error A plain script, without types.
import { OUT, stamp } from '../scripts/games.mjs';
import { GAME_LIST } from '../src/games/hub';
import bank from '../src/games/bank.json';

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
    expect(GAME_LIST.length).toBe(24);
  });
  it('every book of the quest has verses and questions', () => {
    expect(bank.books.length).toBe(66);
    for (const [, code] of bank.books as [number, string, string][]) expect((bank.verses as unknown as Record<string, unknown[]>)[code]?.length, code).toBeGreaterThan(0);
  });
});
