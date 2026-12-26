import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const root = '../assets/guide';
const json = (f: string) => JSON.parse(readFileSync(`${root}/${f}`, 'utf8'));
const lines: string[] = JSON.parse(execFileSync('python3', ['../tool/guide.py', 'lines'], { encoding: 'utf8' }));

// The website and the app read the same files, so this stands for both.
describe('the guide', () => {
  for (const code of ['de', 'es', 'fr', 'it', 'vi']) {
    it(`is all there in ${code}`, () => {
      const words = json(`words/${code}.json`);
      expect(lines.filter((l) => !words[l]?.trim())).toEqual([]);
      expect(Object.keys(words).filter((l) => !lines.includes(l))).toEqual([]);
    });
  }
  it('has every stop of the tours read aloud, in English and Spanish', () => {
    for (const path of json('tours.json').paths) {
      path.stops.forEach((_: unknown, i: number) => {
        for (const lang of ['en', 'es']) expect(existsSync(`${root}/voice/${lang}-${path.key}-${i + 1}.mp3`), `${lang}-${path.key}-${i + 1}`).toBe(true);
      });
    }
  });
});
