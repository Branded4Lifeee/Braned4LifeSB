import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
// @ts-expect-error a build script without types
import { spanish } from '../scripts/landing.mjs';
import { quoted, setLarge } from '../src/rooms/print/poster';

const wide = (s: string) => s.length * 60;

it('fills the width with the large words, within the height', () => {
  for (const words of ['COME AS YOU ARE', 'STOP FOR THE ONE WHO IS HURT', 'EASTER', 'HE KNEW ALL OF IT, AND HE STAYED']) {
    const set = setLarge(wide, words, 1000, 500);
    expect(set.map((l) => l.t).join(' ')).toBe(words);
    expect(set.reduce((n, l) => n + l.size * 0.84, 0)).toBeLessThanOrEqual(501);
    for (const l of set) expect((wide(l.t) * l.size) / 100).toBeLessThanOrEqual(1001);
  }
});

it('quotes a verse that has quotation marks in it', () => {
  expect(quoted('He said, “Come.”')).toBe('“He said, ‘Come.’”');
  expect(quoted('“Come.”')).toBe('“Come.”');
  expect(quoted('And he said, “Come')).toBe('“And he said, Come”');
});

it('makes the Spanish front page from the English one', () => {
  const page = readFileSync('landing/index.html', 'utf8');
  const es = spanish(page, JSON.parse(readFileSync('scripts/landing.es.json', 'utf8'))) as string;
  expect(es).toContain('<html lang="es">');
  // No sentence is left in English.
  const body = es.slice(es.indexOf('<body'), es.indexOf('<script>', es.indexOf('<body')));
  expect(body).not.toMatch(/>[^<]*\b(the|your|with|every)\b[^<]*</);
});
