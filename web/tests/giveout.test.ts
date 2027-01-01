import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
// @ts-expect-error a build script without types
import { translated } from '../scripts/landing.mjs';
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

it.each(['es', 'de', 'fr'])('makes the front page in %s from the English one', (lang) => {
  const page = readFileSync('landing/index.html', 'utf8');
  const out = translated(page, lang, JSON.parse(readFileSync(`scripts/landing.${lang}.json`, 'utf8'))) as string;
  expect(out).toContain(`<html lang="${lang}">`);
  expect(out).toContain(`<link rel="canonical" href="https://branded4life.net/${lang}" />`);
  expect(out.match(/hreflang="en">English/g)).toHaveLength(3);
  // No sentence is left in English.
  const body = out.slice(out.indexOf('<body'), out.indexOf('<script>', out.indexOf('<body')));
  expect(body).not.toMatch(/>[^<]*\b(the|your|with|every)\b[^<]*</);
});
