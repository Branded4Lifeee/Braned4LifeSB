// Cinema audio (src/lib/sound): the scenes match the app's, name only sounds
// there are, and give the right ones at a verse.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import data from '../src/lib/sound/scenes.json';
import { hasScene, hitsBetween, levelsAt, LOOPS } from '../src/lib/sound/scenes';
import { fillDrive, instrumentsIn, hymnsFor, LISTEN } from '../src/lib/sound/listen';
import { pagesOf } from '../src/lib/sound/clip';
import { phrases, storySteps } from '../src/lib/sound/told.svelte';

const app = (path: string) => new URL(`../../assets/${path}`, import.meta.url);

describe('cinema audio', () => {
  it('matches the app, and every sound is there', () => {
    expect(readFileSync(new URL('../src/lib/sound/scenes.json', import.meta.url), 'utf8')).toBe(readFileSync(app('scenes.json'), 'utf8'));
    for (const c of Object.values(data.chapters) as unknown as { spans: [number, number, object][]; hits: [number, string][] }[]) {
      for (const [, , beds] of c.spans) for (const n of Object.keys(beds)) expect(LOOPS[n]).toBeGreaterThan(5);
      for (const [, n] of c.hits) expect(existsSync(app(`sounds/${n}.mp3`))).toBe(true);
    }
  });

  it('stops the storm at "Peace, be still"', () => {
    expect(hasScene('MRK', 4)).toBe(true);
    // Verse 37 is the 37th, 36 from zero.
    expect(levelsAt('MRK', 4, 36.5, 'dramatic').levels.storm).toBeGreaterThan(0.3);
    const calm = levelsAt('MRK', 4, 38.6, 'dramatic');
    expect(calm.levels.storm).toBeUndefined();
    expect(calm.levels.lapping).toBeGreaterThan(0);
  });

  it('is quieter when subtle, and without the drone', () => {
    const loud = levelsAt('MAT', 27, 45, 'dramatic').levels;
    const soft = levelsAt('MAT', 27, 45, 'subtle').levels;
    expect(loud.drone).toBeGreaterThan(0);
    expect(soft.drone).toBeUndefined();
    expect(soft.wind).toBeLessThan(loud.wind / 2);
  });

  it('has a quiet background elsewhere', () => {
    expect(hasScene('GEN', 5)).toBe(false);
    expect(Object.keys(levelsAt('GEN', 5, 3, 'subtle').levels)).toEqual(['wind']);
    expect(Object.keys(levelsAt('ROM', 1, 3, 'subtle').levels)).toEqual(['heaven']);
  });

  it('sounds a horn once as it is passed, and never on a jump', () => {
    const all = hitsBetween('JOS', 6, 19, 20, 'dramatic').map((h) => h.name);
    expect(all).toEqual(['shofar', 'thunder']);
    expect(hitsBetween('JOS', 6, 2, 19.9, 'dramatic')).toEqual([]);
    expect(hitsBetween('JOS', 6, 20, 19, 'dramatic')).toEqual([]);
  });
});

describe('the Listen room', () => {
  const books = Object.entries(LISTEN.letters).map(([code, n], i) => ({ id: i + 1, code, chapters: n.length }));
  const psalms = books.find((b) => b.code === 'PSA')!;

  it('matches the app', () => {
    expect(readFileSync(new URL('../src/lib/sound/listen.json', import.meta.url), 'utf8')).toBe(readFileSync(app('listen.json'), 'utf8'));
    for (const w of LISTEN.workout) expect(LOOPS[`beat-${w.bpm}`]).toBeGreaterThan(5);
    for (const b of LISTEN.beats) expect(LOOPS[`place-${b.id}`]).toBeGreaterThan(30);
  });

  it('fills a drive so that it ends close to on time', () => {
    for (const minutes of [10, 25, 47, 90]) {
      for (const book of [psalms, books.find((b) => b.code === 'MRK')!]) {
        const drive = fillDrive(minutes, { book: book.id, chapter: 1 }, books);
        expect(Math.abs(drive.seconds / drive.speed - minutes * 60)).toBeLessThan(minutes * 60 * 0.03);
        expect(new Set(drive.parts.map(String)).size).toBe(drive.parts.length);
      }
    }
  });

  it('finds the instruments a verse names', () => {
    expect(instrumentsIn('Praise Him with the harp and lyre.').filter((p) => p.instrument).map((p) => p.instrument!.id)).toEqual(['harp', 'lyre']);
    expect(instrumentsIn('the blast of the ram’s horn').map((p) => p.instrument?.id)).toEqual([undefined, 'shofar']);
    expect(instrumentsIn('He sharpened it')).toEqual([{ text: 'He sharpened it' }]);
  });

  it('has hymns for every chapter, each with a tune', () => {
    for (const h of LISTEN.hymns) expect(LOOPS[`hymn-${h.tune}`]).toBeGreaterThan(20);
    expect(hymnsFor('PSA', 46).hymns[0].title).toBe('A Mighty Fortress Is Our God');
    for (const [code, n] of Object.entries(LISTEN.letters)) for (let c = 1; c <= n.length; c++) expect(hymnsFor(code, c).hymns.length).toBeGreaterThan(0);
  });

  it('breaks a verse where a reader breathes, losing nothing', () => {
    const verse = 'Even though I walk through the valley of the shadow of death, I will fear no evil, for You are with me; Your rod and Your staff, they comfort me.';
    const cut = phrases(verse).map(([a, b]) => verse.slice(a, b));
    expect(cut.join('')).toBe(verse);
    expect(cut[0]).toBe('Even though I walk through the valley of the shadow of death,');
    for (const c of cut) expect(c.length).toBeLessThan(100);
  });

  it('gives the people in a story their own voices', () => {
    const steps = storySteps('Then God said, “Let there be light!” And there was light.', 1);
    expect(steps.map((s) => s.say)).toEqual(['Then God said,', 'Let there be light!', 'And there was light.']);
    expect(steps.map((s) => s.pitch)).toEqual([1, 0.75, 1]);
  });

  it('lights a clip’s words when they are said', () => {
    const english = 'Peace, be still.';
    const times = Int32Array.from(english, (_, i) => 1000 + i * 100);
    const pages = pagesOf([{ english, timing: { times, end: 2700 } }], 0.8);
    expect(pages).toHaveLength(1);
    expect(pages[0].words.map((w) => w.text)).toEqual(['Peace,', 'be', 'still.']);
    expect(pages[0].words[1].at).toBeCloseTo(0.9);
    expect(pages[0].from).toBe(0);
  });
});
